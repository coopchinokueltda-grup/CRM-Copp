import { FolderKanban } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'

export const dynamic = 'force-dynamic'

export default async function ProyectosPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('proyectos')
    .select('*, socios_proyectos(socio_id)')
    .order('nombre', { ascending: true })

  const proyectos = (data ?? []).map((p: any) => ({
    ...p,
    socios_count: p.socios_proyectos?.length ?? 0,
    socios_proyectos: undefined,
  }))

  const activos = proyectos.filter((p: any) => p.activo).length
  const totalAsignaciones = proyectos.reduce((s: number, p: any) => s + p.socios_count, 0)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Proyectos"
        subtitle="Proyectos agrícolas de la cooperativa. Abre un proyecto para asignar socios y lotes."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Proyectos registrados" value={proyectos.length} />
        <StatCard label="Proyectos activos" value={activos} />
        <StatCard label="Asignaciones de socios" value={totalAsignaciones} />
      </section>

      <CrudManager
        table="proyectos"
        title="Proyectos agrícolas"
        singular="Proyecto"
        rows={proyectos}
        detailPath="/proyectos"
        searchKeys={['nombre', 'descripcion']}
        fields={[
          { name: 'nombre', label: 'Nombre del proyecto', required: true, colSpan: 2, placeholder: 'Ej. Cultivo de sésamo 2026' },
          { name: 'descripcion', label: 'Descripción', type: 'textarea', colSpan: 2 },
          { name: 'activo', label: 'Proyecto activo', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'nombre', label: 'Proyecto', format: 'link' },
          { key: 'descripcion', label: 'Descripción' },
          { key: 'socios_count', label: 'Socios asignados', format: 'number', align: 'right' },
          { key: 'activo', label: 'Activo', format: 'boolean' },
        ]}
      />
    </div>
  )
}
