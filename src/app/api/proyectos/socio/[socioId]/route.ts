import { getAuth, ok, unauth, dbError, readJson, requireFields } from '@/lib/api-helpers'

export const runtime = 'nodejs'

const ESTADOS_CULTIVO = ['siembra', 'crecimiento', 'floracion', 'fructificacion', 'cosecha', 'finalizado']

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('socios_proyectos')
    .select('*, proyectos(id, nombre, descripcion, activo)')
    .eq('socio_id', socioId)
  if (error) return dbError(error)

  const filas = data ?? []
  const tecnicoIds = Array.from(new Set(filas.map((f: any) => f.tecnico_asignado).filter(Boolean)))
  let tecnicos: any[] = []
  if (tecnicoIds.length > 0) {
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, nombre, email')
      .in('id', tecnicoIds)
    tecnicos = profs ?? []
  }

  const asignaciones = filas.map((f: any) => ({
    ...f,
    tecnico: tecnicos.find((t) => t.id === f.tecnico_asignado) ?? null,
  }))

  return ok({ asignaciones })
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['proyecto_id'])
  if (missing) return ok({ error: missing }, 400)

  const estado = body.estado_cultivo ?? 'siembra'
  if (!ESTADOS_CULTIVO.includes(estado)) {
    return ok({ error: `estado_cultivo debe ser uno de: ${ESTADOS_CULTIVO.join(', ')}` }, 400)
  }

  const payload = {
    socio_id: socioId,
    proyecto_id: body.proyecto_id,
    hectareas: body.hectareas !== undefined && body.hectareas !== '' ? Number(body.hectareas) : null,
    plantas_entregadas:
      body.plantas_entregadas !== undefined && body.plantas_entregadas !== ''
        ? Number(body.plantas_entregadas)
        : null,
    fecha_estimada_cosecha: body.fecha_estimada_cosecha || null,
    tecnico_asignado: body.tecnico_asignado || null,
    estado_cultivo: estado,
  }

  if (payload.hectareas !== null && (!Number.isFinite(payload.hectareas) || payload.hectareas < 0)) {
    return ok({ error: 'hectareas debe ser un número positivo' }, 400)
  }
  if (
    payload.plantas_entregadas !== null &&
    (!Number.isFinite(payload.plantas_entregadas) || payload.plantas_entregadas < 0)
  ) {
    return ok({ error: 'plantas_entregadas debe ser un número positivo' }, 400)
  }

  const { data, error } = await supabase
    .from('socios_proyectos')
    .upsert(payload, { onConflict: 'socio_id,proyecto_id' })
    .select('*, proyectos(id, nombre, descripcion, activo)')
    .single()
  if (error) return dbError(error)
  return ok(data, 201)
}
