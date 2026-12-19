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

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const activo = url.searchParams.get('activo')

  let query = supabase
    .from('almacenes')
    .select('*', { count: 'exact' })
    .order('nombre', { ascending: true })
    .range(offset, offset + limit - 1)
  if (activo === 'true' || activo === 'false') query = query.eq('activo', activo === 'true')

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ almacenes: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['nombre'])
  if (missing) return ok({ error: missing }, 400)

  const { data, error } = await supabase
    .from('almacenes')
    .insert({
      nombre: String(body.nombre).trim(),
      ubicacion: body.ubicacion ? String(body.ubicacion).trim() : null,
      activo: body.activo !== undefined ? Boolean(body.activo) : true,
    })
    .select('*')
    .single()
  if (error) return dbError(error)
  return ok(data, 201)
}
