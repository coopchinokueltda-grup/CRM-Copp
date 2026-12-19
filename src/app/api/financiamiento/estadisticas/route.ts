import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const n = (v: any) => Number(v ?? 0)

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const hoy = todayISO()
  const [finRes, amortRes] = await Promise.all([
    supabase
      .from('financiamientos')
      .select('id, socio_id, monto_total, saldo_pendiente, estado, fecha_vencimiento, creado_en, socios(nombre_completo, nro_socio)'),
    supabase.from('amortizaciones').select('importe_amortizado'),
  ])

  if (finRes.error) return dbError(finRes.error)
  if (amortRes.error) return dbError(amortRes.error)

  const financiamientos = finRes.data ?? []

  const porEstado: Record<string, { cantidad: number; monto_total: number; saldo_pendiente: number }> = {}
  for (const f of financiamientos) {
    const key = f.estado ?? 'pendiente'
    const acc = porEstado[key] ?? { cantidad: 0, monto_total: 0, saldo_pendiente: 0 }
    acc.cantidad += 1
    acc.monto_total += n(f.monto_total)
    acc.saldo_pendiente += n(f.saldo_pendiente)
    porEstado[key] = acc
  }

  const abiertos = financiamientos.filter((f) => ['pendiente', 'vencida'].includes(f.estado))
  const vencidas = abiertos.filter(
    (f) => f.estado === 'vencida' || (f.fecha_vencimiento && f.fecha_vencimiento < hoy)
  )

  const porSocio = new Map<string, { socio_id: string; nombre: string; nro_socio: number; saldo_pendiente: number; deudas: number }>()
  for (const f of abiertos) {
    if (n(f.saldo_pendiente) <= 0) continue
    const prev = porSocio.get(f.socio_id) ?? {
      socio_id: f.socio_id,
      nombre: (f as any).socios?.nombre_completo ?? 'Socio',
      nro_socio: (f as any).socios?.nro_socio ?? 0,
      saldo_pendiente: 0,
      deudas: 0,
    }
    prev.saldo_pendiente += n(f.saldo_pendiente)
    prev.deudas += 1
    porSocio.set(f.socio_id, prev)
  }

  const topDeudores = Array.from(porSocio.values())
    .sort((a, b) => b.saldo_pendiente - a.saldo_pendiente)
    .slice(0, 10)

  const totalAmortizado = (amortRes.data ?? []).reduce((s, a: any) => s + n(a.importe_amortizado), 0)

  return ok({
    fecha_corte: hoy,
    totales: {
      financiamientos: financiamientos.length,
      monto_financiado: financiamientos.reduce((s, f) => s + n(f.monto_total), 0),
      saldo_pendiente: abiertos.reduce((s, f) => s + n(f.saldo_pendiente), 0),
      total_amortizado: totalAmortizado,
    },
    por_estado: porEstado,
    vencidas: {
      cantidad: vencidas.length,
      saldo_pendiente: vencidas.reduce((s, f) => s + n(f.saldo_pendiente), 0),
    },
    socios_con_deuda: porSocio.size,
    top_deudores: topDeudores,
  })
}
