import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'

export const dynamic = 'force-dynamic'

export default async function AlmacenesPage() {
  const supabase = await createClient()
  const [almacenesRes, movRes] = await Promise.all([
    supabase.from('almacenes').select('*').order('nombre', { ascending: true }),
    supabase.from('movimientos_inventario').select('almacen_id'),
  ])

  const movimientos = movRes.data ?? []
  const conteo = new Map<string, number>()
  movimientos.forEach((m) => {
    if (m.almacen_id) conteo.set(m.almacen_id, (conteo.get(m.almacen_id) ?? 0) + 1)
  })

  const almacenes = (almacenesRes.data ?? []).map((a) => ({
    ...a,
    movimientos_count: conteo.get(a.id) ?? 0,
  }))
  const activos = almacenes.filter((a) => a.activo).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Almacenes"
        subtitle="Depósitos y ubicaciones físicas donde se resguarda el inventario."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Almacenes" value={almacenes.length} />
        <StatCard label="Activos" value={activos} />
        <StatCard label="Movimientos registrados" value={movimientos.length} />
      </section>

      <CrudManager
        table="almacenes"
        title="Depósitos y almacenes"
        singular="Almacén"
        rows={almacenes}
        searchKeys={['nombre', 'ubicacion']}
        defaults={{ activo: true }}
        fields={[
          { name: 'nombre', label: 'Nombre del almacén', required: true, placeholder: 'Depósito central' },
          { name: 'ubicacion', label: 'Ubicación', placeholder: 'Sede central, planta baja' },
          { name: 'activo', label: 'Almacén activo', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'nombre', label: 'Almacén' },
          { key: 'ubicacion', label: 'Ubicación', emptyText: '—' },
          { key: 'movimientos_count', label: 'Movimientos', format: 'number', align: 'right' },
          { key: 'activo', label: 'Activo', format: 'boolean' },
        ]}
      />
    </div>
  )
}
