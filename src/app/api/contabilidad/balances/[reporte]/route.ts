import { getAuth, ok, unauth } from '@/lib/api-helpers'
import { BALANCE_REPORTES, buildBalanceReport } from '@/lib/balances'

export const runtime = 'nodejs'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ reporte: string }> }
) {
  const { reporte } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  if (!(BALANCE_REPORTES as readonly string[]).includes(reporte)) {
    return ok(
      { error: `Reporte inválido. Usa uno de: ${BALANCE_REPORTES.join(', ')}` },
      400
    )
  }

  const url = new URL(req.url)
  const contribuyente_id = url.searchParams.get('contribuyente_id') ?? ''
  const ejercicio_id = url.searchParams.get('ejercicio_id')

  if (!contribuyente_id) {
    return ok({ error: 'contribuyente_id es obligatorio' }, 400)
  }

  try {
    const report = await buildBalanceReport(supabase, { contribuyente_id, ejercicio_id, reporte })
    return ok(report)
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo generar el balance' }, 400)
  }
}
