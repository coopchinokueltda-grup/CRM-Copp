import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

const n = (v: any) => Number(v ?? 0)

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('productos')
    .select('id, codigo, nombre, marca, unidad, stock_actual, stock_minimo, costo_unitario, ubicacion, proveedores(nombre), categorias_producto(nombre)')
    .order('nombre', { ascending: true })
  if (error) return dbError(error)

  const productos = (data ?? [])
    .filter((p: any) => n(p.stock_actual) <= n(p.stock_minimo))
    .map((p: any) => ({
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      marca: p.marca,
      unidad: p.unidad,
      stock_actual: n(p.stock_actual),
      stock_minimo: n(p.stock_minimo),
      faltante: Math.max(0, n(p.stock_minimo) - n(p.stock_actual)),
      costo_unitario: n(p.costo_unitario),
      valor_stock: n(p.stock_actual) * n(p.costo_unitario),
      valor_reposicion: Math.max(0, n(p.stock_minimo) - n(p.stock_actual)) * n(p.costo_unitario),
      ubicacion: p.ubicacion,
      proveedor: p.proveedores?.nombre ?? null,
      categoria: p.categorias_producto?.nombre ?? null,
    }))

  return ok({
    total: productos.length,
    sin_stock: productos.filter((p: any) => p.stock_actual <= 0).length,
    valor_reposicion: productos.reduce((s: number, p: any) => s + p.valor_reposicion, 0),
    productos,
  })
}
