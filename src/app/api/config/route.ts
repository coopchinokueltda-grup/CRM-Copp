import { getAuth, ok, unauth, dbError, readJson, pickDefined } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('config').select('*').eq('id', 1).maybeSingle()
  if (error) return dbError(error)
  return ok(data ?? null)
}

export async function PUT(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const payload = pickDefined(body, [
    'nombre_cooperativa',
    'ruc',
    'timbrado',
    'establecimiento',
    'punto_expedicion',
    'nro_factura_inicio',
    'direccion',
    'telefono',
    'email',
    'cuota_mensual',
    'cuota_solidaridad',
    'logo_url',
  ])

  if (payload.nombre_cooperativa !== undefined && !String(payload.nombre_cooperativa).trim()) {
    return ok({ error: 'El nombre de la cooperativa no puede estar vacío' }, 400)
  }
  if (payload.nro_factura_inicio !== undefined) {
    payload.nro_factura_inicio = Number(payload.nro_factura_inicio) || 1
  }
  if (payload.cuota_mensual !== undefined) {
    payload.cuota_mensual = Number(payload.cuota_mensual) || 10000
  }
  if (payload.cuota_solidaridad !== undefined) {
    payload.cuota_solidaridad = Number(payload.cuota_solidaridad) || 5000
  }
  payload.id = 1
  payload.actualizado_en = new Date().toISOString()

  const { data, error } = await supabase
    .from('config')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single()

  if (error) return dbError(error)
  return ok(data)
}
