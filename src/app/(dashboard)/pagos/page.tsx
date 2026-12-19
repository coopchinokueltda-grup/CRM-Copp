import Link from 'next/link'
import { Plus, Upload } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { PagosTable } from '@/components/pagos/pagos-table'
import { formatGs, monthRange } from '@/lib/utils'
import type { Config } from '@/types'

export const dynamic = 'force-dynamic'

export default async function PagosPage({
  searchParams,
}: {
  searchParams: Promise<{ socio?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  let query = supabase
    .from('pagos')
    .select(
      'id, socio_id, tipo_pago, monto, fecha_pago, periodo, nro_comprobante, creado_en, socios(id, nombre_completo, nro_socio, ci, direccion), sifen_comprobantes(id, nro_comprobante, xml_data)'
    )
    .order('fecha_pago', { ascending: false })
    .order('creado_en', { ascending: false })

  if (sp.socio) query = query.eq('socio_id', sp.socio)

  const [pagosRes, configRes, allPagosRes] = await Promise.all([
    query,
    supabase.from('config').select('*').eq('id', 1).maybeSingle(),
    supabase.from('pagos').select('monto, fecha_pago, socio_id, tipo_pago'),
  ])

  const pagos = pagosRes.data ?? []
  const config = (configRes.data ?? null) as Config | null
  const allPagos = allPagosRes.data ?? []
  const now = new Date()
  const { start, end } = monthRange(now.getFullYear(), now.getMonth() + 1)

  const totalMes = allPagos
    .filter((p) => p.fecha_pago >= start && p.fecha_pago <= end)
    .reduce((s, p) => s + Number(p.monto), 0)
  const totalGeneral = allPagos.reduce((s, p) => s + Number(p.monto), 0)
  const sociosPagaron = new Set(allPagos.filter((p) => p.fecha_pago >= start && p.fecha_pago <= end).map((p) => p.socio_id)).size
  const capital = allPagos
    .filter((p) => p.tipo_pago === 'capital_integrado')
    .reduce((s, p) => s + Number(p.monto), 0)

  const filterSocioName = sp.socio
    ? (pagos[0] as any)?.socios?.nombre_completo ??
      (
        await supabase.from('socios').select('nombre_completo').eq('id', sp.socio).maybeSingle()
      ).data?.nombre_completo
    : undefined

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Pagos"
        subtitle="Cuotas sociales, capital integrado, aportes y fondo de solidaridad, con comprobante y XML SIFEN."
        actions={
          <>
            <Link href="/pagos/importar">
              <Button variant="outline" size="md">
                <Upload className="h-4 w-4" strokeWidth={1.5} /> Importar pagos
              </Button>
            </Link>
            <Link href={sp.socio ? `/pagos/nuevo?socio=${sp.socio}` : '/pagos/nuevo'}>
              <Button size="md">
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Registrar pago
              </Button>
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Recaudado del mes" value={formatGs(totalMes)} detail={`${sociosPagaron} socios pagaron`} />
        <StatCard label="Total histórico" value={formatGs(totalGeneral)} detail={`${allPagos.length} pagos`} />
        <StatCard label="Capital integrado" value={formatGs(capital)} detail="Acumulado histórico" />
        <StatCard label="Tipos de pago" value="4" detail="Cuota, capital, aporte y solidaridad" />
      </section>

      <PagosTable pagos={pagos} config={config} filterSocioName={filterSocioName} />
    </div>
  )
}
