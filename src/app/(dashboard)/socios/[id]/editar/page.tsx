import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { SocioForm } from '@/components/socios/socio-form'
import type { Socio } from '@/types'

export const dynamic = 'force-dynamic'

export default async function EditarSocioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase.from('socios').select('*').eq('id', id).maybeSingle()
  if (!data) notFound()

  return (
    <div className="mx-auto max-w-4xl animate-fade-rise">
      <PageHeader
        title="Editar socio"
        subtitle={data.nombre_completo}
        actions={
          <Link
            href={`/socios/${id}`}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a la ficha
          </Link>
        }
      />
      <div className="mt-6">
        <SocioForm socio={data as Socio} />
      </div>
    </div>
  )
}
