import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AsientoPdfButton } from '@/components/asientos/asiento-pdf-button'
import { formatDate, formatGs } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function AsientoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: asiento } = await supabase
    .from('asientos')
    .select('*, contribuyentes(razon_social, ruc), ejercicios(anio), asiento_detalles(*, cuentas(codigo, nombre))')
    .eq('id', id)
    .maybeSingle()

  if (!asiento) notFound()

  const detalles = [...(asiento.asiento_detalles ?? [])].sort((a: any, b: any) =>
    String(a.cuentas?.codigo ?? '').localeCompare(String(b.cuentas?.codigo ?? ''))
  )
  const totalDebe = detalles.reduce((s: number, d: any) => s + Number(d.debe ?? 0), 0)
  const totalHaber = detalles.reduce((s: number, d: any) => s + Number(d.haber ?? 0), 0)
  const contribuyente = (asiento as any).contribuyentes

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title={`Asiento N° ${String(asiento.numero).padStart(4, '0')}`}
        subtitle={`${contribuyente?.razon_social ?? 'Contribuyente'} · ${formatDate(asiento.fecha)}`}
        actions={
          <>
            <AsientoPdfButton
              numero={asiento.numero}
              fecha={asiento.fecha}
              contribuyente={`${contribuyente?.razon_social ?? ''} (RUC ${contribuyente?.ruc ?? '—'})`}
              descripcion={asiento.descripcion ?? ''}
              lineas={detalles.map((d: any) => ({
                codigo: d.cuentas?.codigo ?? '',
                nombre: d.cuentas?.nombre ?? '',
                debe: Number(d.debe ?? 0),
                haber: Number(d.haber ?? 0),
              }))}
            />
            <Link
              href="/asientos"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a asientos
            </Link>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Detalle del asiento</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-2 gap-4 border-b border-line px-5 py-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-ink-muted">Contribuyente</p>
              <p className="mt-0.5 font-medium">{contribuyente?.razon_social ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">RUC</p>
              <p className="num mt-0.5">{contribuyente?.ruc ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Fecha</p>
              <p className="num mt-0.5">{formatDate(asiento.fecha)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Ejercicio</p>
              <p className="num mt-0.5">{(asiento as any).ejercicios?.anio ?? '—'}</p>
            </div>
            {asiento.descripcion && (
              <div className="col-span-2 sm:col-span-4">
                <p className="text-xs text-ink-muted">Descripción</p>
                <p className="mt-0.5">{asiento.descripcion}</p>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cuenta</th>
                  <th className="text-right">Debe</th>
                  <th className="text-right">Haber</th>
                </tr>
              </thead>
              <tbody>
                {detalles.map((d: any) => (
                  <tr key={d.id}>
                    <td className="num text-ink-secondary">{d.cuentas?.codigo}</td>
                    <td>{d.cuentas?.nombre}</td>
                    <td className="num text-right">{Number(d.debe) > 0 ? formatGs(d.debe) : '—'}</td>
                    <td className="num text-right">{Number(d.haber) > 0 ? formatGs(d.haber) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line-strong bg-paper-sunken/60">
                  <td colSpan={2} className="px-4 py-3 text-sm font-medium">
                    Totales
                  </td>
                  <td className="num px-4 py-3 text-right text-sm font-semibold">{formatGs(totalDebe)}</td>
                  <td className="num px-4 py-3 text-right text-sm font-semibold">{formatGs(totalHaber)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
