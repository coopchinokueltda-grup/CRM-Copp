import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { LiquidacionesTable } from '@/components/liquidaciones/liquidaciones-table'
import { formatGs } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function LiquidacionesPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('liquidaciones')
    .select('*, socios(nombre_completo, nro_socio)')
    .order('creado_en', { ascending: false })

  const liquidaciones = data ?? []
  const totalRecibido = liquidaciones.reduce((s, l) => s + Number(l.importe_recibido), 0)
  const totalAmortizado = liquidaciones.reduce((s, l) => s + Number(l.importe_amortizado), 0)
  const pendientes = liquidaciones.filter((l) => !l.pagada).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Liquidaciones"
        subtitle="Liquidación de cosechas por socio con descuentos y amortización automática de deuda."
        actions={
          <Link href="/liquidaciones/nueva">
            <Button size="md">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Nueva liquidación
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Liquidaciones" value={liquidaciones.length} />
        <StatCard label="Total a pagar a socios" value={formatGs(totalRecibido)} />
        <StatCard label="Deuda amortizada" value={formatGs(totalAmortizado)} />
        <StatCard label="Pendientes de pago" value={pendientes} />
      </section>

      <LiquidacionesTable liquidaciones={liquidaciones} />
    </div>
  )
}
