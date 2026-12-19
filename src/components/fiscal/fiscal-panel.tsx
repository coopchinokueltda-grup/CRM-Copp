'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  FileUp,
  RefreshCw,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { parseCdc } from '@/lib/fiscal'
import { registrarActividad } from '@/lib/auditoria'
import { cn, MONTHS_ES } from '@/lib/utils'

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

type AccionId = 'hechauka' | 'marangatu' | 'tesaka' | 'cdc'

interface Accion {
  id: AccionId
  tipo: 'Exportar' | 'Importar'
  titulo: string
  ley: string
  categoria: string
  descripcion: string
  icon: LucideIcon
}

const ACCIONES: Accion[] = [
  {
    id: 'hechauka',
    tipo: 'Exportar',
    titulo: 'Hechauka (Versión 3.x)',
    ley: 'Res. Gral. N° 217/19',
    categoria: 'Impositivo',
    descripcion:
      'Genera el archivo .txt para la presentación de libros impositivos en el software Hechauka.',
    icon: FileSpreadsheet,
  },
  {
    id: 'marangatu',
    tipo: 'Exportar',
    titulo: 'Marangatu (RG 90/2021)',
    ley: 'RG 90/2021',
    categoria: 'Impositivo',
    descripcion:
      'Exporta los registros de Compras, Ventas e Ingresos/Egresos para el sistema Marangatu.',
    icon: FileText,
  },
  {
    id: 'tesaka',
    tipo: 'Importar',
    titulo: 'Importar Tesakã',
    ley: 'DNIT',
    categoria: 'Sincronización',
    descripcion: 'Carga masiva de retenciones emitidas desde el software Tesakã.',
    icon: Upload,
  },
  {
    id: 'cdc',
    tipo: 'Importar',
    titulo: 'Importar CDCs',
    ley: 'SIFEN',
    categoria: 'Sincronización',
    descripcion:
      'Sincronización de Comprobantes Electrónicos mediante el Código de Control (CDC).',
    icon: BookOpen,
  },
]

interface FiscalImportResult {
  total?: number
  importados?: number
  fallidos?: number
  resultados?: {
    indice: number
    ok?: boolean
    error?: string
    cdc?: string
    numero?: string
    factura?: string
  }[]
}

function bajarBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function ModalShell({
  title,
  eyebrow,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string
  eyebrow?: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 px-4 py-10"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={cn('card-base my-auto w-full shadow-xl', wide ? 'max-w-2xl' : 'max-w-lg')}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1.5 text-ink-muted transition-colors hover:bg-paper-sunken hover:text-ink"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  )
}

