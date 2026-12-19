import { getAuth, ok, unauth, dbError, readJson, pickDefined } from '@/lib/api-helpers'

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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('empleados')
    .select('*, turnos(id, nombre, inicio, fin, tolerancia_minutos)')
    .eq('id', id)
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Empleado no encontrado' }, 404)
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
  const payload = pickDefined(body, EMPLEADO_FIELDS)
  if (Object.keys(payload).length === 0) {
    return ok({ error: 'No hay campos para actualizar' }, 400)
  }
  if (payload.estado !== undefined && !['Activo', 'Inactivo'].includes(payload.estado)) {
    return ok({ error: 'estado debe ser "Activo" o "Inactivo"' }, 400)
  }
  if (payload.codigo !== undefined) payload.codigo = String(payload.codigo).trim()
  if (payload.nombre !== undefined) payload.nombre = String(payload.nombre).trim()
  payload.actualizado_en = new Date().toISOString()

  const { data, error } = await supabase
    .from('empleados')
    .update(payload)
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Empleado no encontrado' }, 404)
  return ok(data)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('empleados').delete().eq('id', id).select('id').maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Empleado no encontrado' }, 404)
  return ok({ success: true, id })
}
