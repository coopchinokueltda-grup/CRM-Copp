import { getAuth, ok, unauth } from '@/lib/api-helpers'
import { calcularBalanceComprobacion } from '@/lib/contabilidad'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const contribuyente_id = url.searchParams.get('contribuyente_id')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  try {
    const balance = await calcularBalanceComprobacion(supabase, { contribuyente_id, desde, hasta })
    return ok({
      filtros: { contribuyente_id, desde, hasta },
      total_cuentas: balance.filas.length,
      ...balance,
    })
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo calcular el balance' }, 400)
  }
}
