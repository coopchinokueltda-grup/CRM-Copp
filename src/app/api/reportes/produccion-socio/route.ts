import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

const n = (v: any) => Number(v ?? 0)

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('cosechas')
    .select('socio_id, fecha, kg_entregados, precio_kg, total_bruto, socios(nombre_completo, nro_socio)')
    .order('fecha', { ascending: false })
  if (desde) query = query.gte('fecha', desde)
  if (hasta) query = query.lte('fecha', hasta)

  const { data, error } = await query
  if (error) return dbError(error)

  const mapa = new Map<
    string,
    { socio_id: string; nro_socio: number; nombre: string; entregas: number; kg_entregados: number; monto_total: number }
  >()

  for (const c of data ?? []) {
    const key = (c as any).socio_id
    const prev = mapa.get(key) ?? {
      socio_id: key,
      nro_socio: n((c as any).socios?.nro_socio),
      nombre: (c as any).socios?.nombre_completo ?? 'Socio',
      entregas: 0,
      kg_entregados: 0,
      monto_total: 0,
    }
    prev.entregas += 1
    prev.kg_entregados += n(c.kg_entregados)
    prev.monto_total += n(c.total_bruto)
    mapa.set(key, prev)
  }

  const produccion = Array.from(mapa.values())
    .map((p) => ({
      ...p,
      precio_promedio_kg: p.kg_entregados > 0 ? p.monto_total / p.kg_entregados : 0,
    }))
    .sort((a, b) => b.monto_total - a.monto_total)

  return ok({
    filtros: { desde, hasta },
    totales: {
      socios: produccion.length,
      entregas: produccion.reduce((s, p) => s + p.entregas, 0),
      kg_entregados: produccion.reduce((s, p) => s + p.kg_entregados, 0),
      monto_total: produccion.reduce((s, p) => s + p.monto_total, 0),
    },
    produccion,
  })
}
