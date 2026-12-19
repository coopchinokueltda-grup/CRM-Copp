'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { formatGs } from '@/lib/utils'

interface ContribuyenteOpt {
  id: string
  razon_social: string
  ruc: string
}

interface EjercicioOpt {
  id: string
  contribuyente_id: string
  anio: number
  cerrado?: boolean
}

const REPORTES: { id: string; label: string; descripcion: string }[] = [
  { id: 'res-173-04', label: 'Balance General (Res. 173/04)', descripcion: 'Activo, pasivo y patrimonio con saldos naturales.' },
  { id: 'res-49-14', label: 'Estado de Resultados (Res. 49/14)', descripcion: 'Ingresos, egresos y resultado del ejercicio.' },
  { id: 'sumas-saldos', label: 'Balance de Sumas y Saldos', descripcion: 'Movimientos debe/haber y saldo por cuenta.' },
  { id: 'comparativo', label: 'Balance Comparativo', descripcion: 'Compara el ejercicio actual contra el anterior.' },
  { id: 'historial-5', label: 'Balance Histórico 5 Años', descripcion: 'Resumen de los últimos cinco ejercicios.' },
]

interface ReportData {
  reporte: string
  title: string
  head: string[]
  rows: (string | number)[][]
  contribuyente_id: string
  ejercicio_id: string | null
}

function safeFileName(title: string): string {
  return title.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_') || 'balance'
}

