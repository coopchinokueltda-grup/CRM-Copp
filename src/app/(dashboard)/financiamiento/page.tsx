import Link from 'next/link'
import { Plus, Scale } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { FinanciamientoTable } from '@/components/financiamiento/financiamiento-table'
import { formatGs, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function FinanciamientoPage() {
  const supabase = await createClient()

  const [finRes, pagaresRes] = await Promise.all([
    supabase
      .from('financiamientos')
      .select('*, socios(nombre_completo, nro_socio)')
      .order('creado_en', { ascending: false }),
    supabase.from('pagares').select('id, numero, monto, saldo, estado, financiamiento_id'),
  ])

  const financiamientos = finRes.data ?? []
  const pagares = pagaresRes.data ?? []
  const hoy = todayISO()

  const abiertos = financiamientos.filter((f) => ['pendiente', 'vencida'].includes(f.estado))
  const deudaTotal = abiertos.reduce((s, f) => s + Number(f.saldo_pendiente), 0)
  const vencidas = abiertos.filter(
    (f) => f.estado === 'vencida' || (f.fecha_vencimiento && f.fecha_vencimiento < hoy)
  )
  const deudaVencida = vencidas.reduce((s, f) => s + Number(f.saldo_pendiente), 0)
  const recuperado = financiamientos.reduce(
    (s, f) => s + (Number(f.monto_total) - Number(f.saldo_pendiente)),
    0
  )
  const pagaresAbiertos = pagares.filter((p) => p.estado !== 'pagada').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Financiamiento"
        subtitle="Deudas de los socios por insumos y créditos. Registra abonos o amortiza desde liquidaciones de cosecha."
        actions={
          <>
            <Link href="/liquidaciones/nueva">
              <Button variant="outline" size="md">
                <Scale className="h-4 w-4" strokeWidth={1.5} /> Nueva liquidación
              </Button>
            </Link>
            <Link href="/financiamiento/nuevo">
              <Button size="md">
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Nuevo financiamiento
              </Button>
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Deuda pendiente"
          value={formatGs(deudaTotal)}
          detail={`${abiertos.length} financiamientos abiertos`}
        />
        <StatCard
          label="Deuda vencida"
          value={formatGs(deudaVencida)}
          detail={`${vencidas.length} vencidos`}
        />
        <StatCard label="Capital recuperado" value={formatGs(recuperado)} />
        <StatCard
          label="Pagarés vigentes"
          value={pagaresAbiertos}
          detail={`${pagares.length} pagarés emitidos`}
        />
      </section>

      <FinanciamientoTable financiamientos={financiamientos} />
    </div>
  )
}
