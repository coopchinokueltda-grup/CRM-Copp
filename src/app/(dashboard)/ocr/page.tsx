import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { OcrWorkbench } from '@/components/ocr/ocr-workbench'
import { Badge } from '@/components/ui/badge'
import { formatDateTime } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function OcrPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [contribRes, docsRes] = await Promise.all([
    supabase.from('contribuyentes').select('id, razon_social, ruc').order('razon_social'),
    supabase
      .from('ocr_documentos')
      .select('*')
      .order('creado_en', { ascending: false })
      .limit(15),
  ])

  const docs = docsRes.data ?? []
  const guardados = docs.filter((d: any) => d.datos?.guardado).length
  const compras = docs.filter((d: any) => d.recurso_destino === 'compras').length
  const ventas = docs.filter((d: any) => d.recurso_destino === 'ventas').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="OCR de comprobantes"
        subtitle="Escaneo inteligente de facturas con Gemini AI. Revisa los datos extraídos y guárdalos en compras o ventas."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Documentos procesados" value={docs.length} detail="Últimos 15" />
        <StatCard label="Guardados en contabilidad" value={guardados} />
        <StatCard label="Comprobantes de compra" value={compras} />
        <StatCard label="Comprobantes de venta" value={ventas} />
      </section>

      {!process.env.GEMINI_API_KEY && (
        <div className="card-base border-warning/40 bg-warning-soft/60 px-4 py-3 text-sm text-ink-secondary">
          <strong className="text-ink">Falta GEMINI_API_KEY.</strong> Configura esta variable de entorno para habilitar
          el escaneo automático. Mientras tanto puedes cargar compras y ventas manualmente desde sus módulos.
        </div>
      )}

      <OcrWorkbench contribuyentes={contribRes.data ?? []} usuarioId={user?.id ?? null} />

      <div className="card-base overflow-hidden">
        <div className="border-b border-line px-4 py-3 sm:px-5">
          <h3 className="text-sm font-medium">Historial reciente de OCR</h3>
          <p className="mt-0.5 text-xs text-ink-muted">Documentos procesados y su estado de guardado.</p>
        </div>
        {docs.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-muted">Todavía no se procesó ningún documento.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Destino</th>
                  <th>Comprobante</th>
                  <th>Contraparte</th>
                  <th>RUC</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d: any) => {
                  const ext = d.datos?.extraido ?? d.datos?.extraido_final ?? {}
                  const ok = Boolean(d.datos?.guardado)
                  return (
                    <tr key={d.id}>
                      <td className="num text-xs text-ink-secondary">{formatDateTime(d.creado_en)}</td>
                      <td>{d.recurso_destino === 'ventas' ? 'Venta' : 'Compra'}</td>
                      <td className="num">{ext.factura || d.datos?.extraido_final?.factura || '—'}</td>
                      <td>{ext.proveedor || ext.cliente || d.datos?.extraido_final?.contraparte || '—'}</td>
                      <td className="num text-ink-secondary">{ext.ruc || d.datos?.extraido_final?.ruc || '—'}</td>
                      <td>
                        <Badge variant={ok ? 'success' : 'warning'}>{ok ? 'Guardado' : 'Procesado'}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
