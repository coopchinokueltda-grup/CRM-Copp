import Link from 'next/link'
import { Plus, Download } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { SociosTable } from '@/components/socios/socios-table'
import { ImportSociosButton } from '@/components/socios/import-socios'
import type { Socio } from '@/types'

export const dynamic = 'force-dynamic'

export default async function SociosPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('socios').select('*').order('nro_socio', { ascending: true })
  const socios = (data ?? []) as Socio[]

  const activos = socios.filter((s) => s.estado_socio === 'activo').length
  const comunidades = new Set(socios.map((s) => s.comunidad).filter(Boolean)).size
  const conGps = socios.filter((s) => s.latitud != null && s.longitud != null).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Socios"
        subtitle="Padrón de socios y socias de la cooperativa."
        actions={
          <>
            <a href="/api/socios/exportar" download>
              <Button variant="outline" size="md">
                <Download className="h-4 w-4" strokeWidth={1.5} /> Exportar CSV
              </Button>
            </a>
            <ImportSociosButton />
            <Link href="/socios/nuevo">
              <Button size="md">
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Nuevo socio
              </Button>
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total de socios" value={socios.length} />
        <StatCard label="Socios activos" value={activos} detail={`${socios.length - activos} fuera de actividad`} />
        <StatCard label="Comunidades" value={comunidades} detail="Comunidades con socios registrados" />
        <StatCard label="Con ubicación GPS" value={conGps} detail="Disponibles en el mapa" />
      </section>

      <SociosTable socios={socios} />
    </div>
  )
}
