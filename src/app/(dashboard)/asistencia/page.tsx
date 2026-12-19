import Link from 'next/link'
import { QrCode } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { AsistenciaPanel } from '@/components/rrhh/asistencia-panel'
import { todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function AsistenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string }>
}) {
  const sp = await searchParams
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha ?? '') ? sp.fecha! : todayISO()
  const supabase = await createClient()

  const [empleadosRes, registrosRes] = await Promise.all([
    supabase
      .from('empleados')
      .select('id, codigo, nombre, departamento, turno_id, turnos(nombre, inicio, fin, tolerancia_minutos)')
      .eq('estado', 'Activo')
      .order('nombre', { ascending: true }),
    supabase.from('asistencia').select('*').eq('fecha', fecha),
  ])

  const empleados = empleadosRes.data ?? []
  const registros = registrosRes.data ?? []
  const presentes = registros.filter((r) => ['Presente', 'Tardanza'].includes(r.estado)).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Asistencia"
        subtitle="Control diario de entrada, salida y estado del personal."
        actions={
          <Link href="/asistencia/qr">
            <Button variant="outline" size="md">
              <QrCode className="h-4 w-4" strokeWidth={1.5} /> Terminal QR
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Empleados activos" value={empleados.length} />
        <StatCard label="Con presencia" value={presentes} detail="Presentes o con tardanza" />
        <StatCard label="Registros del día" value={registros.length} />
        <StatCard
          label="Cobertura"
          value={empleados.length ? `${Math.round((registros.length / empleados.length) * 100)}%` : '—'}
          detail="Empleados con marcación"
        />
      </section>

      <AsistenciaPanel fecha={fecha} empleados={empleados} registros={registros} />
    </div>
  )
}
