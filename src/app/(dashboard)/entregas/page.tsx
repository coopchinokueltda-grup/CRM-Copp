import Link from 'next/link'
import { Plus, PackageCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { EntregasList } from '@/components/entregas/entregas-list'
import { formatGs, formatNumber } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function EntregasPage() {
  const supabase = await createClient()
  const [entregasRes, financiamientosRes] = await Promise.all([
    supabase
      .from('entregas_insumos')
      .select(
        '*, socios(nombre_completo, nro_socio), contratos(numero), profiles(nombre), entrega_detalles(*, productos(nombre, codigo, unidad))'
      )
      .order('fecha', { ascending: false })
      .order('creado_en', { ascending: false }),
    supabase.from('financiamientos').select('id, entrega_id, monto_total, saldo_pendiente'),
  ])

  const financiamientos = financiamientosRes.data ?? []
  const finByEntrega = new Map<string, any>()
  financiamientos.forEach((f) => {
    if (f.entrega_id) finByEntrega.set(f.entrega_id, f)
  })

  const entregas = (entregasRes.data ?? []).map((e: any) => {
    const total = (e.entrega_detalles ?? []).reduce(
      (s: number, d: any) => s + Number(d.subtotal ?? Number(d.cantidad) * Number(d.costo_unitario ?? 0)),
      0
    )
    const fin = finByEntrega.get(e.id)
    return { ...e, total, financiamiento: fin ?? null }
  })

  const totalValor = entregas.reduce((s, e) => s + e.total, 0)
  const aCredito = entregas.filter((e) => e.tipo_financiamiento === 'credito' || e.tipo_financiamiento === 'mixto')
  const deudaGenerada = aCredito.reduce((s, e) => s + Number(e.financiamiento?.saldo_pendiente ?? 0), 0)
  const sociosBeneficiados = new Set(entregas.map((e) => e.socio_id)).size
  const itemsEntregados = entregas.reduce((s, e) => s + (e.entrega_detalles ?? []).length, 0)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Entregas de insumos"
        subtitle="Entrega de semillas, fertilizantes y otros insumos a los socios. Descuenta stock y, si es a crédito, genera el financiamiento y su pagaré."
        actions={
          <Link href="/entregas/nueva">
            <Button size="md">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Nueva entrega
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Entregas registradas" value={entregas.length} detail={`${sociosBeneficiados} socios`} />
        <StatCard label="Valor entregado" value={formatGs(totalValor)} detail={`${itemsEntregados} ítems`} />
        <StatCard label="Entregas a crédito" value={aCredito.length} detail="Generan financiamiento" />
        <StatCard label="Saldo financiado vigente" value={formatGs(deudaGenerada)} />
      </section>

      {entregas.length === 0 ? (
        <div className="card-base px-6 py-14 text-center">
          <PackageCheck className="mx-auto h-6 w-6 text-ink-muted" strokeWidth={1.5} />
          <p className="mt-3 text-sm font-medium">Aún no hay entregas de insumos</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
            Registra la primera entrega para descontar stock del depósito y vincularla al socio.
          </p>
          <div className="mt-5">
            <Link href="/entregas/nueva">
              <Button size="md">
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Nueva entrega
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <EntregasList entregas={entregas} />
      )}
    </div>
  )
}
