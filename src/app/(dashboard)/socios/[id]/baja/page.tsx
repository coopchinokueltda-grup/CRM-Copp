import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { BajaSocioPanel } from '@/components/socios/baja-socio-panel'
import { calcularLiquidacionBaja } from '@/lib/socio-baja'

export const dynamic = 'force-dynamic'

export default async function BajaSocioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const data = await calcularLiquidacionBaja(supabase, id)
  if (!data) notFound()

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Liquidación por renuncia"
        subtitle="Cumplimiento Ley N° 438/94 y normativas INCOOP / DNIT. Revisá el cálculo antes de confirmar la baja."
      />
      <BajaSocioPanel data={data} />
    </div>
  )
}
