import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const [finRes, pagaresRes] = await Promise.all([
    supabase
      .from('financiamientos')
      .select('*, pagares(id, numero, estado, monto, saldo, fecha_emision, fecha_vencimiento)')
      .eq('socio_id', socioId)
      .order('creado_en', { ascending: false }),
    supabase
      .from('pagares')
      .select('*')
      .eq('socio_id', socioId)
      .order('creado_en', { ascending: false }),
  ])

  if (finRes.error) return dbError(finRes.error)
  if (pagaresRes.error) return dbError(pagaresRes.error)

  const financiamientos = finRes.data ?? []
  const abiertos = financiamientos.filter((f) => ['pendiente', 'vencida'].includes(f.estado))

  return ok({
    financiamientos,
    pagares: pagaresRes.data ?? [],
    resumen: {
      total_financiado: financiamientos.reduce((s, f) => s + Number(f.monto_total ?? 0), 0),
      saldo_pendiente: abiertos.reduce((s, f) => s + Number(f.saldo_pendiente ?? 0), 0),
      deudas_abiertas: abiertos.length,
      total_registros: financiamientos.length,
    },
  })
}
