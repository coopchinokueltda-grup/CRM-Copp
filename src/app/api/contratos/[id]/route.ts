import { getAuth, ok, unauth, dbError, readJson, pickDefined } from '@/lib/api-helpers'

export const runtime = 'nodejs'

const ESTADOS = ['borrador', 'firmado', 'activo', 'finalizado', 'cancelado']
const CONTRATO_FIELDS = [
  'numero',
  'socio_id',
  'proyecto_id',
  'fecha',
  'campania',
  'estado',
  'pdf_url',
  'fecha_firma',
  'fecha_vencimiento',
]

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('contratos')
    .select('*, socios(*), proyectos(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Contrato no encontrado' }, 404)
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
  const payload = pickDefined(body, CONTRATO_FIELDS)
  if (Object.keys(payload).length === 0) {
    return ok({ error: 'No hay campos para actualizar' }, 400)
  }
  if (payload.estado !== undefined && !ESTADOS.includes(payload.estado)) {
    return ok({ error: `estado debe ser uno de: ${ESTADOS.join(', ')}` }, 400)
  }
  if (payload.numero !== undefined) payload.numero = String(payload.numero).trim()
  if (
    (payload.estado === 'firmado' || payload.estado === 'activo') &&
    payload.fecha_firma === undefined
  ) {
    payload.fecha_firma = new Date().toISOString()
  }

  const { data, error } = await supabase
    .from('contratos')
    .update(payload)
    .eq('id', id)
    .select('*, socios(nombre_completo, nro_socio, ci), proyectos(nombre)')
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Contrato no encontrado' }, 404)
  return ok(data)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('contratos').delete().eq('id', id).select('id').maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Contrato no encontrado' }, 404)
  return ok({ success: true, id })
}
