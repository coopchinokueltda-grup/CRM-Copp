import { getAuth, ok, unauth, readJson } from '@/lib/api-helpers'
import { currentPeriod, todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const TIPOS = ['capital_integrado', 'cuota_social', 'solidaridad', 'aporte']

/**
 * POST /api/pagos/importar
 * Body: { pagos: [{ nro_socio, tipo_pago?, monto, periodo?, fecha_pago? }] }
 * Resuelve el socio por número (nro_socio) y registra cada pago mediante registrar_pago.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const pagosRaw: any[] = Array.isArray(body?.pagos) ? body.pagos : []
  if (pagosRaw.length === 0) {
    return ok({ error: 'No se recibieron pagos para importar' }, 400)
  }
  if (pagosRaw.length > 1000) {
    return ok({ error: 'Máximo 1000 pagos por importación' }, 400)
  }

  const { data: socios, error: sociosError } = await supabase.from('socios').select('id, nro_socio, nombre_completo')
  if (sociosError) return ok({ error: sociosError.message }, 400)

  const socioMap = new Map<number, { id: string; nombre_completo: string }>()
  for (const s of socios ?? []) {
    const key = Number(String(s.nro_socio).replace(/^0+/, '') || '0')
    socioMap.set(key, { id: s.id, nombre_completo: s.nombre_completo })
  }

  const results: {
    success: number
    errors: number
    total: number
    details: { row: number; error?: string; nro_socio?: string; nombre?: string; ok?: boolean }[]
  } = { success: 0, errors: 0, total: pagosRaw.length, details: [] }

  const lote = `${Date.now().toString(36).toUpperCase()}`

  for (let i = 0; i < pagosRaw.length; i++) {
    const raw = pagosRaw[i] ?? {}
    const nroRaw = String(raw.nro_socio ?? '').trim()
    const nroKey = Number(nroRaw.replace(/^0+/, '') || '0')
    const monto = Number(raw.monto)
    const tipo_pago = TIPOS.includes(raw.tipo_pago) ? raw.tipo_pago : 'cuota_social'
    const periodo = typeof raw.periodo === 'string' && /^\d{4}-\d{2}$/.test(raw.periodo) ? raw.periodo : currentPeriod()
    const fecha_pago =
      typeof raw.fecha_pago === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.fecha_pago) ? raw.fecha_pago : todayISO()

    const fail = (error: string) => {
      results.errors += 1
      results.details.push({ row: i + 1, nro_socio: nroRaw, error })
    }

    if (!nroRaw) {
      fail('Nro. socio requerido')
      continue
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      fail('El monto debe ser mayor a 0')
      continue
    }

    const socio = socioMap.get(nroKey)
    if (!socio) {
      fail(`Socio #${nroRaw} no encontrado`)
      continue
    }

    const nroComprobante = `IMP-${lote}-${String(i).padStart(3, '0')}`

    const { error } = await supabase.rpc('registrar_pago', {
      p_socio_id: socio.id,
      p_tipo_pago: tipo_pago,
      p_monto: monto,
      p_fecha_pago: fecha_pago,
      p_periodo: periodo,
      p_registrado_por: user.id,
      p_nro_comprobante: nroComprobante,
    })

    if (error) {
      fail(error.message)
    } else {
      results.success += 1
      results.details.push({
        row: i + 1,
        ok: true,
        nro_socio: nroRaw,
        nombre: socio.nombre_completo,
      })
    }
  }

  return ok(results, results.success > 0 ? 200 : 400)
}
