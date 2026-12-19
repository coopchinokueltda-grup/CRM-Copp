'use client'

import { useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatGs, todayISO } from '@/lib/utils'

interface ParsedPago {
  nro_socio: string
  tipo_pago: string
  monto: number
  periodo: string
  fecha_pago: string
}

interface ImportResultado {
  success: number
  errors: number
  total?: number
  details: { row: number; error?: string; nro_socio?: string; nombre?: string; ok?: boolean }[]
}

const TIPOS_VALIDOS = ['capital_integrado', 'cuota_social', 'solidaridad', 'aporte']

function normalizarTipo(t: string): string {
  const m: Record<string, string> = {
    'capital integrado': 'capital_integrado',
    capital_integrado: 'capital_integrado',
    capital: 'capital_integrado',
    'cap. int.': 'capital_integrado',
    'cuota social': 'cuota_social',
    cuota_social: 'cuota_social',
    cuota: 'cuota_social',
    aporte: 'aporte',
    solidaridad: 'solidaridad',
    'solid.': 'solidaridad',
  }
  return m[t.toLowerCase().trim()] || t
}

function periodoActual(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function ImportarPagos() {
  const [pagos, setPagos] = useState<ParsedPago[]>([])
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<ImportResultado | null>(null)
  const [wrongFormat, setWrongFormat] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  async function descargarPlantilla() {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const data = [
      ['nro_socio', 'tipo_pago', 'monto', 'periodo', 'fecha_pago'],
      ['001', 'cuota_social', '30000', '2025-01', '2025-01-15'],
      ['001', 'solidaridad', '5000', '2025-01', '2025-01-15'],
      ['002', 'capital_integrado', '100000', '2025-01', '2025-01-20'],
    ]
    const ws = XLSX.utils.aoa_to_sheet(data)
    ws['!cols'] = [{ wch: 14 }, { wch: 20 }, { wch: 14 }, { wch: 12 }, { wch: 14 }]
    XLSX.utils.book_append_sheet(wb, ws, 'Pagos')
    XLSX.writeFile(wb, 'plantilla_pagos.xlsx')
    toast.success('Plantilla descargada')
  }

  async function handleFile(file: File) {
    if (!file.name.match(/\.(xlsx?|csv)$/i)) {
      toast.error('Solo se aceptan archivos .xlsx, .xls o .csv')
      return
    }
    setLoading(true)
    setResult(null)
    setPagos([])
    setWrongFormat(false)
    try {
      const XLSX = await import('xlsx')
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array', codepage: 65001 })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' })
      if (rows.length === 0) {
        toast.error('El archivo no contiene datos')
        return
      }

      const headerMap: Record<string, string> = {}
      const headers = Object.keys(rows[0])
      const isNoHeaders = headers.some((h) => h.startsWith('__EMPTY'))
      for (const h of headers) {
        const hl = h.toLowerCase().trim()
        if (hl.includes('socio') || hl === 'nro') headerMap.nro_socio = h
        else if (hl.includes('tipo') || hl.includes('concepto')) headerMap.tipo_pago = h
        else if (hl.includes('monto') || hl.includes('importe') || hl.includes('mto')) headerMap.monto = h
        else if (hl.includes('periodo') || hl.includes('per') || hl.includes('mes')) headerMap.periodo = h
        else if (hl.includes('fecha')) headerMap.fecha_pago = h
      }

      if (!headerMap.nro_socio || !headerMap.monto) {
        setWrongFormat(true)
        const extra = isNoHeaders
          ? ' El archivo no tiene fila de encabezados: asegúrate de que la primera fila tenga los nombres de las columnas.'
          : ''
        toast.error(
          `No se encontraron las columnas requeridas (nro_socio, monto). Columnas detectadas: ${headers.join(', ')}.${extra}`
        )
        return
      }

      const parsed: ParsedPago[] = []
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i]
        const nro = String(r[headerMap.nro_socio] ?? '').trim()
        const monto = Number(r[headerMap.monto]) || 0
        if (!nro || monto <= 0) continue

        let tipo = headerMap.tipo_pago ? String(r[headerMap.tipo_pago] ?? '').trim() : 'cuota_social'
        if (!tipo) tipo = 'cuota_social'
        tipo = normalizarTipo(tipo)
        if (!TIPOS_VALIDOS.includes(tipo)) {
          toast.error(`Fila ${i + 2}: tipo de pago "${tipo}" no válido. Usar: ${TIPOS_VALIDOS.join(', ')}`)
          continue
        }

        let periodo = headerMap.periodo ? String(r[headerMap.periodo] ?? '').trim() : ''
        if (!periodo) periodo = periodoActual()

        let fecha = headerMap.fecha_pago ? String(r[headerMap.fecha_pago] ?? '').trim() : ''
        if (!fecha) {
          fecha = todayISO()
        } else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(fecha)) {
          const [d, m, y] = fecha.split(/[/-]/)
          fecha = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
        } else if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) {
          fecha = fecha.slice(0, 10)
        }

        parsed.push({ nro_socio: nro, tipo_pago: tipo, monto, periodo, fecha_pago: fecha })
      }

      setPagos(parsed)
      if (parsed.length === 0) toast.error('No se pudieron identificar pagos válidos')
      else toast.success(`${parsed.length} pagos encontrados`)
    } catch (err: any) {
      toast.error(`Error al leer el archivo: ${err?.message ?? 'formato inválido'}`)
    } finally {
      setLoading(false)
    }
  }

  async function importarPagos() {
    if (pagos.length === 0) return
    setImporting(true)
    try {
      const res = await fetch('/api/pagos/importar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pagos }),
      })
      const data = await res.json()
      if (data.error && data.success === undefined) {
        toast.error(data.error)
        return
      }
      setResult(data)
      if (data.success > 0) toast.success(`${data.success} pagos importados correctamente`)
      if (data.errors > 0) toast.error(`${data.errors} pagos con errores`)
    } catch (err: any) {
      toast.error(`Error de conexión: ${err?.message ?? 'intenta nuevamente'}`)
    } finally {
      setImporting(false)
    }
  }

  function limpiar() {
    setPagos([])
    setResult(null)
    setWrongFormat(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const totalMonto = pagos.reduce((s, p) => s + p.monto, 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="card-base p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Formato esperado</h2>
            <p className="mt-1 text-[13px] text-ink-secondary">
              Las columnas pueden estar en cualquier orden. Usá la plantilla como ejemplo.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={descargarPlantilla}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} /> Descargar plantilla
          </Button>
        </div>

        <div className="overflow-x-auto rounded-control border border-line">
          <table className="table-base">
            <thead>
              <tr>
                <th>Columna</th>
                <th>Requerido</th>
                <th>Descripción</th>
              </tr>
            </thead>
            <tbody className="text-[13px]">
              <tr>
                <td className="num">nro_socio</td>
                <td className="text-accent">Sí</td>
                <td className="text-ink-secondary">Número de socio (coincide con el sistema)</td>
              </tr>
              <tr>
                <td className="num">monto</td>
                <td className="text-accent">Sí</td>
                <td className="text-ink-secondary">Monto en guaraníes (ej. 50000)</td>
              </tr>
              <tr>
                <td className="num">tipo_pago</td>
                <td className="text-warning">No</td>
                <td className="text-ink-secondary">
                  capital_integrado, cuota_social, solidaridad o aporte. Por defecto: cuota_social
                </td>
              </tr>
              <tr>
                <td className="num">periodo</td>
                <td className="text-warning">No</td>
                <td className="text-ink-secondary">Formato YYYY-MM. Por defecto: mes actual</td>
              </tr>
              <tr>
                <td className="num">fecha_pago</td>
                <td className="text-warning">No</td>
                <td className="text-ink-secondary">Fecha del pago (YYYY-MM-DD o DD/MM/YYYY). Por defecto: hoy</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {wrongFormat && (
        <div className="card-base flex items-start gap-3 border-warning/30 bg-warning-soft/60 p-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} />
          <div className="text-[13px] text-ink">
            <p className="font-medium">Formato incorrecto</p>
            <p className="mt-1 text-ink-secondary">
              El archivo seleccionado no tiene las columnas esperadas. Haz clic en «Descargar plantilla»
              para obtener un ejemplo con el formato correcto.
            </p>
          </div>
        </div>
      )}

      {!result && (
        <div className="card-base p-5">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFile(file)
            }}
          />
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const file = e.dataTransfer.files?.[0]
              if (file) handleFile(file)
            }}
            className="flex flex-col items-center justify-center gap-3 rounded-control border border-dashed border-line-strong bg-paper-sunken/40 px-6 py-10 text-center"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-control bg-accent-soft text-accent">
              <Upload className="h-5 w-5" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-sm font-medium text-ink">
                {loading ? 'Procesando archivo…' : 'Selecciona el archivo Excel o CSV'}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">
                Arrastra el archivo aquí o haz clic para examinar
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={loading}>
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.5} />
              {loading ? 'Leyendo…' : 'Seleccionar archivo'}
            </Button>
          </div>
        </div>
      )}

      {pagos.length > 0 && !result && (
        <div className="card-base overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Vista previa · {pagos.length} pago{pagos.length !== 1 ? 's' : ''}
              </h3>
              <p className="text-[12px] text-ink-muted">Total: {formatGs(totalMonto)}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={limpiar} disabled={importing}>
                Cancelar
              </Button>
              <Button size="sm" onClick={importarPagos} disabled={importing}>
                {importing
                  ? 'Importando…'
                  : `Importar ${pagos.length} pago${pagos.length !== 1 ? 's' : ''}`}
              </Button>
            </div>
          </div>
          <div className="max-h-[460px] overflow-auto">
            <table className="table-base">
              <thead className="sticky top-0 bg-paper-raised">
                <tr>
                  <th>Nro. socio</th>
                  <th>Tipo</th>
                  <th className="text-right">Monto</th>
                  <th>Período</th>
                  <th>Fecha de pago</th>
                </tr>
              </thead>
              <tbody>
                {pagos.map((p, i) => (
                  <tr key={i}>
                    <td className="num text-ink">{p.nro_socio}</td>
                    <td>
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                        {p.tipo_pago.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="num text-right">{formatGs(p.monto)}</td>
                    <td className="num text-ink-secondary">{p.periodo}</td>
                    <td className="num text-ink-secondary">{p.fecha_pago}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result && (
        <div className="card-base p-5">
          <div className="flex items-start gap-3">
            {result.errors === 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" strokeWidth={1.5} />
            )}
            <div>
              <h3 className="text-sm font-semibold text-ink">Importación completada</h3>
              <p className="mt-1 text-[13px] text-ink-secondary">
                {result.success} pago{result.success !== 1 ? 's' : ''} importado
                {result.success !== 1 ? 's' : ''}
                {result.errors > 0 ? `, ${result.errors} con errores` : ''}.
              </p>
            </div>
          </div>

          {result.details.filter((d) => d.error).length > 0 && (
            <div className="mt-4 rounded-control border border-line">
              <p className="border-b border-line px-3 py-2 text-[12px] font-medium text-ink-secondary">
                Detalle de errores
              </p>
              <ul className="max-h-48 space-y-1 overflow-y-auto px-3 py-2 text-[12px] text-danger">
                {result.details
                  .filter((d) => d.error)
                  .map((d, i) => (
                    <li key={i}>
                      Fila {d.row}
                      {d.nro_socio ? ` · Socio #${d.nro_socio}` : ''}: {d.error}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={limpiar}>
              Importar otro archivo
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
