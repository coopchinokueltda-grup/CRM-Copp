import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { monthRange, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const ESTADOS = ['siembra', 'crecimiento', 'floracion', 'fructificacion', 'cosecha', 'finalizado'].map(
  (e) => ({ value: e, label: e.charAt(0).toUpperCase() + e.slice(1) })
)

export default async function VisitasPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [visitasRes, sociosRes, tecnicosRes] = await Promise.all([
    supabase
      .from('visitas_tecnicas')
      .select('*, socios(nombre_completo, nro_socio, comunidad), profiles(nombre)')
      .order('fecha', { ascending: false })
      .order('creado_en', { ascending: false }),
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo, comunidad')
      .eq('activo', true)
      .order('nombre_completo'),
    supabase.from('profiles').select('id, nombre').order('nombre'),
  ])

  const visitas = visitasRes.data ?? []
  const now = new Date()
  const { start, end } = monthRange(now.getFullYear(), now.getMonth() + 1)
  const delMes = visitas.filter((v) => v.fecha >= start && v.fecha <= end).length
  const conProblemas = visitas.filter((v) => v.plagas || v.enfermedades).length
  const conRecomendaciones = visitas.filter((v) => v.recomendaciones).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Visitas técnicas"
        subtitle="Seguimiento de campo por socio: estado del cultivo, plagas, enfermedades y recomendaciones."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Visitas registradas" value={visitas.length} />
        <StatCard label="Visitas del mes" value={delMes} />
        <StatCard label="Con plagas o enfermedades" value={conProblemas} />
        <StatCard label="Con recomendaciones" value={conRecomendaciones} />
      </section>

      <CrudManager
        table="visitas_tecnicas"
        title="Informes de visita"
        singular="Visita técnica"
        rows={visitas}
        searchKeys={['socios.nombre_completo', 'profiles.nombre', 'plagas', 'enfermedades', 'comunidad']}
        defaults={{ fecha: todayISO(), tecnico_id: user?.id ?? '', floracion: false, fructificacion: false }}
        fields={[
          {
            name: 'socio_id',
            label: 'Socio visitado',
            type: 'select',
            required: true,
            options: (sociosRes.data ?? []).map((s) => ({
              value: s.id,
              label: `N° ${String(s.nro_socio).padStart(4, '0')} · ${s.nombre_completo}${s.comunidad ? ` (${s.comunidad})` : ''}`,
            })),
          },
          {
            name: 'tecnico_id',
            label: 'Técnico responsable',
            type: 'select',
            required: true,
            allowEmpty: false,
            options: (tecnicosRes.data ?? []).map((t) => ({ value: t.id, label: t.nombre || 'Usuario' })),
          },
          { name: 'fecha', label: 'Fecha de visita', type: 'date', required: true, defaultValue: todayISO() },
          { name: 'estado_cultivo', label: 'Estado del cultivo', type: 'select', options: ESTADOS },
          { name: 'altura_planta', label: 'Altura de planta (m)', type: 'number', step: '0.01' },
          { name: 'latitud', label: 'Latitud', type: 'number', step: '0.0000001' },
          { name: 'longitud', label: 'Longitud', type: 'number', step: '0.0000001' },
          { name: 'floracion', label: 'En floración', type: 'checkbox' },
          { name: 'fructificacion', label: 'En fructificación', type: 'checkbox' },
          { name: 'plagas', label: 'Plagas detectadas', colSpan: 2 },
          { name: 'enfermedades', label: 'Enfermedades detectadas', colSpan: 2 },
          { name: 'observaciones', label: 'Observaciones', type: 'textarea', colSpan: 2 },
          { name: 'recomendaciones', label: 'Recomendaciones', type: 'textarea', colSpan: 2 },
        ]}
        columns={[
          { key: 'fecha', label: 'Fecha', format: 'date' },
          { key: 'socios.nombre_completo', label: 'Socio' },
          { key: 'profiles.nombre', label: 'Técnico' },
          {
            key: 'estado_cultivo',
            label: 'Cultivo',
            format: 'badge',
            badgeMap: {
              siembra: 'default',
              crecimiento: 'default',
              floracion: 'warning',
              fructificacion: 'warning',
              cosecha: 'success',
              finalizado: 'neutral',
            },
          },
          { key: 'altura_planta', label: 'Altura', format: 'number', align: 'right' },
          { key: 'plagas', label: 'Plagas', emptyText: 'Sin plagas' },
          { key: 'recomendaciones', label: 'Recomendaciones', emptyText: '—' },
        ]}
      />
    </div>
  )
}
