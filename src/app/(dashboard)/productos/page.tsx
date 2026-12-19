import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { formatGs, formatNumber } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ProductosPage() {
  const supabase = await createClient()

  const [productosRes, proveedoresRes, categoriasRes, almacenesRes] = await Promise.all([
    supabase
      .from('productos')
      .select('*, proveedores(nombre), categorias_producto(nombre, tipo)')
      .order('nombre', { ascending: true }),
    supabase.from('proveedores').select('id, nombre').order('nombre'),
    supabase.from('categorias_producto').select('id, nombre, tipo').order('nombre'),
    supabase.from('almacenes').select('id, nombre').eq('activo', true).order('nombre'),
  ])

  const productos = (productosRes.data ?? []).map((p: any) => {
    const stock = Number(p.stock_actual ?? 0)
    const minimo = Number(p.stock_minimo ?? 0)
    const costo = Number(p.costo_unitario ?? 0)
    return {
      ...p,
      bajo_stock: stock <= minimo ? 'Stock bajo' : 'Normal',
      valor_stock: stock * costo,
    }
  })
  const proveedores = proveedoresRes.data ?? []
  const categorias = categoriasRes.data ?? []
  const almacenes = almacenesRes.data ?? []

  const bajos = productos.filter((p) => p.bajo_stock === 'Stock bajo')
  const valorTotal = productos.reduce((s, p) => s + p.valor_stock, 0)
  const sinStock = productos.filter((p) => Number(p.stock_actual) <= 0).length

  const tipos = [
    { value: 'semillas', label: 'Semillas' },
    { value: 'fertilizantes', label: 'Fertilizantes' },
    { value: 'herbicidas', label: 'Herbicidas' },
    { value: 'insecticidas', label: 'Insecticidas' },
    { value: 'fungicidas', label: 'Fungicidas' },
    { value: 'herramientas', label: 'Herramientas' },
    { value: 'equipos', label: 'Equipos' },
    { value: 'combustible', label: 'Combustible' },
    { value: 'repuestos', label: 'Repuestos' },
    { value: 'otros', label: 'Otros' },
  ]

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Productos"
        subtitle="Catálogo de insumos y bienes con control de stock. El stock se modifica al registrar movimientos de inventario."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Productos" value={productos.length} detail={`${almacenes.length} almacenes activos`} />
        <StatCard label="Stock bajo" value={bajos.length} detail="En o por debajo del mínimo" />
        <StatCard label="Sin stock" value={sinStock} />
        <StatCard label="Valor del inventario" value={formatGs(valorTotal)} detail="Stock × costo unitario" />
      </section>

      {bajos.length > 0 && (
        <div className="card-base border-warning/30 bg-warning/5 px-4 py-3">
          <p className="text-[13px] font-medium text-ink">Reposición sugerida</p>
          <p className="mt-1 text-xs text-ink-secondary">
            {bajos
              .slice(0, 6)
              .map((p) => `${p.nombre} (${formatNumber(p.stock_actual)} ${p.unidad})`)
              .join(' · ')}
            {bajos.length > 6 ? ` · y ${bajos.length - 6} más` : ''}
          </p>
        </div>
      )}

      <CrudManager
        table="productos"
        title="Catálogo de productos"
        singular="Producto"
        rows={productos}
        searchKeys={['codigo', 'nombre', 'marca', 'lote', 'proveedores.nombre', 'categorias_producto.nombre']}
        defaults={{ unidad: 'unidad', stock_actual: 0, stock_minimo: 0, costo_unitario: 0 }}
        fields={[
          { name: 'codigo', label: 'Código', required: true, placeholder: 'PROD-001' },
          { name: 'nombre', label: 'Nombre del producto', required: true },
          { name: 'marca', label: 'Marca' },
          { name: 'unidad', label: 'Unidad de medida', required: true, placeholder: 'kg, litro, bolsa, unidad…', defaultValue: 'unidad' },
          {
            name: 'categoria_id',
            label: 'Categoría',
            type: 'select',
            options: categorias.map((c) => ({ value: c.id, label: `${c.nombre} (${c.tipo})` })),
          },
          {
            name: 'proveedor_id',
            label: 'Proveedor habitual',
            type: 'select',
            options: proveedores.map((p) => ({ value: p.id, label: p.nombre })),
          },
          { name: 'lote', label: 'Lote' },
          { name: 'fecha_vencimiento', label: 'Fecha de vencimiento', type: 'date' },
          { name: 'costo_unitario', label: 'Costo unitario (Gs.)', type: 'number', step: '0.01', defaultValue: 0 },
          {
            name: 'stock_actual',
            label: 'Stock actual',
            type: 'number',
            step: '0.01',
            defaultValue: 0,
            hint: 'Preferí registrar entradas/salidas en Movimientos para mantener trazabilidad.',
          },
          { name: 'stock_minimo', label: 'Stock mínimo', type: 'number', step: '0.01', defaultValue: 0 },
          { name: 'ubicacion', label: 'Ubicación', placeholder: 'Estante A-1, depósito central…' },
        ]}
        columns={[
          { key: 'codigo', label: 'Código', format: 'mono' },
          { key: 'nombre', label: 'Producto' },
          { key: 'categorias_producto.nombre', label: 'Categoría', emptyText: 'Sin categoría' },
          { key: 'stock_actual', label: 'Stock', format: 'number', align: 'right' },
          { key: 'unidad', label: 'Unidad' },
          { key: 'stock_minimo', label: 'Mínimo', format: 'number', align: 'right' },
          { key: 'costo_unitario', label: 'Costo', format: 'money', align: 'right' },
          {
            key: 'bajo_stock',
            label: 'Estado',
            format: 'badge',
            badgeMap: { 'Stock bajo': 'warning', Normal: 'success' },
          },
        ]}
      />
    </div>
  )
}
