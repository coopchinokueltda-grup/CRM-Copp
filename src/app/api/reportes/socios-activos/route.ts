import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const comunidad = url.searchParams.get('comunidad')
  const q = (url.searchParams.get('q') ?? '').trim()

  let query = supabase
    .from('socios')
    .select('id, nro_socio, nombre_completo, ci, telefono, email, comunidad, direccion, fecha_ingreso, estado_socio')
    .eq('activo', true)
    .order('nro_socio', { ascending: true })

  if (comunidad) query = query.eq('comunidad', comunidad)
  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(`nombre_completo.ilike.%${safe}%,ci.ilike.%${safe}%,comunidad.ilike.%${safe}%`)
  }

  const { data, error } = await query
  if (error) return dbError(error)

  return ok({ total: (data ?? []).length, socios: data ?? [] })
}
