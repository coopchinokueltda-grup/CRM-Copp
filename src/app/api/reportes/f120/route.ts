import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

const n = (v: any) => Number(v ?? 0)

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const anioParam = url.searchParams.get('anio')
  const contribuyente_id = url.searchParams.get('contribuyente_id')
  const todos = anioParam === 'all' || anioParam === 'todos'
  const anio = todos ? null : Number(anioParam ?? new Date().getFullYear())

  if (!todos && (!Number.isInteger(anio) || (anio as number) < 2000 || (anio as number) > 2100)) {
    return ok({ error: 'El año es inválido (usa un año entre 2000 y 2100, o "all")' }, 400)
  }

  let query = supabase
    .from('f120_saldos')
    .select(
      'id, contribuyente_id, anio, mes, c47, c54, saldo_favor_inicial, creado_en, contribuyentes(razon_social, ruc)'
    )
    .order('anio', { ascending: false })
    .order('mes', { ascending: false })

  if (anio) query = query.eq('anio', anio)
  if (contribuyente_id) query = query.eq('contribuyente_id', contribuyente_id)

  const { data, error } = await query
  if (error) return dbError(error)

  const cierres = data ?? []
  return ok({
    anio: anio ?? 'todos',
    contribuyente_id,
    total: cierres.length,
    totales: {
      c47: cierres.reduce((s, c: any) => s + n(c.c47), 0),
      c54: cierres.reduce((s, c: any) => s + n(c.c54), 0),
      saldo_favor_inicial: cierres.reduce((s, c: any) => s + n(c.saldo_favor_inicial), 0),
    },
    cierres,
  })
}
