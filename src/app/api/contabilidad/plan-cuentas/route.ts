import { getAuth, ok, unauth, readJson } from '@/lib/api-helpers'
import { inicializarPlanCuentas } from '@/lib/plan-cuentas'

export const runtime = 'nodejs'

/**
 * POST /api/contabilidad/plan-cuentas
 * Body: { contribuyente_id }
 * Crea el plan de cuentas estándar para el contribuyente si todavía no tiene cuentas.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const contribuyente_id = String(body?.contribuyente_id ?? '').trim()
  if (!contribuyente_id) return ok({ error: 'contribuyente_id es obligatorio' }, 400)

  try {
    const creadas = await inicializarPlanCuentas(supabase, contribuyente_id)
    return ok({ ok: true, creadas }, 201)
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo inicializar el plan de cuentas' }, 400)
  }
}
