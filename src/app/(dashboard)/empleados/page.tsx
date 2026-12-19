import Link from 'next/link'
import { CalendarCheck, ClipboardList } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { Button } from '@/components/ui/button'
import { todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function EmpleadosPage() {
  const supabase = await createClient()
  const hoy = todayISO()

  const [empleadosRes, turnosRes, sociosRes, asistenciaRes, permisosRes] = await Promise.all([
    supabase
      .from('empleados')
      .select('*, turnos(nombre, inicio, fin)')
      .order('nombre', { ascending: true }),
    supabase.from('turnos').select('id, nombre').eq('activo', true).order('nombre'),
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo')
      .eq('activo', true)
      .order('nombre_completo'),
    supabase.from('asistencia').select('empleado_id, estado').eq('fecha', hoy),
    supabase.from('solicitudes_permiso').select('*', { count: 'exact', head: true }).eq('estado', 'Pendiente'),
  ])

  const empleados = empleadosRes.data ?? []
  const activos = empleados.filter((e) => e.estado === 'Activo').length
  const asistenciaHoy = asistenciaRes.data ?? []
  const presentes = asistenciaHoy.filter((a) => ['Presente', 'Tardanza'].includes(a.estado)).length
  const tardanzas = asistenciaHoy.filter((a) => a.estado === 'Tardanza').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Empleados"
        subtitle="Personal de la cooperativa, sus turnos y estado laboral."
        actions={
          <>
            <Link href="/asistencia">
              <Button variant="outline" size="md">
                <CalendarCheck className="h-4 w-4" strokeWidth={1.5} /> Asistencia de hoy
              </Button>
            </Link>
            <Link href="/permisos">
              <Button variant="outline" size="md">
                <ClipboardList className="h-4 w-4" strokeWidth={1.5} /> Permisos
              </Button>
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Empleados activos" value={activos} detail={`${empleados.length} en el legajo`} />
        <StatCard label="Presentes hoy" value={presentes} detail={`${activos - presentes} sin marcación`} />
        <StatCard label="Tardanzas hoy" value={tardanzas} />
        <StatCard
          label="Permisos pendientes"
          value={permisosRes.count ?? 0}
          detail="Requieren aprobación"
        />
      </section>

      <CrudManager
        table="empleados"
        title="Legajo de empleados"
        singular="Empleado"
        rows={empleados}
        searchKeys={['nombre', 'codigo', 'ci', 'departamento', 'rol']}
        defaults={{
          estado: 'Activo',
          departamento: 'Operaciones',
          rol: 'Colaborador',
          fecha_ingreso: hoy,
        }}
        fields={[
          { name: 'codigo', label: 'Código de empleado', required: true, placeholder: 'EMP-001' },
          { name: 'nombre', label: 'Nombre completo', required: true },
          { name: 'ci', label: 'Cédula de identidad' },
          { name: 'email', label: 'Correo electrónico', type: 'email' },
          { name: 'telefono', label: 'Teléfono', type: 'tel' },
          { name: 'departamento', label: 'Departamento', required: true, defaultValue: 'Operaciones' },
          { name: 'rol', label: 'Rol / cargo', required: true, defaultValue: 'Colaborador' },
          {
            name: 'turno_id',
            label: 'Turno asignado',
            type: 'select',
            options: (turnosRes.data ?? []).map((t) => ({ value: t.id, label: t.nombre })),
          },
          {
            name: 'socio_id',
            label: 'Socio vinculado',
            type: 'select',
            options: (sociosRes.data ?? []).map((s) => ({
              value: s.id,
              label: `N° ${String(s.nro_socio).padStart(4, '0')} · ${s.nombre_completo}`,
            })),
            hint: 'Opcional, si el empleado también es socio.',
          },
          { name: 'fecha_ingreso', label: 'Fecha de ingreso', type: 'date', required: true },
          {
            name: 'estado',
            label: 'Estado',
            type: 'select',
            required: true,
            allowEmpty: false,
            options: [
              { value: 'Activo', label: 'Activo' },
              { value: 'Inactivo', label: 'Inactivo' },
            ],
            defaultValue: 'Activo',
          },
          { name: 'avatar_url', label: 'URL de fotografía', placeholder: 'https://…' },
        ]}
        columns={[
          { key: 'codigo', label: 'Código', format: 'mono' },
          { key: 'nombre', label: 'Nombre' },
          { key: 'departamento', label: 'Departamento' },
          { key: 'rol', label: 'Cargo' },
          { key: 'turnos.nombre', label: 'Turno', emptyText: 'Sin turno' },
          { key: 'estado', label: 'Estado', format: 'badge', badgeMap: { Activo: 'success', Inactivo: 'neutral' } },
        ]}
      />
    </div>
  )
}
