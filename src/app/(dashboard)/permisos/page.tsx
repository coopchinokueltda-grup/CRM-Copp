import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { PermisosPanel } from '@/components/rrhh/permisos-panel'

export const dynamic = 'force-dynamic'

export default async function PermisosPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [solicitudesRes, empleadosRes, perfilRes] = await Promise.all([
    supabase
      .from('solicitudes_permiso')
      .select('*, empleados(nombre, codigo, departamento)')
      .order('creado_en', { ascending: false }),
    supabase.from('empleados').select('id, codigo, nombre').eq('estado', 'Activo').order('nombre'),
    supabase.from('profiles').select('nombre').eq('id', user?.id ?? '').maybeSingle(),
  ])

  const solicitudes = solicitudesRes.data ?? []
  const pendientes = solicitudes.filter((s) => s.estado === 'Pendiente').length
  const aprobadas = solicitudes.filter((s) => s.estado === 'Aprobada').length
  const rechazadas = solicitudes.filter((s) => s.estado === 'Rechazada').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Permisos"
        subtitle="Solicitudes y aprobación de permisos del personal. Al aprobar, los días quedan marcados como permiso en asistencia."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Solicitudes totales" value={solicitudes.length} />
        <StatCard label="Pendientes" value={pendientes} />
        <StatCard label="Aprobadas" value={aprobadas} />
        <StatCard label="Rechazadas" value={rechazadas} />
      </section>

      <PermisosPanel
        solicitudes={solicitudes}
        empleados={empleadosRes.data ?? []}
        revisorNombre={perfilRes.data?.nombre || user?.email || 'Coordinación'}
      />
    </div>
  )
}
