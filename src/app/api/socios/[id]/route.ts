import { getAuth, ok, unauth, dbError, readJson, pickDefined } from '@/lib/api-helpers'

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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('socios').select('*').eq('id', id).maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Socio no encontrado' }, 404)
  return ok(data)
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const payload = pickDefined(body, SOCIO_FIELDS)
  if (Object.keys(payload).length === 0) {
    return ok({ error: 'No hay campos para actualizar' }, 400)
  }
  if (payload.estado_socio !== undefined && payload.activo === undefined) {
    payload.activo = payload.estado_socio === 'activo'
  }

  const { data, error } = await supabase
    .from('socios')
    .update(payload)
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Socio no encontrado' }, 404)
  return ok(data)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('socios').delete().eq('id', id).select('id').maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Socio no encontrado' }, 404)
  return ok({ success: true, id })
}
