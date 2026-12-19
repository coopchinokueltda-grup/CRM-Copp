import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { ImportarPagos } from '@/components/pagos/importar-pagos'

export const dynamic = 'force-dynamic'

export default function ImportarPagosPage() {
  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Importar pagos"
        subtitle="Carga masiva de cuotas sociales, capital integrado, aportes y solidaridad desde Excel o CSV."
        actions={
          <Link
            href="/pagos"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a pagos
          </Link>
        }
      />
      <ImportarPagos />
    </div>
  )
}