export function BalancesPanel({
  contribuyentes,
  ejercicios,
}: {
  contribuyentes: ContribuyenteOpt[]
  ejercicios: EjercicioOpt[]
}) {
  const [contribuyenteId, setContribuyenteId] = useState(contribuyentes[0]?.id ?? '')
  const [reporte, setReporte] = useState('res-173-04')
  const [data, setData] = useState<ReportData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const ejerciciosContrib = useMemo(
    () =>
      ejercicios
        .filter((e) => e.contribuyente_id === contribuyenteId)
        .sort((a, b) => Number(b.anio) - Number(a.anio)),
    [ejercicios, contribuyenteId]
  )
  const [ejercicioId, setEjercicioId] = useState(ejerciciosContrib[0]?.id ?? '')

  useEffect(() => {
    setEjercicioId(
      ejercicios
        .filter((e) => e.contribuyente_id === contribuyenteId)
        .sort((a, b) => Number(b.anio) - Number(a.anio))[0]?.id ?? ''
    )
  }, [contribuyenteId, ejercicios])

  const cargar = useCallback(async () => {
    if (!contribuyenteId) {
      setData(null)
      setError('Selecciona un contribuyente.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams({ contribuyente_id: contribuyenteId })
      if (ejercicioId) qs.set('ejercicio_id', ejercicioId)
      const res = await fetch(`/api/contabilidad/balances/${reporte}?${qs.toString()}`)
      const json = await res.json()
      if (!res.ok || json.error) {
        setData(null)
        setError(json.error || 'No se pudo generar el balance')
      } else {
        setData(json as ReportData)
      }
    } catch (e: any) {
      setData(null)
      setError(e?.message ?? 'Error de conexión')
    } finally {
      setLoading(false)
    }
  }, [contribuyenteId, ejercicioId, reporte])

  useEffect(() => {
    if (contribuyenteId) cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contribuyenteId, ejercicioId, reporte])

  const contribuyente = contribuyentes.find((c) => c.id === contribuyenteId)
  const ejercicio = ejercicios.find((e) => e.id === ejercicioId)

  async function exportarPDF() {
    if (!data) return
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ])
    const doc = new jsPDF()
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(data.title, 14, 16)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(110)
    doc.text(contribuyente ? `${contribuyente.razon_social} · RUC ${contribuyente.ruc}` : '', 14, 22)
    const detalle = ejercicio ? `Ejercicio ${ejercicio.anio}` : 'Todos los ejercicios'
    doc.text(`${detalle} · Generado: ${new Date().toLocaleString('es-PY')}`, 14, 27)

    autoTable(doc, {
      startY: 34,
      head: [data.head],
      body: data.rows.map((row) => row.map((cell) => (typeof cell === 'number' ? formatGs(cell) : String(cell ?? '')))),
      theme: 'grid',
      headStyles: { fillColor: [31, 92, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2.2, textColor: 30 },
      alternateRowStyles: { fillColor: [249, 248, 245] },
      columnStyles: { [data.head.length - 1]: { halign: 'right' } },
    })
    doc.save(`${safeFileName(data.title)}.pdf`)
  }

  async function exportarExcel() {
    if (!data) return
    const XLSX = await import('xlsx')
    const sheet = XLSX.utils.aoa_to_sheet([
      [data.title],
      [contribuyente ? `${contribuyente.razon_social} · RUC ${contribuyente.ruc}` : ''],
      [ejercicio ? `Ejercicio ${ejercicio.anio}` : 'Todos los ejercicios'],
      [],
      data.head,
      ...data.rows,
    ])
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, sheet, data.title.replace(/[\\/?*[\]:]/g, '-').substring(0, 31))
    XLSX.writeFile(workbook, `${safeFileName(data.title)}.xlsx`)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card-base flex flex-col gap-4 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Contribuyente</span>
            <Select value={contribuyenteId} onChange={(e) => setContribuyenteId(e.target.value)}>
              {contribuyentes.length === 0 && <option value="">Sin contribuyentes</option>}
              {contribuyentes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razon_social}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Ejercicio</span>
            <Select value={ejercicioId} onChange={(e) => setEjercicioId(e.target.value)}>
              <option value="">Todos los ejercicios</option>
              {ejerciciosContrib.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.anio}
                  {e.cerrado ? ' (cerrado)' : ''}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Reporte</span>
            <Select value={reporte} onChange={(e) => setReporte(e.target.value)}>
              {REPORTES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-ink-secondary">
            {REPORTES.find((r) => r.id === reporte)?.descripcion}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={cargar} disabled={loading || !contribuyenteId}>
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} strokeWidth={1.5} />
              Actualizar
            </Button>
            <Button variant="outline" size="sm" onClick={exportarPDF} disabled={!data || loading}>
              <Download className="h-4 w-4" strokeWidth={1.5} /> PDF
            </Button>
            <Button variant="outline" size="sm" onClick={exportarExcel} disabled={!data || loading}>
              <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} /> Excel
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div className="card-base border-danger/30 bg-danger-soft/40 p-4 text-sm text-danger">{error}</div>
      )}

      {loading && !data && (
        <div className="card-base p-10 text-center text-sm text-ink-muted">Generando balance…</div>
      )}

      {data && (
        <div className="card-base overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">{data.title}</h2>
              <p className="text-[12px] text-ink-muted">
                {contribuyente?.razon_social} · {ejercicio ? `Ejercicio ${ejercicio.anio}` : 'Todos los ejercicios'}
              </p>
            </div>
            <span className="num text-[12px] text-ink-muted">{data.rows.length} filas</span>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  {data.head.map((h, i) => (
                    <th key={i} className={i > 0 ? 'text-right' : ''}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, ri) => {
                  const sec = String(row[1] ?? '')
                  const isTotal =
                    sec.startsWith('TOTAL') ||
                    sec === 'RESULTADO DEL EJERCICIO' ||
                    sec === 'DIFERENCIA (ACTIVO - PASIVO - PATRIMONIO)' ||
                    sec === 'INGRESOS' ||
                    sec === 'EGRESOS' ||
                    ['ACTIVO', 'PASIVO', 'PATRIMONIO'].includes(sec)
                  return (
                    <tr key={ri} className={isTotal ? 'font-medium' : undefined}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className={
                            ci === 0
                              ? 'num text-ink-muted'
                              : typeof cell === 'number'
                                ? 'num text-right whitespace-nowrap'
                                : ci === row.length - 1 && data.head[ci] === 'VAR. %'
                                  ? 'num text-right'
                                  : ''
                          }
                        >
                          {typeof cell === 'number' ? formatGs(cell) : (cell ?? '')}
                        </td>
                      ))}
                    </tr>
                  )
                })}
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={data.head.length} className="py-10 text-center text-sm text-ink-muted">
                      Sin movimientos para el período seleccionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
