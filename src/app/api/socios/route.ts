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

const SOCIO_FIELDS = [
  'nombre_completo',
  'ci',
  'fecha_nacimiento',
  'telefono',
  'email',
  'direccion',
  'comunidad',
  'latitud',
  'longitud',
  'fotografia_url',
  'fecha_ingreso',
  'estado_socio',
  'activo',
]

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const q = (url.searchParams.get('q') ?? '').trim()
  const estado = url.searchParams.get('estado')
  const activo = url.searchParams.get('activo')
  const comunidad = url.searchParams.get('comunidad')

  let query = supabase
    .from('socios')
    .select('*', { count: 'exact' })
    .order('nro_socio', { ascending: true })
    .range(offset, offset + limit - 1)

  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(
      `nombre_completo.ilike.%${safe}%,ci.ilike.%${safe}%,telefono.ilike.%${safe}%,email.ilike.%${safe}%,comunidad.ilike.%${safe}%`
    )
  }
  if (estado) query = query.eq('estado_socio', estado)
  if (activo === 'true' || activo === 'false') query = query.eq('activo', activo === 'true')
  if (comunidad) query = query.eq('comunidad', comunidad)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ socios: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['nombre_completo'])
  if (missing) return ok({ error: missing }, 400)

  const payload = pickDefined(body, SOCIO_FIELDS)
  payload.nombre_completo = String(payload.nombre_completo).trim()
  if (payload.activo === undefined) payload.activo = (payload.estado_socio ?? 'activo') === 'activo'

  const { data, error } = await supabase.from('socios').insert(payload).select('*').single()
  if (error) return dbError(error)
  return ok(data, 201)
}
