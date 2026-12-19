import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { BalancesPanel } from '@/components/contabilidad/balances-panel'

export const dynamic = 'force-dynamic'

export default async function BalancesPage() {
  const supabase = await createClient()
  const [contribRes, ejerciciosRes] = await Promise.all([
    supabase.from('contribuyentes').select('id, razon_social, ruc').order('razon_social'),
    supabase
      .from('ejercicios')
      .select('id, contribuyente_id, anio, cerrado')
      .order('anio', { ascending: false }),
  ])

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Balances contables"
        subtitle="Balance General (Res. 173/04), Estado de Resultados (Res. 49/14), Sumas y Saldos, Comparativo e Histórico de 5 años."
      />
      <BalancesPanel
        contribuyentes={contribRes.data ?? []}
        ejercicios={ejerciciosRes.data ?? []}
      />
    </div>
  )
}
