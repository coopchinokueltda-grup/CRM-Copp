import {
  getAuth,
  ok,
  unauth,
  dbError,
  readJson,
  pickDefined,
  parseLimit,
  parseOffset,
  requireFields,
} from '@/lib/api-helpers'

export const runtime = 'nodejs'

const PRODUCTO_FIELDS = [
  'codigo',
  'nombre',
  'marca',
  'categoria_id',
  'unidad',
  'lote',
  'fecha_vencimiento',
  'costo_unitario',
  'proveedor_id',
  'stock_actual',
  'stock_minimo',
  'ubicacion',
]

const NUMERICOS = ['costo_unitario', 'stock_actual', 'stock_minimo']

function mapProducto(p: any) {
  const stock = Number(p.stock_actual ?? 0)
  const minimo = Number(p.stock_minimo ?? 0)
  const costo = Number(p.costo_unitario ?? 0)
  return {
    ...p,
    bajo_stock: stock <= minimo,
    valor_stock: stock * costo,
  }
}

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const q = (url.searchParams.get('q') ?? '').trim()
  const categoria_id = url.searchParams.get('categoria_id')
  const proveedor_id = url.searchParams.get('proveedor_id')
  const soloBajoStock = url.searchParams.get('bajo_stock') === 'true'

  let query = supabase
    .from('productos')
    .select('*, proveedores(nombre), categorias_producto(nombre, tipo)', { count: 'exact' })
    .order('nombre', { ascending: true })

  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(`nombre.ilike.%${safe}%,codigo.ilike.%${safe}%,marca.ilike.%${safe}%,lote.ilike.%${safe}%`)
  }
  if (categoria_id) query = query.eq('categoria_id', categoria_id)
  if (proveedor_id) query = query.eq('proveedor_id', proveedor_id)

  if (soloBajoStock) {
    const { data, error } = await query
    if (error) return dbError(error)
    const todos = (data ?? []).map(mapProducto).filter((p) => p.bajo_stock)
    return ok({
      productos: todos.slice(offset, offset + limit),
      total: todos.length,
      limit,
      offset,
    })
  }

  const { data, error, count } = await query.range(offset, offset + limit - 1)
  if (error) return dbError(error)
  return ok({
    productos: (data ?? []).map(mapProducto),
    total: count ?? (data ?? []).length,
    limit,
    offset,
  })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['codigo', 'nombre', 'unidad'])
  if (missing) return ok({ error: missing }, 400)

  const payload = pickDefined(body, PRODUCTO_FIELDS)
  payload.codigo = String(payload.codigo).trim()
  payload.nombre = String(payload.nombre).trim()
  payload.unidad = String(payload.unidad).trim()
  for (const key of NUMERICOS) {
    if (payload[key] !== undefined) {
      const num = Number(payload[key])
      if (!Number.isFinite(num) || num < 0) {
        return ok({ error: `${key} debe ser un número mayor o igual a cero` }, 400)
      }
      payload[key] = num
    }
  }

  const { data, error } = await supabase.from('productos').insert(payload).select('*').single()
  if (error) return dbError(error)
  return ok(mapProducto(data), 201)
}
