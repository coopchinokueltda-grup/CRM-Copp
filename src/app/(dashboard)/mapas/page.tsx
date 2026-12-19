import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { MapaSocios } from '@/components/socios/mapa-socios'

export const dynamic = 'force-dynamic'

export default async function MapasPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('socios')
    .select('id, nro_socio, nombre_completo, comunidad, estado_socio, latitud, longitud, activo')
    .order('nro_socio', { ascending: true })

  const socios = data ?? []
  const conGps = socios.filter((s) => s.latitud != null && s.longitud != null)
  const comunidades = new Set(conGps.map((s) => s.comunidad).filter(Boolean)).size
  const sinGps = socios.length - conGps.length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Mapas"
        subtitle="Ubicación geográfica de los socios para planificación territorial y visitas técnicas."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Socios con GPS" value={conGps.length} />
        <StatCard label="Comunidades ubicadas" value={comunidades} />
        <StatCard label="Socios sin coordenadas" value={sinGps} detail="Completar en la ficha del socio" />
      </section>

      <MapaSocios socios={socios} />
    </div>
  )
}
