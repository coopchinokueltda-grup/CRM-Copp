import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'

export const dynamic = 'force-dynamic'

export default async function TurnosPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('turnos').select('*').order('nombre', { ascending: true })
  const turnos = data ?? []
  const activos = turnos.filter((t) => t.activo).length
  const sedes = new Set(turnos.map((t) => t.sede).filter(Boolean)).size

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Turnos"
        subtitle="Horarios de trabajo, tolerancias de marcación y sedes."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Turnos definidos" value={turnos.length} />
        <StatCard label="Turnos activos" value={activos} />
        <StatCard label="Sedes" value={sedes} />
      </section>

      <CrudManager
        table="turnos"
        title="Horarios y turnos"
        singular="Turno"
        rows={turnos}
        searchKeys={['nombre', 'sede', 'dias_semana']}
        defaults={{ tolerancia_minutos: 10, sede: 'Sede Central', dias_semana: 'Lunes a Viernes' }}
        fields={[
          { name: 'nombre', label: 'Nombre del turno', required: true, placeholder: 'Turno mañana' },
          { name: 'sede', label: 'Sede', required: true, defaultValue: 'Sede Central' },
          { name: 'inicio', label: 'Hora de inicio', type: 'time', required: true, defaultValue: '08:00' },
          { name: 'fin', label: 'Hora de fin', type: 'time', required: true, defaultValue: '17:00' },
          {
            name: 'tolerancia_minutos',
            label: 'Tolerancia (minutos)',
            type: 'number',
            step: '1',
            defaultValue: 10,
          },
          { name: 'dias_semana', label: 'Días de la semana', defaultValue: 'Lunes a Viernes', colSpan: 2 },
          { name: 'activo', label: 'Turno activo', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'nombre', label: 'Turno' },
          { key: 'sede', label: 'Sede' },
          { key: 'inicio', label: 'Inicio', format: 'mono' },
          { key: 'fin', label: 'Fin', format: 'mono' },
          { key: 'tolerancia_minutos', label: 'Tolerancia', align: 'right', format: 'number' },
          { key: 'dias_semana', label: 'Días' },
          { key: 'activo', label: 'Activo', format: 'boolean' },
        ]}
      />
    </div>
  )
}
