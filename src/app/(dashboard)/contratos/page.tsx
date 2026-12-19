import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { ContratosTable } from '@/components/contratos/contratos-table'

export const dynamic = 'force-dynamic'

export default async function ContratosPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('contratos')
    .select('id, numero, fecha, campania, estado, fecha_vencimiento, socios(nombre_completo, ci), proyectos(nombre)')
    .order('fecha', { ascending: false })
    .order('numero', { ascending: false })

  const contratos = data ?? []
  const activos = contratos.filter((c) => ['firmado', 'activo'].includes(c.estado)).length
  const borradores = contratos.filter((c) => c.estado === 'borrador').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Contratos"
        subtitle="Contratos de producción y comercialización entre la cooperativa y sus socios."
        actions={
          <Link href="/contratos/nuevo">
            <Button size="md">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Nuevo contrato
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Contratos totales" value={contratos.length} />
        <StatCard label="Vigentes" value={activos} detail="Firmados o activos" />
        <StatCard label="En borrador" value={borradores} />
      </section>

      <ContratosTable contratos={contratos} />
    </div>
  )
}
