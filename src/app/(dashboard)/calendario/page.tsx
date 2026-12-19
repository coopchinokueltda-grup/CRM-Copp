import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { CalendarioPanel, type CalendarioEvento } from '@/components/contabilidad/calendario-panel'

export const dynamic = 'force-dynamic'

export default async function CalendarioPage() {
  const supabase = await createClient()
  const [eventosRes, contribRes] = await Promise.all([
    supabase
      .from('calendario_eventos')
      .select('*, contribuyentes(razon_social)')
      .order('fecha', { ascending: true }),
    supabase.from('contribuyentes').select('id, razon_social').order('razon_social'),
  ])

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Calendario fiscal"
        subtitle="Vencimientos, presentaciones y recordatorios por contribuyente. Doble clic en un día para agendar un evento."
      />
      <CalendarioPanel
        eventos={(eventosRes.data ?? []) as CalendarioEvento[]}
        contribuyentes={contribRes.data ?? []}
      />
    </div>
  )
}
