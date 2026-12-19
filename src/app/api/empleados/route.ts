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

const EMPLEADO_FIELDS = [
  'socio_id',
  'codigo',
  'ci',
  'nombre',
  'email',
  'telefono',
  'departamento',
  'rol',
  'turno_id',
  'estado',
  'fecha_ingreso',
  'avatar_url',
]

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const q = (url.searchParams.get('q') ?? '').trim()
  const estado = url.searchParams.get('estado')
  const departamento = url.searchParams.get('departamento')

  let query = supabase
    .from('empleados')
    .select('*, turnos(id, nombre, inicio, fin, tolerancia_minutos)', { count: 'exact' })
    .order('nombre', { ascending: true })
    .range(offset, offset + limit - 1)

  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(
      `nombre.ilike.%${safe}%,codigo.ilike.%${safe}%,ci.ilike.%${safe}%,email.ilike.%${safe}%,departamento.ilike.%${safe}%,rol.ilike.%${safe}%`
    )
  }
  if (estado) query = query.eq('estado', estado)
  if (departamento) query = query.eq('departamento', departamento)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ empleados: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['codigo', 'nombre'])
  if (missing) return ok({ error: missing }, 400)

  const payload = pickDefined(body, EMPLEADO_FIELDS)
  payload.codigo = String(payload.codigo).trim()
  payload.nombre = String(payload.nombre).trim()
  if (payload.estado !== undefined && !['Activo', 'Inactivo'].includes(payload.estado)) {
    return ok({ error: 'estado debe ser "Activo" o "Inactivo"' }, 400)
  }

  const { data, error } = await supabase.from('empleados').insert(payload).select('*').single()
  if (error) return dbError(error)
  return ok(data, 201)
}
