import { getAuth, ok, unauth, dbError, readJson, pickDefined } from '@/lib/api-helpers'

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
  return { ...p, bajo_stock: stock <= minimo, valor_stock: stock * costo }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('productos')
    .select('*, proveedores(nombre), categorias_producto(nombre, tipo)')
    .eq('id', id)
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Producto no encontrado' }, 404)
  return ok(mapProducto(data))
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const payload = pickDefined(body, PRODUCTO_FIELDS)
  if (Object.keys(payload).length === 0) {
    return ok({ error: 'No hay campos para actualizar' }, 400)
  }

  for (const key of NUMERICOS) {
    if (payload[key] !== undefined) {
      const num = Number(payload[key])
      if (!Number.isFinite(num) || num < 0) {
        return ok({ error: `${key} debe ser un número mayor o igual a cero` }, 400)
      }
      payload[key] = num
    }
  }
  if (payload.codigo !== undefined) payload.codigo = String(payload.codigo).trim()
  if (payload.nombre !== undefined) payload.nombre = String(payload.nombre).trim()
  if (payload.unidad !== undefined) payload.unidad = String(payload.unidad).trim()

  const { data, error } = await supabase
    .from('productos')
    .update(payload)
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Producto no encontrado' }, 404)
  return ok(mapProducto(data))
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase.from('productos').delete().eq('id', id).select('id').maybeSingle()
  if (error) return dbError(error)
  if (!data) return ok({ error: 'Producto no encontrado' }, 404)
  return ok({ success: true, id })
}
