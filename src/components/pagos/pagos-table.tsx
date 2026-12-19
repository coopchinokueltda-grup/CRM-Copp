'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, FileText, FileCode2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { generateReciboPDF } from '@/lib/utils/pdf'
import { generateSifenXML, descripcionPago } from '@/lib/sifen'
import { formatDate, formatGs, formatLabel } from '@/lib/utils'
import type { Config } from '@/types'

const TIPO_VARIANT: Record<string, 'default' | 'success' | 'warning' | 'neutral'> = {
  capital_integrado: 'success',
  cuota_social: 'default',
  solidaridad: 'warning',
  aporte: 'neutral',
}

function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function PagosTable({
  pagos,
  config,
  filterSocioName,
}: {
  pagos: any[]
  config: Config | null
  filterSocioName?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [tipo, setTipo] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return pagos.filter((p) => {
      if (tipo && p.tipo_pago !== tipo) return false
      if (!q) return true
      return [p.socios?.nombre_completo, p.periodo, p.nro_comprobante, String(p.monto)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [pagos, query, tipo])

  const total = filtered.reduce((s, p) => s + Number(p.monto), 0)

  function recibo(p: any) {
    generateReciboPDF({
      nroComprobante: p.nro_comprobante ?? `PAGO-${String(p.id).slice(0, 8).toUpperCase()}`,
      fecha: formatDate(p.fecha_pago),
      socio: p.socios?.nombre_completo ?? 'Socio',
      socioNro: p.socios?.nro_socio ?? 0,
      items: [{ descripcion: `${descripcionPago(p.tipo_pago)} · período ${p.periodo}`, monto: Number(p.monto) }],
      total: Number(p.monto),
    })
  }

  async function xmlSifen(p: any) {
    const existing = p.sifen_comprobantes?.[0]
    if (existing?.xml_data) {
      downloadFile(existing.xml_data, `sifen_${existing.nro_comprobante}.xml`, 'application/xml')
      return
    }
    setBusyId(p.id)
    const supabase = createClient()
    const { count } = await supabase.from('sifen_comprobantes').select('*', { count: 'exact', head: true })
    const est = config?.establecimiento || '001'
    const pun = config?.punto_expedicion || '001'
    const secuencia = Number(config?.nro_factura_inicio ?? 1) + Number(count ?? 0)
    const nroComprobante = `${est}-${pun}-${String(secuencia).padStart(7, '0')}`
    const xml = generateSifenXML({
      config: {
        nombre_cooperativa: config?.nombre_cooperativa ?? 'Cooperativa',
        ruc: config?.ruc ?? null,
        timbrado: config?.timbrado ?? null,
        establecimiento: est,
        punto_expedicion: pun,
        direccion: config?.direccion ?? null,
      },
      socio: p.socios ?? {},
      pagos: [{ tipo_pago: p.tipo_pago, monto: Number(p.monto) }],
      nroComprobante,
      fechaEmision: p.fecha_pago,
    })
    const { error } = await supabase.from('sifen_comprobantes').insert({
      pago_id: p.id,
      nro_comprobante: nroComprobante,
      fecha_emision: p.fecha_pago,
      xml_data: xml,
      estado: 'generado',
    })
    setBusyId(null)
    if (error) {
      toast.error(`No se pudo generar el XML: ${error.message}`)
      return
    }
    downloadFile(xml, `sifen_${nroComprobante}.xml`, 'application/xml')
    toast.success('Comprobante SIFEN generado')
    registrarActividad('Generó XML SIFEN', 'sifen_comprobantes', nroComprobante)
    router.refresh()
  }

  async function eliminar(id: string) {
    setBusyId(id)
    const supabase = createClient()
    const { error } = await supabase.from('pagos').delete().eq('id', id)
    setBusyId(null)
    setDeletingId(null)
    if (error) {
      toast.error(`No se pudo eliminar: ${error.message}`)
      return
    }
    toast.success('Pago eliminado')
    registrarActividad('Eliminó pago', 'pagos', id)
    router.refresh()
  }

  return (
    <div className="card-base overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar socio, período, comprobante…"
            className="field-input h-9 pl-8"
          />
        </div>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="field-select h-9 w-auto text-[13px] sm:ml-auto"
          aria-label="Filtrar por tipo de pago"
        >
          <option value="">Todos los tipos</option>
          <option value="cuota_social">Cuota social</option>
          <option value="capital_integrado">Capital integrado</option>
          <option value="aporte">Aporte</option>
          <option value="solidaridad">Solidaridad</option>
        </select>
      </div>

      {filterSocioName && (
        <div className="flex items-center justify-between gap-2 border-b border-line bg-accent-soft/50 px-4 py-2 text-xs text-ink-secondary">
          <span>
            Mostrando pagos de <strong className="text-ink">{filterSocioName}</strong>
          </span>
          <Link href="/pagos" className="font-medium text-accent hover:underline">
            Ver todos los pagos
          </Link>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin pagos para mostrar</p>
          <p className="mt-1 text-sm text-ink-muted">
            {pagos.length === 0
              ? 'Registra el primer pago de cuota, aporte o capital.'
              : 'Ajusta la búsqueda o el filtro.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Socio</th>
                <th>Tipo</th>
                <th>Período</th>
                <th className="text-right">Monto</th>
                <th>Comprobante</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="num text-ink-secondary">{formatDate(p.fecha_pago)}</td>
                  <td>
                    <Link href={`/socios/${p.socio_id}`} className="font-medium text-ink hover:text-accent">
                      {p.socios?.nombre_completo ?? 'Socio'}
                    </Link>
                  </td>
                  <td>
                    <Badge variant={TIPO_VARIANT[p.tipo_pago] ?? 'neutral'}>{formatLabel(p.tipo_pago)}</Badge>
                  </td>
                  <td className="num">{p.periodo}</td>
                  <td className="num text-right font-medium">{formatGs(p.monto)}</td>
                  <td className="num text-xs text-ink-secondary">
                    {p.nro_comprobante ?? p.sifen_comprobantes?.[0]?.nro_comprobante ?? '—'}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => recibo(p)}
                        title="Recibo PDF"
                        aria-label="Descargar recibo PDF"
                      >
                        <FileText className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busyId === p.id}
                        onClick={() => xmlSifen(p)}
                        title="Comprobante SIFEN (XML)"
                        aria-label="Descargar comprobante SIFEN"
                      >
                        <FileCode2 className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                      {deletingId === p.id ? (
                        <div className="flex items-center gap-1">
                          <Button variant="danger" size="sm" onClick={() => eliminar(p.id)} disabled={busyId === p.id}>
                            Sí
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeletingId(null)}>
                            No
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingId(p.id)}
                          title="Eliminar pago"
                          aria-label="Eliminar pago"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        <span>
          {filtered.length} {filtered.length === 1 ? 'pago' : 'pagos'}
        </span>
        <span className="num">Total {formatGs(total)}</span>
      </div>
    </div>
  )
}
