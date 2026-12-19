import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { formatDate, formatGs, todayISO } from '@/lib/utils'
import { SincronizarAsientos } from '@/components/contabilidad/sincronizar-asientos'

export const dynamic = 'force-dynamic'

export default async function AsientosPage({
  searchParams,
}: {
  searchParams: Promise<{ contribuyente?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  let query = supabase
    .from('asientos')
    .select('*, contribuyentes(razon_social, ruc), asiento_detalles(debe, haber)')
    .order('fecha', { ascending: false })
    .order('numero', { ascending: false })
    .limit(300)
  if (sp.contribuyente) query = query.eq('contribuyente_id', sp.contribuyente)

  const [asientosRes, contribRes] = await Promise.all([
    query,
    supabase.from('contribuyentes').select('id, razon_social').order('razon_social'),
  ])

  const asientos = asientosRes.data ?? []
  const contribuyentes = contribRes.data ?? []
  const year = new Date().getFullYear()
  const delAnio = asientos.filter((a) => a.fecha >= `${year}-01-01`).length
  const totalDebe = asientos.reduce(
    (s, a: any) => s + (a.asiento_detalles ?? []).reduce((x: number, d: any) => x + Number(d.debe ?? 0), 0),
    0
  )

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Asientos contables"
        subtitle="Libro diario por contribuyente con partida doble. Cada asiento debe cuadrar entre debe y haber."
        actions={
          <Link href={sp.contribuyente ? `/asientos/nuevo?contribuyente=${sp.contribuyente}` : '/asientos/nuevo'}>
            <Button size="md">
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Nuevo asiento
            </Button>
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Asientos registrados" value={asientos.length} />
        <StatCard label={`Del ejercicio ${year}`} value={delAnio} />
        <StatCard label="Monto total debitado" value={formatGs(totalDebe)} />
        <StatCard label="Hoy" value={asientos.filter((a) => a.fecha === todayISO()).length} detail="Asientos del día" />
      </section>

      <SincronizarAsientos contribuyentes={contribuyentes} initialContribuyente={sp.contribuyente} />

      <div className="card-base overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-medium">Libro diario</h3>
          <form method="GET" className="flex items-center gap-2">
            <select
              name="contribuyente"
              defaultValue={sp.contribuyente ?? ''}
              className="field-select h-9 w-auto text-[13px]"
              aria-label="Filtrar por contribuyente"
            >
              <option value="">Todos los contribuyentes</option>
              {contribuyentes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razon_social}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline" size="sm">
              Filtrar
            </Button>
          </form>
        </div>

        {asientos.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-muted">
            Todavía no hay asientos registrados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Fecha</th>
                  <th>Contribuyente</th>
                  <th>Descripción</th>
                  <th className="text-right">Debe</th>
                  <th className="text-right">Haber</th>
                  <th className="w-16 text-right">Ver</th>
                </tr>
              </thead>
              <tbody>
                {asientos.map((a: any) => {
                  const debe = (a.asiento_detalles ?? []).reduce(
                    (x: number, d: any) => x + Number(d.debe ?? 0),
                    0
                  )
                  const haber = (a.asiento_detalles ?? []).reduce(
                    (x: number, d: any) => x + Number(d.haber ?? 0),
                    0
                  )
                  return (
                    <tr key={a.id}>
                      <td>
                        <Link href={`/asientos/${a.id}`} className="num font-medium text-ink hover:text-accent">
                          {String(a.numero).padStart(4, '0')}
                        </Link>
                      </td>
                      <td className="num text-ink-secondary">{formatDate(a.fecha)}</td>
                      <td>{a.contribuyentes?.razon_social ?? '—'}</td>
                      <td className="max-w-xs truncate">{a.descripcion ?? '—'}</td>
                      <td className="num text-right">{formatGs(debe)}</td>
                      <td className="num text-right">{formatGs(haber)}</td>
                      <td className="text-right">
                        <Link
                          href={`/asientos/${a.id}`}
                          className="text-[13px] font-medium text-accent hover:underline"
                        >
                          Abrir
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          {asientos.length} {asientos.length === 1 ? 'asiento' : 'asientos'}
        </div>
      </div>
    </div>
  )
}
