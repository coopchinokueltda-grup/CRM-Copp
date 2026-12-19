import {
  getAuth,
  ok,
  unauth,
  dbError,
  readJson,
  parseLimit,
  parseOffset,
  requireFields,
} from '@/lib/api-helpers'
import { emitirComprobanteSifen } from '@/lib/sifen-server'
import { currentPeriod, todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const TIPOS = ['capital_integrado', 'cuota_social', 'solidaridad', 'aporte']

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const socio_id = url.searchParams.get('socio_id')
  const tipo_pago = url.searchParams.get('tipo_pago')
  const periodo = url.searchParams.get('periodo')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('pagos')
    .select('*, socios(nombre_completo, nro_socio), sifen_comprobantes(id, nro_comprobante, estado)', {
      count: 'exact',
    })
    .order('fecha_pago', { ascending: false })
    .order('creado_en', { ascending: false })
    .range(offset, offset + limit - 1)

  if (socio_id) query = query.eq('socio_id', socio_id)
  if (tipo_pago) query = query.eq('tipo_pago', tipo_pago)
  if (periodo) query = query.eq('periodo', periodo)
  if (desde) query = query.gte('fecha_pago', desde)
  if (hasta) query = query.lte('fecha_pago', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)

  const pagos = data ?? []
  const montoTotal = pagos.reduce((s, p: any) => s + Number(p.monto ?? 0), 0)
  return ok({ pagos, total: count ?? pagos.length, monto_total: montoTotal, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['socio_id', 'tipo_pago', 'monto'])
  if (missing) return ok({ error: missing }, 400)
  if (!TIPOS.includes(body.tipo_pago)) {
    return ok({ error: `tipo_pago debe ser uno de: ${TIPOS.join(', ')}` }, 400)
  }
  const monto = Number(body.monto)
  if (!Number.isFinite(monto) || monto <= 0) {
    return ok({ error: 'El monto debe ser mayor a cero' }, 400)
  }

  const fecha_pago =
    typeof body.fecha_pago === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha_pago)
      ? body.fecha_pago
      : todayISO()
  const periodo =
    typeof body.periodo === 'string' && /^\d{4}-\d{2}$/.test(body.periodo) ? body.periodo : currentPeriod()

  const { data: pago, error } = await supabase.rpc('registrar_pago', {
    p_socio_id: body.socio_id,
    p_tipo_pago: body.tipo_pago,
    p_monto: monto,
    p_fecha_pago: fecha_pago,
    p_periodo: periodo,
    p_registrado_por: user.id,
    p_nro_comprobante: body.nro_comprobante ? String(body.nro_comprobante).trim() : null,
  })

  if (error) {
    const status = /ya existe/i.test(error.message) ? 409 : 400
    return ok({ error: error.message }, status)
  }

  let comprobante: any = null
  let aviso: string | null = null
  try {
    comprobante = await emitirComprobanteSifen(
      supabase,
      body.socio_id,
      [{ tipo_pago: body.tipo_pago, monto }],
      fecha_pago,
      (pago as any)?.id ?? null
    )
  } catch (e: any) {
    aviso = `El pago se registró, pero no se pudo emitir el comprobante SIFEN: ${e?.message ?? 'error'}`
  }

  return ok({ pago, comprobante, aviso }, 201)
}
