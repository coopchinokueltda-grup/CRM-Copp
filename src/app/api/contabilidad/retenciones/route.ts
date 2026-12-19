import {
  getAuth,
  ok,
  unauth,
  dbError,
  readJson,
  pickDefined,
  parseLimit,
  parseOffset,
  requireFields,
} from '@/lib/api-helpers'

export const runtime = 'nodejs'

const RETENCION_FIELDS = [
  'contribuyente_id',
  'numero',
  'fecha',
  'tipo',
  'proveedor_cliente',
  'ruc',
  'porcentaje',
  'base_imponible',
  'monto_retenido',
]

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const contribuyente_id = url.searchParams.get('contribuyente_id')
  const tipo = url.searchParams.get('tipo')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('retenciones')
    .select('*, contribuyentes(razon_social, ruc)', { count: 'exact' })
    .order('fecha', { ascending: false })
    .range(offset, offset + limit - 1)

  if (contribuyente_id) query = query.eq('contribuyente_id', contribuyente_id)
  if (tipo) query = query.eq('tipo', tipo)
  if (desde) query = query.gte('fecha', desde)
  if (hasta) query = query.lte('fecha', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ retenciones: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, [
    'contribuyente_id',
    'numero',
    'fecha',
    'tipo',
    'proveedor_cliente',
    'ruc',
  ])
  if (missing) return ok({ error: missing }, 400)

  const payload = pickDefined(body, RETENCION_FIELDS)
  if (payload.monto_retenido === undefined && payload.porcentaje !== undefined && payload.base_imponible !== undefined) {
    payload.monto_retenido = Math.round(Number(payload.base_imponible) * Number(payload.porcentaje)) / 100
  }

  const { data, error } = await supabase.from('retenciones').insert(payload).select('*').single()
  if (error) return dbError(error)
  return ok(data, 201)
}
