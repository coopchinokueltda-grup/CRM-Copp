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
  const entidad = url.searchParams.get('entidad')
  const userId = url.searchParams.get('user_id')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('actividad')
    .select('*', { count: 'exact' })
    .order('creado_en', { ascending: false })
    .range(offset, offset + limit - 1)

  if (entidad) query = query.eq('entidad', entidad)
  if (userId) query = query.eq('user_id', userId)
  if (desde) query = query.gte('creado_en', desde)
  if (hasta) query = query.lte('creado_en', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ actividad: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['accion', 'entidad'])
  if (missing) return ok({ error: missing }, 400)

  let userNombre: string | null = body.user_nombre ?? null
  if (!userNombre) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('nombre')
      .eq('id', user.id)
      .maybeSingle()
    userNombre = profile?.nombre || user.email?.split('@')[0] || 'Sistema'
  }

  const { data, error } = await supabase
    .from('actividad')
    .insert({
      user_id: user.id,
      user_nombre: userNombre,
      accion: String(body.accion).trim(),
      entidad: String(body.entidad).trim(),
      detalles: body.detalles ? String(body.detalles) : null,
    })
    .select('*')
    .single()

  if (error) return dbError(error)
  return ok(data, 201)
}
