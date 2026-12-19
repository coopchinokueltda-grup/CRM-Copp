import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('contratos')
    .select('*, proyectos(nombre), socios(nombre_completo, nro_socio, ci)')
    .eq('socio_id', socioId)
    .order('fecha', { ascending: false })
  if (error) return dbError(error)

  return ok({ contratos: data ?? [], total: (data ?? []).length })
}
