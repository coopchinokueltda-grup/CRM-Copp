import { getAuth, ok, unauth, dbError, readJson, requireFields } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['socio_id', 'cosecha_id'])
  if (missing) return ok({ error: missing }, 400)

  const descuento = Number(body.descuento_porcentaje ?? 0) || 0
  const amortizacion = Number(body.porcentaje_amortizacion ?? 0) || 0
  if (descuento < 0 || descuento > 100) {
    return ok({ error: 'descuento_porcentaje debe estar entre 0 y 100' }, 400)
  }
  if (amortizacion < 0 || amortizacion > 100) {
    return ok({ error: 'porcentaje_amortizacion debe estar entre 0 y 100' }, 400)
  }

  const { data: cosecha, error: cosechaError } = await supabase
    .from('cosechas')
    .select('id, socio_id, total_bruto')
    .eq('id', body.cosecha_id)
    .maybeSingle()
  if (cosechaError) return dbError(cosechaError)
  if (!cosecha) return ok({ error: 'Cosecha no encontrada' }, 404)
  if (cosecha.socio_id !== body.socio_id) {
    return ok({ error: 'La cosecha no pertenece al socio indicado' }, 400)
  }

  const { data: liquidacionId, error } = await supabase.rpc('registrar_liquidacion', {
    p_socio_id: body.socio_id,
    p_cosecha_id: body.cosecha_id,
    p_descuento_porcentaje: descuento,
    p_porcentaje_amortizacion: amortizacion,
  })
  if (error) return dbError(error)

  const { data: liquidacion } = await supabase
    .from('liquidaciones')
    .select('*, amortizaciones(*), socios(nombre_completo, nro_socio)')
    .eq('id', liquidacionId)
    .maybeSingle()

  return ok({ liquidacion_id: liquidacionId, liquidacion: liquidacion ?? null }, 201)
}
