import {
  getAuth,
  ok,
  unauth,
  dbError,
  readJson,
  parseLimit,
  parseOffset,
  requireFields,
} from '@/lib/api-helpers'

export const runtime = 'nodejs'

const round2 = (v: number) => Math.round(v * 100) / 100

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const contribuyente_id = url.searchParams.get('contribuyente_id')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')
  const ejercicio_id = url.searchParams.get('ejercicio_id')

  let query = supabase
    .from('asientos')
    .select(
      '*, contribuyentes(razon_social, ruc), ejercicios(anio), asiento_detalles(id, cuenta_id, debe, haber, cuentas(codigo, nombre))',
      { count: 'exact' }
    )
    .order('fecha', { ascending: false })
    .order('numero', { ascending: false })
    .range(offset, offset + limit - 1)

  if (contribuyente_id) query = query.eq('contribuyente_id', contribuyente_id)
  if (ejercicio_id) query = query.eq('ejercicio_id', ejercicio_id)
  if (desde) query = query.gte('fecha', desde)
  if (hasta) query = query.lte('fecha', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)

  const asientos = (data ?? []).map((a: any) => {
    const detalles = a.asiento_detalles ?? []
    return {
      ...a,
      total_debe: detalles.reduce((s: number, d: any) => s + Number(d.debe ?? 0), 0),
      total_haber: detalles.reduce((s: number, d: any) => s + Number(d.haber ?? 0), 0),
      lineas: detalles.length,
    }
  })

  return ok({ asientos, total: count ?? asientos.length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['contribuyente_id'])
  if (missing) return ok({ error: missing }, 400)
  if (!body.fecha || !/^\d{4}-\d{2}-\d{2}$/.test(String(body.fecha))) {
    return ok({ error: 'La fecha es obligatoria con formato YYYY-MM-DD' }, 400)
  }

  const rawDetalles: any[] = Array.isArray(body.detalles) ? body.detalles : []
  if (rawDetalles.length < 2) {
    return ok({ error: 'El asiento requiere al menos dos líneas (detalles)' }, 400)
  }

  const detalles: { cuenta_id: string; debe: number; haber: number }[] = []
  for (const d of rawDetalles) {
    const cuenta_id = String(d?.cuenta_id ?? '').trim()
    const debe = Number(d?.debe ?? 0)
    const haber = Number(d?.haber ?? 0)
    if (!cuenta_id) return ok({ error: 'Cada línea requiere cuenta_id' }, 400)
    if (!Number.isFinite(debe) || !Number.isFinite(haber) || debe < 0 || haber < 0) {
      return ok({ error: 'Los montos de debe y haber deben ser números positivos' }, 400)
    }
    if (debe > 0 && haber > 0) {
      return ok({ error: 'Una línea no puede tener débito y crédito a la vez' }, 400)
    }
    if (debe === 0 && haber === 0) continue
    detalles.push({ cuenta_id, debe: round2(debe), haber: round2(haber) })
  }

  if (detalles.length < 2) {
    return ok({ error: 'El asiento requiere al menos dos líneas con monto mayor a cero' }, 400)
  }

  const totalDebe = round2(detalles.reduce((s, d) => s + d.debe, 0))
  const totalHaber = round2(detalles.reduce((s, d) => s + d.haber, 0))
  if (Math.abs(totalDebe - totalHaber) > 0.009) {
    return ok(
      { error: `El asiento no cuadra: debe ${totalDebe} vs haber ${totalHaber}`, total_debe: totalDebe, total_haber: totalHaber },
      400
    )
  }

  // Verificar que las cuentas existan y pertenezcan al contribuyente
  const cuentaIds = Array.from(new Set(detalles.map((d) => d.cuenta_id)))
  const { data: cuentas, error: cuentasError } = await supabase
    .from('cuentas')
    .select('id, contribuyente_id')
    .in('id', cuentaIds)
  if (cuentasError) return dbError(cuentasError)
  const validas = new Set(
    (cuentas ?? [])
      .filter((c: any) => c.contribuyente_id === body.contribuyente_id)
      .map((c: any) => c.id)
  )
  const invalida = cuentaIds.find((id) => !validas.has(id))
  if (invalida) {
    return ok({ error: 'Una de las cuentas no existe o no pertenece al contribuyente indicado' }, 400)
  }

  const { data: existentes, error: numError } = await supabase
    .from('asientos')
    .select('numero')
    .eq('contribuyente_id', body.contribuyente_id)
    .order('numero', { ascending: false })
    .limit(1)
  if (numError) return dbError(numError)
  const numero = Number(existentes?.[0]?.numero ?? 0) + 1

  const { data: asiento, error } = await supabase
    .from('asientos')
    .insert({
      contribuyente_id: body.contribuyente_id,
      ejercicio_id: body.ejercicio_id || null,
      numero,
      fecha: body.fecha,
      descripcion: body.descripcion ? String(body.descripcion).trim() : null,
      created_by: user.id,
    })
    .select('*')
    .single()
  if (error) return dbError(error)

  const { data: detallesCreados, error: detError } = await supabase
    .from('asiento_detalles')
    .insert(detalles.map((d) => ({ ...d, asiento_id: asiento.id })))
    .select('*')

  if (detError) {
    await supabase.from('asientos').delete().eq('id', asiento.id)
    return dbError(detError)
  }

  return ok(
    {
      ...asiento,
      asiento_detalles: detallesCreados ?? [],
      total_debe: totalDebe,
      total_haber: totalHaber,
    },
    201
  )
}
