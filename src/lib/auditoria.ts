import { createClient } from '@/lib/supabase/client'

let cachedNombre: string | null = null

/**
 * Registra una entrada en la tabla `actividad` (auditoría).
 * Uso desde componentes cliente. No interrumpe la operación si falla.
 */
export async function registrarActividad(accion: string, entidad: string, detalles?: string) {
  try {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!cachedNombre) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('nombre')
        .eq('id', user?.id ?? '')
        .maybeSingle()
      cachedNombre = profile?.nombre || user?.email?.split('@')[0] || 'Sistema'
    }

    await supabase.from('actividad').insert({
      user_id: user?.id ?? null,
      user_nombre: cachedNombre,
      accion,
      entidad,
      detalles: detalles ?? null,
    })
  } catch {
    // La auditoría no debe bloquear la operación principal.
  }
}
