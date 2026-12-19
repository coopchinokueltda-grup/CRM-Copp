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

    const porTipo: Record<string, { debe: number; haber: number; saldo_deudor: number; saldo_acreedor: number }> = {}
    for (const f of balance.filas) {
      const acc = porTipo[f.tipo] ?? { debe: 0, haber: 0, saldo_deudor: 0, saldo_acreedor: 0 }
      acc.debe += f.debe
      acc.haber += f.haber
      acc.saldo_deudor += f.saldo_deudor
      acc.saldo_acreedor += f.saldo_acreedor
      porTipo[f.tipo] = acc
    }

    return ok({ ...balance, por_tipo: porTipo, filtros: { contribuyente_id, desde, hasta } })
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo calcular el balance' }, 400)
  }
}
