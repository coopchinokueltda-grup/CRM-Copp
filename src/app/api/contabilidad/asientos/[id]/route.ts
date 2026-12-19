import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('asientos')
    .select(
      '*, contribuyentes(*), ejercicios(*), asiento_detalles(id, cuenta_id, debe, haber, cuentas(id, codigo, nombre, tipo))'
    )
    .eq('id', id)
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Asiento no encontrado' }, 404)

  const detalles = (data as any).asiento_detalles ?? []
  return ok({
    ...data,
    total_debe: detalles.reduce((s: number, d: any) => s + Number(d.debe ?? 0), 0),
    total_haber: detalles.reduce((s: number, d: any) => s + Number(d.haber ?? 0), 0),
  })
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('asientos').delete().eq('id', id).select('id').maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Asiento no encontrado' }, 404)
  return ok({ success: true, id })
}
