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

const RECIBO_FIELDS = [
  'contribuyente_id',
  'numero',
  'fecha',
  'tipo',
  'cliente_proveedor',
  'ruc',
  'monto_total',
  'condicion',
  'observacion',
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
    .from('recibos')
    .select('*, contribuyentes(razon_social, ruc)', { count: 'exact' })
    .order('fecha', { ascending: false })
    .range(offset, offset + limit - 1)

  if (contribuyente_id) query = query.eq('contribuyente_id', contribuyente_id)
  if (tipo) query = query.eq('tipo', tipo)
  if (desde) query = query.gte('fecha', desde)
  if (hasta) query = query.lte('fecha', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ recibos: data ?? [], total: count ?? (data ?? []).length, limit, offset })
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
    'cliente_proveedor',
    'ruc',
  ])
  if (missing) return ok({ error: missing }, 400)
  if (!['INGRESO', 'EGRESO'].includes(body.tipo)) {
    return ok({ error: 'tipo debe ser "INGRESO" o "EGRESO"' }, 400)
  }

  const payload = pickDefined(body, RECIBO_FIELDS)
  if (payload.monto_total !== undefined) payload.monto_total = Number(payload.monto_total) || 0

  const { data, error } = await supabase.from('recibos').insert(payload).select('*').single()
  if (error) return dbError(error)
  return ok(data, 201)
}