function ResultadoImportacion({
  result,
  onReset,
}: {
  result: FiscalImportResult
  onReset: () => void
}) {
  const importados = Number(result.importados ?? 0)
  const fallidos = Number(result.fallidos ?? 0)
  const errores = (result.resultados ?? []).filter((r) => r.error)

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'flex items-start gap-3 rounded-control border p-3',
          fallidos === 0 ? 'border-accent/25 bg-accent-soft/50' : 'border-warning/30 bg-warning-soft/60'
        )}
      >
        {fallidos === 0 ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" strokeWidth={1.5} />
        )}
        <div className="text-[13px] text-ink">
          <p className="font-medium">
            {importados} registro{importados !== 1 ? 's' : ''} importado{importados !== 1 ? 's' : ''}
            {fallidos > 0 ? ` · ${fallidos} con errores` : ''}
          </p>
          {result.total !== undefined && (
            <p className="text-[12px] text-ink-secondary">Total procesado: {result.total}</p>
          )}
        </div>
      </div>

      {errores.length > 0 && (
        <div className="rounded-control border border-line">
          <p className="border-b border-line px-3 py-2 text-[12px] font-medium text-ink-secondary">
            Detalle de errores
          </p>
          <ul className="max-h-44 space-y-1 overflow-y-auto px-3 py-2 text-[12px] text-danger">
            {errores.map((r, i) => (
              <li key={i}>
                Fila {r.indice + 1}
                {r.cdc ? ` · ${r.cdc}` : r.numero ? ` · ${r.numero}` : ''}: {r.error}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <Button variant="outline" size="sm" onClick={onReset}>
          Procesar otro archivo
        </Button>
      </div>
    </div>
  )
}

export function FiscalPanel({
  contribuyentes,
  ejercicios,
}: {
  contribuyentes: ContribuyenteOpt[]
  ejercicios: EjercicioOpt[]
}) {
  const primerContrib = contribuyentes[0]?.id ?? ''
  const primerEjercicio =
    ejercicios
      .filter((e) => e.contribuyente_id === primerContrib)
      .sort((a, b) => Number(b.anio) - Number(a.anio))[0]?.id ?? ''

  const [contribuyenteId, setContribuyenteId] = useState(primerContrib)
  const [ejercicioId, setEjercicioId] = useState(primerEjercicio)
  const [filtroTipo, setFiltroTipo] = useState<'Todos' | 'Exportar' | 'Importar'>('Todos')

  // Exportación de libros
  const [exportDoc, setExportDoc] = useState<AccionId | null>(null)
  const [exportTipo, setExportTipo] = useState<'ventas' | 'compras'>('ventas')
  const [exportMonth, setExportMonth] = useState('')
  const [generating, setGenerating] = useState(false)
  const [sinMovimientoMsg, setSinMovimientoMsg] = useState<string | null>(null)

  // Importación Tesakã / CDCs
  const [importDoc, setImportDoc] = useState<'tesaka' | 'cdc' | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<FiscalImportResult | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Formulario CDC individual
  const [cdcInput, setCdcInput] = useState('')
  const [cdcProveedorName, setCdcProveedorName] = useState('')
  const [cdcMontoTotal, setCdcMontoTotal] = useState('')
  const [cdcCondicion, setCdcCondicion] = useState<'Contado' | 'Crédito'>('Contado')
  const [cdcTipoIva, setCdcTipoIva] = useState<'10' | '5' | 'exenta'>('10')
  const [cdcTimbrado, setCdcTimbrado] = useState('')

  const ejerciciosContrib = useMemo(
    () =>
      ejercicios
        .filter((e) => e.contribuyente_id === contribuyenteId)
        .sort((a, b) => Number(b.anio) - Number(a.anio)),
    [ejercicios, contribuyenteId]
  )

  const visibles = ACCIONES.filter((a) => filtroTipo === 'Todos' || a.tipo === filtroTipo)
  const parsedCdc = cdcInput.length === 44 ? parseCdc(cdcInput) : null

  function cambiarContribuyente(id: string) {
    setContribuyenteId(id)
    const primero = ejercicios
      .filter((e) => e.contribuyente_id === id)
      .sort((a, b) => Number(b.anio) - Number(a.anio))[0]
    setEjercicioId(primero?.id ?? '')
  }

  function abrirAccion(accion: Accion) {
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente para continuar')
      return
    }
    if (accion.tipo === 'Exportar') {
      setExportTipo('ventas')
      setExportMonth('')
      setExportDoc(accion.id)
    } else {
      setImportResult(null)
      setImportDoc(accion.id as 'tesaka' | 'cdc')
    }
  }

  function resetCdcForm() {
    setCdcInput('')
    setCdcProveedorName('')
    setCdcMontoTotal('')
    setCdcCondicion('Contado')
    setCdcTipoIva('10')
    setCdcTimbrado('')
  }

  async function descargarLibro(force = false) {
    if (!exportDoc) return
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    setGenerating(true)
    try {
      const qs = new URLSearchParams({
        tipo: exportTipo,
        formato: exportDoc,
        contribuyente_id: contribuyenteId,
      })
      if (ejercicioId) qs.set('ejercicio_id', ejercicioId)
      if (exportMonth) qs.set('mes', exportMonth)
      if (force) qs.set('sin_movimiento', '1')

      const res = await fetch(`/api/fiscal/libros?${qs.toString()}`)
      const contentType = res.headers.get('content-type') ?? ''

      if (contentType.includes('application/json')) {
        const json = await res.json()
        if (json.error) {
          toast.error(json.error)
          return
        }
        if (json.sin_movimiento) {
          if (force) return
          setSinMovimientoMsg(
            `${json.mensaje} ¿Quieres generar el archivo .txt "SIN MOVIMIENTO" que exige la SET/DNIT para períodos sin operaciones?`
          )
          return
        }
        return
      }

      if (!res.ok) {
        toast.error('No se pudo generar el libro')
        return
      }

      const text = await res.text()
      const disposition = res.headers.get('content-disposition') ?? ''
      const match = disposition.match(/filename="?([^";]+)"?/i)
      const filename = match?.[1] ?? `${exportDoc}_${exportTipo}.txt`
      bajarBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename)
      const registros = res.headers.get('x-registros')
      toast.success(
        registros && Number(registros) === 0
          ? `Archivo SIN MOVIMIENTO generado: ${filename}`
          : `Libro generado: ${filename}${registros ? ` (${registros} registros)` : ''}`
      )
      registrarActividad('Generó libro fiscal', 'fiscal', `${exportDoc} · ${exportTipo} · ${filename}`)
      setExportDoc(null)
    } catch (e: any) {
      toast.error(`Error al generar el libro: ${e?.message ?? 'intenta nuevamente'}`)
    } finally {
      setGenerating(false)
    }
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !importDoc) return
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    setImporting(true)
    setImportResult(null)
    try {
      const content = await file.text()
      if (importDoc === 'tesaka') {
        let data: any
        try {
          data = JSON.parse(content)
        } catch {
          throw new Error('El archivo no es un JSON válido.')
        }
        const arr = Array.isArray(data) ? data : Array.isArray(data?.retenciones) ? data.retenciones : null
        if (!arr) throw new Error('El archivo JSON debe contener una lista de retenciones.')

        const res = await fetch('/api/fiscal/tesaka', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contribuyente_id: contribuyenteId, retenciones: arr }),
        })
        const json = await res.json()
        if (json.error && json.importados === undefined) {
          toast.error(json.error)
          return
        }
        setImportResult(json)
        if (Number(json.importados) > 0) {
          toast.success(`${json.importados} retenciones importadas de Tesakã`)
          registrarActividad('Importó retenciones Tesakã', 'retenciones', `${json.importados} registros`)
        }
        if (Number(json.fallidos) > 0) toast.error(`${json.fallidos} retenciones con errores`)
      } else if (importDoc === 'cdc') {
        let cdcs = content
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
        if (cdcs.length === 1 && cdcs[0].startsWith('[')) {
          try {
            const arr = JSON.parse(cdcs[0])
            if (Array.isArray(arr)) cdcs = arr.map((v) => String(v).trim()).filter(Boolean)
          } catch {
            // no era JSON: se procesa como línea de texto
          }
        }
        if (cdcs.length === 0) throw new Error('El archivo está vacío.')
        const invalid = cdcs.find((c) => !/^\d{44}$/.test(c))
        if (invalid) throw new Error(`El CDC '${invalid}' no tiene 44 dígitos.`)

        const res = await fetch('/api/fiscal/cdc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contribuyente_id: contribuyenteId, cdcs }),
        })
        const json = await res.json()
        if (json.error && json.importados === undefined) {
          toast.error(json.error)
          return
        }
        setImportResult(json)
        if (Number(json.importados) > 0) {
          toast.success(`${json.importados} comprobantes importados como pendientes`)
          registrarActividad('Importó compras por CDC', 'compras', `${json.importados} registros`)
        }
        if (Number(json.fallidos) > 0) toast.error(`${json.fallidos} comprobantes fallaron`)
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Error al procesar el archivo')
    } finally {
      setImporting(false)
    }
  }

  async function registrarCdcManual() {
    if (cdcInput.length !== 44) {
      toast.error('Ingresa un código CDC de 44 dígitos válido.')
      return
    }
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    if (!cdcProveedorName.trim()) {
      toast.error('Ingresa el nombre del proveedor')
      return
    }
    const monto = Number(cdcMontoTotal)
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error('Ingresa el monto total del comprobante')
      return
    }

    setImporting(true)
    try {
      const res = await fetch('/api/fiscal/cdc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contribuyente_id: contribuyenteId,
          ejercicio_id: ejercicioId || undefined,
          cdc: cdcInput,
          proveedor: cdcProveedorName.trim(),
          monto_total: monto,
          condicion: cdcCondicion,
          tipo_iva: cdcTipoIva,
          timbrado: cdcTimbrado,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error ?? 'No se pudo registrar la factura de compra')
        return
      }
      toast.success(`Factura ${json.compra?.factura ?? ''} de ${json.compra?.proveedor ?? ''} registrada`)
      if (json.aviso) toast(json.aviso)
      registrarActividad(
        'Importó compra por CDC',
        'compras',
        `${json.compra?.factura ?? ''} · ${json.compra?.proveedor ?? ''}`
      )
      resetCdcForm()
      setImportDoc(null)
    } catch (e: any) {
      toast.error(e?.message ?? 'Error de conexión al registrar el CDC')
    } finally {
      setImporting(false)
    }
  }

  const exportAccion = ACCIONES.find((a) => a.id === exportDoc)
  const importAccion = ACCIONES.find((a) => a.id === importDoc)

  return (
    <div className="flex flex-col gap-5">
      <div className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="field-label">Contribuyente</span>
          <Select value={contribuyenteId} onChange={(e) => cambiarContribuyente(e.target.value)}>
            {contribuyentes.length === 0 && <option value="">Sin contribuyentes</option>}
            {contribuyentes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.razon_social} · RUC {c.ruc}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 sm:w-56">
          <span className="field-label">Ejercicio fiscal</span>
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
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(['Todos', 'Exportar', 'Importar'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFiltroTipo(t)}
            className={cn(
              'h-8 rounded-control px-3 text-[13px] font-medium transition-colors',
              filtroTipo === t
                ? 'bg-accent text-white'
                : 'border border-line bg-paper-raised text-ink-secondary hover:bg-paper-sunken hover:text-ink'
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visibles.map((accion) => {
          const Icon = accion.icon
          const esExport = accion.tipo === 'Exportar'
          return (
            <article key={accion.id} className="card-base flex flex-col gap-4 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{accion.titulo}</h3>
                    <span className="text-[11px] text-ink-muted">{accion.ley}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">{accion.descripcion}</p>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-4">
                <span className="rounded-full bg-paper-sunken px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                  {accion.categoria}
                </span>
                <Button
                  variant={esExport ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => abrirAccion(accion)}
                  disabled={!contribuyenteId}
                >
                  {esExport ? (
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  {esExport ? 'Generar .txt' : 'Iniciar carga'}
                </Button>
              </div>
            </article>
          )
        })}
      </div>

      {/* Modal de exportación */}
      {exportDoc && exportAccion && (
        <ModalShell
          title={`Exportar ${exportAccion.titulo}`}
          eyebrow={exportAccion.ley}
          onClose={() => !generating && setExportDoc(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setExportDoc(null)} disabled={generating}>
                Cancelar
              </Button>
              <Button onClick={() => descargarLibro(false)} disabled={generating}>
                {generating ? (
                  <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                )}
                {generating ? 'Generando…' : 'Descargar .txt'}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-5">
            <div>
              <p className="field-label">Tipo de libro</p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { value: 'ventas', label: 'Libro de Ventas', Icon: FileDown },
                    { value: 'compras', label: 'Libro de Compras', Icon: FileUp },
                  ] as const
                ).map((opt) => {
                  const OptIcon = opt.Icon
                  const activo = exportTipo === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setExportTipo(opt.value)}
                      className={cn(
                        'flex items-center gap-3 rounded-control border p-3 text-left transition-colors',
                        activo
                          ? 'border-accent/50 bg-accent-soft/50 text-accent'
                          : 'border-line bg-paper-raised text-ink-secondary hover:bg-paper-sunken'
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-control',
                          activo ? 'bg-accent text-white' : 'bg-paper-sunken text-ink-muted'
                        )}
                      >
                        <OptIcon className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                      <span className="text-[13px] font-medium">{opt.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <Field label="Período">
              <Select value={exportMonth} onChange={(e) => setExportMonth(e.target.value)}>
                <option value="">Todo el año (Anual)</option>
                {MONTHS_ES.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>

            <p className="text-[12px] text-ink-muted">
              {exportTipo === 'ventas' ? 'Ventas' : 'Compras'} de{' '}
              {contribuyentes.find((c) => c.id === contribuyenteId)?.razon_social ?? '—'} ·{' '}
              {ejercicioId
                ? `Ejercicio ${ejercicios.find((e) => e.id === ejercicioId)?.anio ?? ''}`
                : 'Todos los ejercicios'}
            </p>
          </div>
        </ModalShell>
      )}

      {/* Modal de importación */}
      {importDoc && importAccion && (
        <ModalShell
          title={importAccion.titulo}
          eyebrow={importAccion.ley}
          wide={importDoc === 'cdc'}
          onClose={() => !importing && setImportDoc(null)}
          footer={
            <Button variant="ghost" onClick={() => setImportDoc(null)} disabled={importing}>
              Cerrar
            </Button>
          }
        >
          <div className="flex flex-col gap-4">
            <input
              ref={fileInputRef}
              type="file"
              accept={importDoc === 'tesaka' ? '.json' : '.txt,.json'}
              className="hidden"
              onChange={handleFileImport}
                disabled={importing}
            />

            {importDoc === 'cdc' && !importResult && (
              <>
                <div className="flex flex-col gap-3">
                  <Field label="Sincronizar por Código de Control (CDC)">
                    <Input
                      type="text"
                      inputMode="numeric"
                      maxLength={44}
                      value={cdcInput}
                      onChange={(e) => setCdcInput(e.target.value.replace(/\D/g, '').slice(0, 44))}
                      placeholder="Ingresa los 44 dígitos del CDC…"
                      className="font-mono"
                    />
                  </Field>
                  {cdcInput.length > 0 && cdcInput.length < 44 && (
                    <p className="text-[12px] text-ink-muted">
                      Faltan {44 - cdcInput.length} dígitos para completar los 44 requeridos.
                    </p>
                  )}

                  {cdcInput.length === 44 && (
                    <div className="flex flex-col gap-4 rounded-control border border-line bg-paper-sunken/50 p-4">
                      <div className="border-b border-line pb-3">
                        <h4 className="text-[13px] font-medium text-ink">Datos extraídos del CDC</h4>
                        {parsedCdc ? (
                          <div className="mt-2 grid grid-cols-3 gap-2 text-[12px]">
                            <div>
                              <span className="block text-ink-muted">Fecha de emisión</span>
                              <span className="num font-medium text-ink">{parsedCdc.fecha}</span>
                            </div>
                            <div>
                              <span className="block text-ink-muted">Factura</span>
                              <span className="num font-medium text-ink">{parsedCdc.factura}</span>
                            </div>
                            <div>
                              <span className="block text-ink-muted">RUC emisor</span>
                              <span className="num font-medium text-ink">{parsedCdc.ruc}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 text-[12px] text-danger">Estructura de CDC inválida.</p>
                        )}
                      </div>

                      <a
                        href={`https://ekuatia.set.gov.py/consultas/qr?nVersion=150&id=${cdcInput}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-accent px-3 text-[13px] font-medium text-white transition-colors hover:bg-accent-hover"
                      >
                        <BookOpen className="h-4 w-4" strokeWidth={1.5} /> Consultar en portal e-Kuatía
                      </a>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Nombre del proveedor (Razón social)" required className="sm:col-span-2">
                          <Input
                            value={cdcProveedorName}
                            onChange={(e) => setCdcProveedorName(e.target.value)}
                            placeholder="Copia el nombre desde e-Kuatía…"
                          />
                        </Field>
                        <Field label="Monto total (Gs.)" required>
                          <Input
                            inputMode="numeric"
                            value={cdcMontoTotal}
                            onChange={(e) => setCdcMontoTotal(e.target.value.replace(/\D/g, ''))}
                            placeholder="Ej. 150000"
                          />
                        </Field>
                        <Field label="Condición de venta">
                          <Select
                            value={cdcCondicion}
                            onChange={(e) => setCdcCondicion(e.target.value as 'Contado' | 'Crédito')}
                          >
                            <option value="Contado">Contado</option>
                            <option value="Crédito">Crédito</option>
                          </Select>
                        </Field>
                        <Field label="Timbrado">
                          <Input
                            inputMode="numeric"
                            value={cdcTimbrado}
                            onChange={(e) => setCdcTimbrado(e.target.value.replace(/\D/g, '').slice(0, 8))}
                            placeholder="Ej. 15000000"
                          />
                        </Field>
                        <Field label="Tasa de IVA predominante">
                          <Select
                            value={cdcTipoIva}
                            onChange={(e) => setCdcTipoIva(e.target.value as '10' | '5' | 'exenta')}
                          >
                            <option value="10">IVA 10% (estándar)</option>
                            <option value="5">IVA 5%</option>
                            <option value="exenta">Exentas</option>
                          </Select>
                        </Field>
                      </div>

                      <Button
                        onClick={registrarCdcManual}
                        disabled={importing || !cdcProveedorName.trim() || !cdcMontoTotal}
                      >
                        {importing ? 'Procesando…' : 'Registrar factura de compra'}
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-line" />
                  <span className="text-[11px] text-ink-muted">O cargar archivo masivo</span>
                  <div className="h-px flex-1 bg-line" />
                </div>
              </>
            )}

            {!importResult && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-control border border-dashed border-line-strong bg-paper-sunken/40 px-6 py-6 text-center transition-colors hover:border-accent/50 hover:bg-paper-sunken disabled:opacity-60"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-accent-soft text-accent">
                  {importing ? (
                    <RefreshCw className="h-5 w-5 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <Upload className="h-5 w-5" strokeWidth={1.5} />
                  )}
                </span>
                <span className="text-[13px] font-medium text-ink">
                  {importing
                    ? 'Procesando archivo…'
                    : importDoc === 'tesaka'
                      ? 'Subir archivo de retenciones Tesakã (.json)'
                      : 'Subir archivo de CDCs (.txt)'}
                </span>
                <span className="text-[12px] text-ink-muted">
                  {importDoc === 'tesaka'
                    ? 'El JSON debe contener una lista de retenciones con número, fecha, tipo, RUC y monto.'
                    : 'Un CDC de 44 dígitos por línea. Se importan como compras pendientes de completar.'}
                </span>
              </button>
            )}

            {importResult && (
              <ResultadoImportacion result={importResult} onReset={() => setImportResult(null)} />
            )}
          </div>
        </ModalShell>
      )}

      <ConfirmDialog
        open={Boolean(sinMovimientoMsg)}
        title="Período sin movimientos"
        description={sinMovimientoMsg}
        confirmLabel="Generar SIN MOVIMIENTO"
        variant="primary"
        loading={generating}
        onConfirm={async () => {
          setSinMovimientoMsg(null)
          await descargarLibro(true)
        }}
        onCancel={() => setSinMovimientoMsg(null)}
      />
    </div>
  )
}
