import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { FinanciamientoForm } from '@/components/financiamiento/financiamiento-form'

export const dynamic = 'force-dynamic'

export default async function NuevoFinanciamientoPage({
  searchParams,
}: {
  searchParams: Promise<{ socio?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const year = new Date().getFullYear()

  const [sociosRes, countRes] = await Promise.all([
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo')
      .eq('activo', true)
      .order('nombre_completo'),
    supabase.from('pagares').select('*', { count: 'exact', head: true }),
  ])

  const sugeridoPagare = `PAG-${year}-${String((countRes.count ?? 0) + 1).padStart(4, '0')}`

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Nuevo financiamiento"
        subtitle="Registra una deuda del socio por insumos o crédito y su pagaré."
      />
      <div className="mt-6">
        <FinanciamientoForm
          socios={sociosRes.data ?? []}
          preselectedSocio={sp.socio}
          sugeridoPagare={sugeridoPagare}
        />
      </div>
    </div>
  )
}
