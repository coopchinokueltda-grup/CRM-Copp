import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'

export const dynamic = 'force-dynamic'

const TIPOS_INSUMO = [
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

export default async function ProveedoresPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('proveedores')
    .select('*, productos(id)')
    .order('nombre', { ascending: true })

  const proveedores = (data ?? []).map((p: any) => ({
    ...p,
    productos_count: p.productos?.length ?? 0,
    productos: undefined,
  }))
  const activos = proveedores.filter((p) => p.activo).length
  const tipos = new Set(proveedores.map((p) => p.tipo_insumo).filter(Boolean)).size

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Proveedores"
        subtitle="Empresas y personas que proveen insumos, equipos y servicios a la cooperativa."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Proveedores" value={proveedores.length} />
        <StatCard label="Activos" value={activos} />
        <StatCard label="Rubros cubiertos" value={tipos} />
      </section>

      <CrudManager
        table="proveedores"
        title="Padrón de proveedores"
        singular="Proveedor"
        rows={proveedores}
        searchKeys={['nombre', 'ruc', 'telefono', 'direccion']}
        defaults={{ activo: true, tipo_insumo: 'otros' }}
        fields={[
          { name: 'nombre', label: 'Nombre o razón social', required: true, colSpan: 2 },
          { name: 'ruc', label: 'RUC' },
          { name: 'telefono', label: 'Teléfono', type: 'tel' },
          {
            name: 'tipo_insumo',
            label: 'Rubro principal',
            type: 'select',
            allowEmpty: false,
            options: TIPOS_INSUMO,
            defaultValue: 'otros',
          },
          { name: 'direccion', label: 'Dirección', colSpan: 2 },
          { name: 'activo', label: 'Proveedor activo', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'nombre', label: 'Proveedor' },
          { key: 'ruc', label: 'RUC', format: 'mono', emptyText: '—' },
          {
            key: 'tipo_insumo',
            label: 'Rubro',
            format: 'badge',
            badgeMap: { semillas: 'success', fertilizantes: 'default', otros: 'neutral' },
          },
          { key: 'telefono', label: 'Teléfono', emptyText: '—' },
          { key: 'productos_count', label: 'Productos', format: 'number', align: 'right' },
          { key: 'activo', label: 'Activo', format: 'boolean' },
        ]}
      />
    </div>
  )
}
