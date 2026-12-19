import { getAuth, ok, unauth, readJson } from '@/lib/api-helpers'
import { emitirComprobanteSifen } from '@/lib/sifen-server'
import { currentPeriod, todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const TIPOS = ['capital_integrado', 'cuota_social', 'solidaridad', 'aporte']

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const items: any[] = Array.isArray(body) ? body : Array.isArray(body.pagos) ? body.pagos : []
  const socioGlobal = body && !Array.isArray(body) ? body.socio_id : undefined

  if (items.length === 0) {
    return ok({ error: 'Envía al menos un pago en el arreglo "pagos"' }, 400)
  }
  if (items.length > 50) {
    return ok({ error: 'Máximo 50 pagos por solicitud' }, 400)
  }

  const resultados: any[] = []
  let registrados = 0
  let fallidos = 0

  for (let i = 0; i < items.length; i++) {
    const item = items[i] ?? {}
    const socio_id = item.socio_id ?? socioGlobal
    const tipo_pago = item.tipo_pago
    const monto = Number(item.monto)
    const fecha_pago =
      typeof item.fecha_pago === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.fecha_pago)
        ? item.fecha_pago
        : todayISO()
    const periodo =
      typeof item.periodo === 'string' && /^\d{4}-\d{2}$/.test(item.periodo)
        ? item.periodo
        : currentPeriod()

    const fail = (error: string) => {
      fallidos += 1
      resultados.push({ indice: i, ok: false, socio_id, tipo_pago, periodo, error })
    }

    if (!socio_id) {
      fail('Falta socio_id')
      continue
    }
    if (!TIPOS.includes(tipo_pago)) {
      fail(`tipo_pago inválido (${TIPOS.join(', ')})`)
      continue
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      fail('El monto debe ser mayor a cero')
      continue
    }

    const { data: pago, error } = await supabase.rpc('registrar_pago', {
      p_socio_id: socio_id,
      p_tipo_pago: tipo_pago,
      p_monto: monto,
      p_fecha_pago: fecha_pago,
      p_periodo: periodo,
      p_registrado_por: user.id,
      p_nro_comprobante: item.nro_comprobante ? String(item.nro_comprobante).trim() : null,
    })

    if (error) {
      fail(error.message)
      continue
    }

    let comprobante: any = null
    let aviso: string | null = null
    try {
      comprobante = await emitirComprobanteSifen(
        supabase,
        socio_id,
        [{ tipo_pago, monto }],
        fecha_pago,
        (pago as any)?.id ?? null
      )
    } catch (e: any) {
      aviso = `Pago registrado sin comprobante SIFEN: ${e?.message ?? 'error'}`
    }

    registrados += 1
    resultados.push({
      indice: i,
      ok: true,
      socio_id,
      tipo_pago,
      periodo,
      pago,
      comprobante,
      aviso,
    })
  }

  return ok(
    { total: items.length, registrados, fallidos, resultados },
    registrados > 0 ? 201 : 400
  )
}
