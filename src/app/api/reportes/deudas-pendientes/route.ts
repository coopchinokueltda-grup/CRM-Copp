import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const n = (v: any) => Number(v ?? 0)

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const hoy = todayISO()
  const { data, error } = await supabase
    .from('financiamientos')
    .select(
      'id, socio_id, entrega_id, monto_total, interes, saldo_pendiente, fecha_vencimiento, estado, creado_en, socios(nombre_completo, nro_socio, ci, telefono)'
    )
    .in('estado', ['pendiente', 'vencida'])
    .order('fecha_vencimiento', { ascending: true, nullsFirst: false })

  if (error) return dbError(error)

  const deudas = (data ?? [])
    .filter((f: any) => n(f.saldo_pendiente) > 0)
    .map((f: any) => {
      const vencida = Boolean(f.fecha_vencimiento && f.fecha_vencimiento < hoy)
      const diasAtraso = vencida
        ? Math.floor((new Date(`${hoy}T12:00:00`).getTime() - new Date(`${f.fecha_vencimiento}T12:00:00`).getTime()) / 86400000)
        : 0
      return {
        ...f,
        estado_efectivo: vencida ? 'vencida' : f.estado,
        dias_atraso: diasAtraso,
      }
    })

  return ok({
    fecha_corte: hoy,
    total_deudas: deudas.length,
    total_saldo: deudas.reduce((s, d: any) => s + n(d.saldo_pendiente), 0),
    total_vencido: deudas.filter((d: any) => d.estado_efectivo === 'vencida').reduce((s, d: any) => s + n(d.saldo_pendiente), 0),
    deudas,
  })
}
