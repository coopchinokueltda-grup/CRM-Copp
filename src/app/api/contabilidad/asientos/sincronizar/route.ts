import { getAuth, ok, unauth, readJson } from '@/lib/api-helpers'
import { sincronizarAsientosFaltantes } from '@/lib/asientos-sync'

export const runtime = 'nodejs'

/**
 * POST /api/contabilidad/asientos/sincronizar
 * Body: { contribuyente_id, ejercicio_id? }
 * Crea los asientos automáticos de las compras y ventas que aún no tienen asiento contable.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const contribuyente_id = String(body?.contribuyente_id ?? '').trim()
  if (!contribuyente_id) return ok({ error: 'contribuyente_id es obligatorio' }, 400)
  const ejercicio_id = body?.ejercicio_id ? String(body.ejercicio_id) : null

  try {
    const result = await sincronizarAsientosFaltantes(supabase, {
      contribuyente_id,
      ejercicio_id,
      userId: user.id,
    })
    return ok(result)
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudieron sincronizar los asientos' }, 400)
  }
}
