import { getAuth, ok, unauth, dbError, parseLimit, parseOffset } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function getPagosDeSocio(req: Request, socioId: string) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))

  const [pagosRes, totalRes] = await Promise.all([
    supabase
      .from('pagos')
      .select('*, socios(nombre_completo, nro_socio), sifen_comprobantes(id, nro_comprobante, estado)', {
        count: 'exact',
      })
      .eq('socio_id', socioId)
      .order('fecha_pago', { ascending: false })
      .order('creado_en', { ascending: false })
      .range(offset, offset + limit - 1),
    supabase.from('pagos').select('monto').eq('socio_id', socioId),
  ])

  if (pagosRes.error) return dbError(pagosRes.error)
  if (totalRes.error) return dbError(totalRes.error)

  const pagos = pagosRes.data ?? []
  const montoTotal = (totalRes.data ?? []).reduce((s, p: any) => s + Number(p.monto ?? 0), 0)

  return ok({
    pagos,
    total: pagosRes.count ?? pagos.length,
    monto_total: montoTotal,
    limit,
    offset,
  })
}
