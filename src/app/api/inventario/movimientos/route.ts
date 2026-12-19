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

const TIPOS = ['entrada', 'salida', 'ajuste', 'transferencia']

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const producto_id = url.searchParams.get('producto_id')
  const almacen_id = url.searchParams.get('almacen_id')
  const tipo_movimiento = url.searchParams.get('tipo_movimiento')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('movimientos_inventario')
    .select('*, productos(nombre, codigo, unidad), almacenes(nombre)', { count: 'exact' })
    .order('creado_en', { ascending: false })
    .range(offset, offset + limit - 1)

  if (producto_id) query = query.eq('producto_id', producto_id)
  if (almacen_id) query = query.eq('almacen_id', almacen_id)
  if (tipo_movimiento) query = query.eq('tipo_movimiento', tipo_movimiento)
  if (desde) query = query.gte('creado_en', desde)
  if (hasta) query = query.lte('creado_en', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ movimientos: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['producto_id', 'tipo_movimiento', 'cantidad'])
  if (missing) return ok({ error: missing }, 400)

  const tipo = String(body.tipo_movimiento)
  if (!TIPOS.includes(tipo)) {
    return ok({ error: `tipo_movimiento debe ser uno de: ${TIPOS.join(', ')}` }, 400)
  }
  const cantidad = Number(body.cantidad)
  if (!Number.isFinite(cantidad)) {
    return ok({ error: 'cantidad debe ser un número' }, 400)
  }
  if (tipo === 'ajuste') {
    if (cantidad === 0) return ok({ error: 'En un ajuste la cantidad no puede ser cero (usa negativo para restar)' }, 400)
  } else if (cantidad <= 0) {
    return ok({ error: 'La cantidad debe ser mayor a cero' }, 400)
  }

  const { data: producto, error: prodError } = await supabase
    .from('productos')
    .select('id, nombre, stock_actual, unidad')
    .eq('id', body.producto_id)
    .maybeSingle()
  if (prodError) return dbError(prodError)
  if (!producto) return ok({ error: 'Producto no encontrado' }, 404)

  if (tipo === 'salida' && cantidad > Number(producto.stock_actual ?? 0)) {
    return ok(
      {
        error: `Stock insuficiente para ${producto.nombre}: disponible ${producto.stock_actual} ${producto.unidad}, solicitado ${cantidad}`,
      },
      409
    )
  }

  const costo =
    body.costo_unitario !== undefined && body.costo_unitario !== null && body.costo_unitario !== ''
      ? Number(body.costo_unitario)
      : null
  if (costo !== null && (!Number.isFinite(costo) || costo < 0)) {
    return ok({ error: 'costo_unitario inválido' }, 400)
  }

  const { data: movimiento, error } = await supabase
    .from('movimientos_inventario')
    .insert({
      producto_id: body.producto_id,
      almacen_id: body.almacen_id || null,
      tipo_movimiento: tipo,
      cantidad,
      costo_unitario: costo,
      referencia_tipo: body.referencia_tipo ? String(body.referencia_tipo).trim() : null,
      referencia_id: body.referencia_id || null,
      observaciones: body.observaciones ? String(body.observaciones).trim() : null,
      usuario_id: user.id,
    })
    .select('*, productos(nombre, codigo, unidad), almacenes(nombre)')
    .single()
  if (error) return dbError(error)

  const { data: productoActualizado } = await supabase
    .from('productos')
    .select('stock_actual')
    .eq('id', body.producto_id)
    .maybeSingle()

  return ok(
    {
      movimiento,
      stock_actual: productoActualizado?.stock_actual ?? null,
    },
    201
  )
}
