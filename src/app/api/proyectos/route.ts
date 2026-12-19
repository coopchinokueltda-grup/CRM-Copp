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
  const q = (url.searchParams.get('q') ?? '').trim()

  let query = supabase
    .from('proyectos')
    .select('*, socios_proyectos(socio_id)', { count: 'exact' })
    .order('nombre', { ascending: true })
    .range(offset, offset + limit - 1)

  if (activo === 'true' || activo === 'false') query = query.eq('activo', activo === 'true')
  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(`nombre.ilike.%${safe}%,descripcion.ilike.%${safe}%`)
  }

  const { data, error, count } = await query
  if (error) return dbError(error)

  const proyectos = (data ?? []).map((p: any) => {
    const { socios_proyectos, ...rest } = p
    return { ...rest, socios_count: socios_proyectos?.length ?? 0 }
  })

  return ok({ proyectos, total: count ?? proyectos.length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['nombre'])
  if (missing) return ok({ error: missing }, 400)

  const { data, error } = await supabase
    .from('proyectos')
    .insert({
      nombre: String(body.nombre).trim(),
      descripcion: body.descripcion ? String(body.descripcion).trim() : null,
      activo: body.activo !== undefined ? Boolean(body.activo) : true,
    })
    .select('*')
    .single()
  if (error) return dbError(error)
  return ok({ ...data, socios_count: 0 }, 201)
}
