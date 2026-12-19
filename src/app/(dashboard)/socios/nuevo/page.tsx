import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/shared/page-header'
import { SocioForm } from '@/components/socios/socio-form'

export default function NuevoSocioPage() {
  return (
    <div className="mx-auto max-w-4xl animate-fade-rise">
      <PageHeader
        title="Nuevo socio"
        subtitle="Completa los datos del socio. El número de socio se asigna automáticamente."
        actions={
          <Link
            href="/socios"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a socios
          </Link>
        }
      />
      <div className="mt-6">
        <SocioForm />
      </div>
    </div>
  )
}
