'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, ScanLine, Save, Loader2, FileText, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatGs, todayISO } from '@/lib/utils'

export function OcrWorkbench({
  contribuyentes,
  usuarioId,
}: {
  contribuyentes: { id: string; razon_social: string; ruc: string }[]
  usuarioId: string | null
}) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [recurso, setRecurso] = useState<'compras' | 'ventas'>('compras')
  const [procesando, setProcesando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [ocrId, setOcrId] = useState<string | null>(null)
  const [procesado, setProcesado] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [form, setForm] = useState({
    contribuyente_id: contribuyentes[0]?.id ?? '',
    fecha: todayISO(),
    factura: '',
    timbrado: '',
    contraparte: '',
    ruc: '',
    condicion: 'Contado',
    gravado_10: '',
    gravado_5: '',
    exentas: '',
  })

  const derivados = useMemo(() => {
    const g10 = Number(form.gravado_10) || 0
    const g5 = Number(form.gravado_5) || 0
    const exe = Number(form.exentas) || 0
    return {
      iva10: Math.round(g10 / 11),
      iva5: Math.round(g5 / 21),
      total: g10 + g5 + exe,
    }
  }, [form.gravado_10, form.gravado_5, form.exentas])

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function onPickFile(f: File | null) {
    if (!f) return
    if (f.size > 10 * 1024 * 1024) {
      toast.error('El archivo supera los 10 MB. Usa una imagen más liviana o un PDF comprimido.')
      return
    }
    setFile(f)
    setProcesado(false)
    setGuardado(false)
    setOcrId(null)
    setErrorMsg(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(f.type.startsWith('image/') ? URL.createObjectURL(f) : null)
  }

  function fileToBase64(f: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = String(reader.result ?? '')
        resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result)
      }
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'))
      reader.readAsDataURL(f)
    })
  }

  async function analizar() {
    if (!file) {
      toast.error('Selecciona una imagen o PDF del comprobante')
      return
    }
    setProcesando(true)
    setErrorMsg(null)
    try {
      const base64Data = await fileToBase64(file)
      const res = await fetch('/api/ocr/procesar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data,
          mimeType: file.type || 'image/jpeg',
          resourceId: recurso,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json?.error ?? 'No se pudo procesar el documento')
      }
      const d = json.data ?? {}
      setForm((prev) => ({
        ...prev,
        fecha: d.fecha || prev.fecha,
        factura: d.factura || '',
        timbrado: d.timbrado || '',
        contraparte: recurso === 'compras' ? d.proveedor || '' : d.cliente || '',
        ruc: d.ruc || '',
        gravado_10: d.gravado_10 ? String(d.gravado_10) : '',
        gravado_5: d.gravado_5 ? String(d.gravado_5) : '',
        exentas: d.exentas ? String(d.exentas) : '',
      }))
      setOcrId(json.ocrId ?? null)
      setProcesado(true)
      toast.success('Comprobante leído. Revisa y corrige los datos antes de guardar.')
      registrarActividad('Procesó comprobante con OCR', 'ocr_documentos', `${recurso} · ${d.factura ?? ''}`)
    } catch (err: any) {
      const msg = err?.message ?? 'Error al procesar el documento'
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setProcesando(false)
    }
  }

  async function guardar() {
    if (!form.contribuyente_id) {
      toast.error('Selecciona el contribuyente destino')
      return
    }
    if (!form.factura.trim() || !form.contraparte.trim() || !form.ruc.trim()) {
      toast.error('Completa factura, proveedor/cliente y RUC')
      return
    }
    if (!form.fecha) {
      toast.error('Ingresa la fecha del comprobante')
      return
    }
    if (derivados.total <= 0) {
      toast.error('El total del comprobante debe ser mayor a cero')
      return
    }

    setGuardando(true)
    const supabase = createClient()
    const base: Record<string, any> = {
      contribuyente_id: form.contribuyente_id,
      fecha: form.fecha,
      factura: form.factura.trim(),
      timbrado: form.timbrado.trim() || null,
      ruc: form.ruc.trim(),
      condicion: form.condicion || null,
      moneda: 'GS',
      tipo_cambio: 1,
      gravado_10: Number(form.gravado_10) || 0,
      gravado_5: Number(form.gravado_5) || 0,
      exentas: Number(form.exentas) || 0,
      iva10: derivados.iva10,
      iva5: derivados.iva5,
      total: derivados.total,
      created_by: usuarioId,
    }

    const table = recurso === 'compras' ? 'compras' : 'ventas'
    const payload: Record<string, any> =
      recurso === 'compras'
        ? { ...base, proveedor: form.contraparte.trim() }
        : { ...base, cliente: form.contraparte.trim() }

    const { data: inserted, error } = await supabase.from(table).insert(payload).select('id').single()
    setGuardando(false)
    if (error) {
      toast.error(`No se pudo guardar: ${error.message}`)
      return
    }

    if (ocrId) {
      await supabase
        .from('ocr_documentos')
        .update({
          datos: {
            guardado: true,
            guardado_en: new Date().toISOString(),
            tabla: table,
            registro_id: inserted?.id ?? null,
            extraido_final: form,
          },
        })
        .eq('id', ocrId)
    }
    // También si el endpoint no guardó historial, registramos el documento final.
    if (!ocrId) {
      await supabase.from('ocr_documentos').insert({
        tipo_documento: 'factura',
        recurso_destino: recurso,
        datos: {
          guardado: true,
          guardado_en: new Date().toISOString(),
          tabla: table,
          registro_id: inserted?.id ?? null,
          extraido_final: form,
        },
        creado_por: usuarioId,
      })
    }

    setGuardado(true)
    toast.success(`Comprobante guardado en ${recurso === 'compras' ? 'Compras' : 'Ventas'}`)
    registrarActividad('Guardó comprobante OCR', table, `${form.contraparte} · ${form.factura}`)
    router.refresh()
  }

  function nuevo() {
    setFile(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setProcesado(false)
    setGuardado(false)
    setOcrId(null)
    setErrorMsg(null)
    setForm((prev) => ({
      ...prev,
      fecha: todayISO(),
      factura: '',
      timbrado: '',
      contraparte: '',
      ruc: '',
      gravado_10: '',
      gravado_5: '',
      exentas: '',
    }))
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>1 · Subir comprobante</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Destino del documento">
            <div className="grid grid-cols-2 gap-2">
              {(['compras', 'ventas'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRecurso(r)}
                  className={`h-9 rounded-control border px-3 text-sm font-medium transition-colors ${
                    recurso === r
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-paper-raised text-ink-secondary hover:text-ink'
                  }`}
                >
                  {r === 'compras' ? 'Compra' : 'Venta'}
                </button>
              ))}
            </div>
          </Field>

          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
          />

          <div
            role="button"
            tabIndex={0}
            aria-label="Seleccionar o arrastrar un comprobante en JPG, PNG o PDF"
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                fileRef.current?.click()
              }
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              onPickFile(e.dataTransfer.files?.[0] ?? null)
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-card border border-dashed border-line-strong bg-paper-sunken px-4 py-8 text-center transition-colors hover:border-accent/50 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Vista previa del comprobante"
                className="max-h-56 w-auto rounded-control object-contain shadow-sm"
              />
            ) : file ? (
              <>
                <FileText className="h-8 w-8 text-accent" strokeWidth={1.5} />
                <p className="mt-2 max-w-full truncate text-sm font-medium">{file.name}</p>
                <p className="text-xs text-ink-muted">PDF listo para analizar</p>
              </>
            ) : (
              <>
                <Upload className="h-7 w-7 text-ink-muted" strokeWidth={1.5} />
                <p className="mt-2 text-sm font-medium">Arrastra o selecciona un archivo</p>
                <p className="mt-0.5 text-xs text-ink-muted">JPG, PNG o PDF · máximo 10 MB</p>
              </>
            )}
          </div>

          {file && (
            <p className="truncate text-xs text-ink-secondary">
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          )}

          {errorMsg && (
            <div className="rounded-control border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger">
              {errorMsg}
            </div>
          )}

          <Button type="button" onClick={analizar} disabled={!file || procesando} className="w-full">
            {procesando ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <ScanLine className="h-4 w-4" strokeWidth={1.5} />
            )}
            {procesando ? 'Analizando con Gemini…' : 'Escanear con IA'}
          </Button>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Gemini extrae fecha, RUC, timbrado, gravados y exentas. El resultado queda en el historial de OCR y
            siempre se revisa antes de guardarse en Contabilidad.
          </p>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>2 · Revisar y guardar</CardTitle>
          {guardado && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Guardado en {recurso}
            </span>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!procesado ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center px-6 text-center">
              <ScanLine className="h-7 w-7 text-ink-muted" strokeWidth={1.5} />
              <p className="mt-3 text-sm font-medium">Sin datos reconocidos todavía</p>
              <p className="mt-1 max-w-sm text-sm text-ink-muted">
                Sube un comprobante y pulsa «Escanear con IA». Los campos extraídos aparecerán aquí para
                editarlos antes de registrarlos.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Contribuyente destino" required className="sm:col-span-2">
                  <Select
                    value={form.contribuyente_id}
                    onChange={(e) => set('contribuyente_id', e.target.value)}
                    required
                  >
                    <option value="">Seleccionar contribuyente…</option>
                    {contribuyentes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.razon_social} · {c.ruc}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Fecha de emisión" required>
                  <Input type="date" value={form.fecha} onChange={(e) => set('fecha', e.target.value)} />
                </Field>
                <Field label="N° de factura" required>
                  <Input
                    value={form.factura}
                    onChange={(e) => set('factura', e.target.value)}
                    placeholder="001-001-0000123"
                  />
                </Field>
                <Field label="Timbrado">
                  <Input value={form.timbrado} onChange={(e) => set('timbrado', e.target.value)} />
                </Field>
                <Field label="Condición">
                  <Select value={form.condicion} onChange={(e) => set('condicion', e.target.value)}>
                    <option value="Contado">Contado</option>
                    <option value="Crédito">Crédito</option>
                  </Select>
                </Field>
                <Field label={recurso === 'compras' ? 'Proveedor' : 'Cliente'} required className="sm:col-span-2">
                  <Input value={form.contraparte} onChange={(e) => set('contraparte', e.target.value)} />
                </Field>
                <Field label="RUC" required>
                  <Input value={form.ruc} onChange={(e) => set('ruc', e.target.value)} />
                </Field>
                <Field label="Gravado 10% (incluye IVA)">
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={form.gravado_10}
                    onChange={(e) => set('gravado_10', e.target.value)}
                    className="text-right"
                  />
                </Field>
                <Field label="Gravado 5% (incluye IVA)">
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={form.gravado_5}
                    onChange={(e) => set('gravado_5', e.target.value)}
                    className="text-right"
                  />
                </Field>
                <Field label="Exentas">
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={form.exentas}
                    onChange={(e) => set('exentas', e.target.value)}
                    className="text-right"
                  />
                </Field>
                <Field label="IVA 10% (calculado)">
                  <Input value={formatGs(derivados.iva10)} readOnly disabled />
                </Field>
                <Field label="IVA 5% (calculado)">
                  <Input value={formatGs(derivados.iva5)} readOnly disabled />
                </Field>
                <Field label="Total (calculado)" className="sm:col-span-2">
                  <div className="flex h-9 items-center rounded-control border border-line bg-paper-sunken px-3">
                    <span className="num text-sm font-semibold">{formatGs(derivados.total)}</span>
                  </div>
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                <Button variant="ghost" type="button" onClick={nuevo} disabled={guardando}>
                  Descartar
                </Button>
                <Button type="button" onClick={guardar} disabled={guardando || guardado}>
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  {guardando ? 'Guardando…' : guardado ? 'Ya guardado' : `Guardar en ${recurso === 'compras' ? 'Compras' : 'Ventas'}`}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
