import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { LiquidacionForm } from '@/components/liquidaciones/liquidacion-form'

export const dynamic = 'force-dynamic'

export default async function NuevaLiquidacionPage() {
  const supabase = await createClient()
  const [sociosRes, cosechasRes, liquidadasRes] = await Promise.all([
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo')
      .order('nombre_completo'),
    supabase
      .from('cosechas')
      .select('id, socio_id, fecha, kg_entregados, precio_kg, total_bruto, calidad')
      .order('fecha', { ascending: false }),
    supabase.from('liquidaciones').select('cosecha_id').not('cosecha_id', 'is', null),
  ])

  const liquidadas = new Set((liquidadasRes.data ?? []).map((l) => l.cosecha_id))
  const cosechas = (cosechasRes.data ?? []).map((c) => ({
    ...c,
    liquidada: liquidadas.has(c.id),
  }))

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Nueva liquidación"
        subtitle="El cálculo y la amortización se ejecutan en la base de datos para mantener la consistencia de los saldos."
        actions={
          <Link
            href="/liquidaciones"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a liquidaciones
          </Link>
        }
      />
      <div className="mt-6">
        <LiquidacionForm socios={sociosRes.data ?? []} cosechas={cosechas} />
      </div>
    </div>
  )
}
