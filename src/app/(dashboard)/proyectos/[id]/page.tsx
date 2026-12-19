import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { AsignacionesProyecto } from '@/components/proyectos/asignaciones-proyecto'
import { formatNumber } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ProyectoDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: proyecto } = await supabase.from('proyectos').select('*').eq('id', id).maybeSingle()
  if (!proyecto) notFound()

  const [asignacionesRes, sociosRes, tecnicosRes] = await Promise.all([
    supabase
      .from('socios_proyectos')
      .select('*, socios(nombre_completo, ci, nro_socio), profiles(nombre)')
      .eq('proyecto_id', id),
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo, ci')
      .eq('activo', true)
      .order('nombre_completo', { ascending: true }),
    supabase.from('profiles').select('id, nombre').order('nombre', { ascending: true }),
  ])

  const asignaciones = asignacionesRes.data ?? []
  const hectarias = asignaciones.reduce((s, a: any) => s + Number(a.hectareas ?? 0), 0)
  const plantas = asignaciones.reduce((s, a: any) => s + Number(a.plantas_entregadas ?? 0), 0)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title={proyecto.nombre}
        subtitle={proyecto.descripcion || 'Proyecto agrícola'}
        actions={
          <Link
            href="/proyectos"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a proyectos
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Socios asignados" value={asignaciones.length} />
        <StatCard label="Superficie total" value={`${formatNumber(hectarias)} ha`} />
        <StatCard label="Plantas entregadas" value={formatNumber(plantas)} />
      </section>

      <AsignacionesProyecto
        proyectoId={id}
        asignaciones={asignaciones}
        socios={sociosRes.data ?? []}
        tecnicos={tecnicosRes.data ?? []}
      />
    </div>
  )
}
