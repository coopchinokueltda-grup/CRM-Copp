import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.rpc('historial_amortizaciones_socio', {
    p_socio_id: socioId,
  })
  if (error) return dbError(error)

  const historial = data ?? []
  return ok({
    historial,
    totales: {
      registros: historial.length,
      total_amortizado: historial.reduce((s: number, h: any) => s + Number(h.importe_amortizado ?? 0), 0),
      total_recibido: historial.reduce((s: number, h: any) => s + Number(h.importe_recibido ?? 0), 0),
      total_produccion_bruta: historial.reduce((s: number, h: any) => s + Number(h.produccion_bruta ?? 0), 0),
      deuda_restante_actual:
        historial.length > 0 ? Number(historial[0].deuda_restante ?? 0) : 0,
    },
  })
}
