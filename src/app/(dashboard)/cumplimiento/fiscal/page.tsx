import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { FiscalPanel } from '@/components/fiscal/fiscal-panel'

export const dynamic = 'force-dynamic'

export default async function FiscalPage() {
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
        title="Libros impositivos"
        subtitle="Generación de archivos para SET / DNIT (Hechauka y Marangatu RG 90) e importación de Tesakã y CDC."
      />
      <FiscalPanel
        contribuyentes={contribRes.data ?? []}
        ejercicios={ejerciciosRes.data ?? []}
      />
    </div>
  )
}
