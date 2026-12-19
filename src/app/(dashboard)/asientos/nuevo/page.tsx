import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { AsientoForm } from '@/components/asientos/asiento-form'

export const dynamic = 'force-dynamic'

export default async function NuevoAsientoPage({
  searchParams,
}: {
  searchParams: Promise<{ contribuyente?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const { data } = await supabase
    .from('contribuyentes')
    .select('id, razon_social, ruc')
    .order('razon_social')

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Nuevo asiento contable"
        subtitle="Registra una transacción con partida doble. El sistema valida que el debe y el haber coincidan."
        actions={
          <Link
            href="/asientos"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a asientos
          </Link>
        }
      />
      <div className="mt-6">
        <AsientoForm contribuyentes={data ?? []} preselected={sp.contribuyente} />
      </div>
    </div>
  )
}
