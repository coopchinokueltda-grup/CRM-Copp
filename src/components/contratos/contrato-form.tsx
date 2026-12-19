'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save, FileText } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { todayISO, formatGs } from '@/lib/utils'

export function ContratoForm({
  socios,
  proyectos,
  sugeridoNumero,
}: {
  socios: { id: string; nro_socio: number; nombre_completo: string; ci: string | null }[]
  proyectos: { id: string; nombre: string }[]
  sugeridoNumero: string
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    numero: sugeridoNumero,
    socio_id: '',
    proyecto_id: '',
    fecha: todayISO(),
    campania: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
    estado: 'borrador',
    fecha_vencimiento: '',
  })
  const [asignacion, setAsignacion] = useState<any>(null)

  useEffect(() => {
    let active = true
    async function load() {
      if (!form.socio_id || !form.proyecto_id) {
        setAsignacion(null)
        return
      }
      const supabase = createClient()
      const { data } = await supabase
        .from('socios_proyectos')
        .select('hectareas, plantas_entregadas, fecha_estimada_cosecha, estado_cultivo')
        .eq('socio_id', form.socio_id)
        .eq('proyecto_id', form.proyecto_id)
        .maybeSingle()
      if (active) setAsignacion(data)
    }
    load()
    return () => {
      active = false
    }
  }, [form.socio_id, form.proyecto_id])

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.socio_id || !form.proyecto_id) {
      toast.error('Selecciona el socio y el proyecto')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('contratos')
      .insert({
        numero: form.numero.trim(),
        socio_id: form.socio_id,
        proyecto_id: form.proyecto_id,
        fecha: form.fecha,
        campania: form.campania.trim() || null,
        estado: form.estado,
        fecha_vencimiento: form.fecha_vencimiento || null,
        fecha_firma: form.estado === 'firmado' ? new Date().toISOString() : null,
      })
      .select('id')
      .single()
    setSaving(false)
    if (error) {
      toast.error(
        error.code === '23505'
          ? 'Ya existe un contrato con ese número.'
          : `No se pudo crear el contrato: ${error.message}`
      )
      return
    }
    toast.success('Contrato creado')
    registrarActividad('Creó contrato', 'contratos', form.numero)
    router.push(`/contratos/${data.id}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle>Datos del contrato</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Número de contrato" required>
            <Input value={form.numero} onChange={(e) => set('numero', e.target.value)} required />
          </Field>
          <Field label="Estado">
            <Select value={form.estado} onChange={(e) => set('estado', e.target.value)}>
              <option value="borrador">Borrador</option>
              <option value="firmado">Firmado</option>
              <option value="activo">Activo</option>
              <option value="finalizado">Finalizado</option>
              <option value="cancelado">Cancelado</option>
            </Select>
          </Field>
          <Field label="Socio" required>
            <Select value={form.socio_id} onChange={(e) => set('socio_id', e.target.value)} required>
              <option value="">Seleccionar socio…</option>
              {socios.map((s) => (
                <option key={s.id} value={s.id}>
                  N° {String(s.nro_socio).padStart(4, '0')} · {s.nombre_completo}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Proyecto" required>
            <Select value={form.proyecto_id} onChange={(e) => set('proyecto_id', e.target.value)} required>
              <option value="">Seleccionar proyecto…</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha del contrato" required>
            <Input type="date" value={form.fecha} onChange={(e) => set('fecha', e.target.value)} required />
          </Field>
          <Field label="Campaña agrícola">
            <Input
              value={form.campania}
              onChange={(e) => set('campania', e.target.value)}
              placeholder="2026/2027"
            />
          </Field>
          <Field label="Fecha de vencimiento">
            <Input
              type="date"
              value={form.fecha_vencimiento}
              onChange={(e) => set('fecha_vencimiento', e.target.value)}
            />
          </Field>

          {form.socio_id && form.proyecto_id && (
            <div className="rounded-control border border-line bg-paper-sunken px-4 py-3 text-sm sm:col-span-2">
              {asignacion ? (
                <p className="text-ink-secondary">
                  Asignación vigente: <strong className="text-ink">{asignacion.hectareas ?? '—'} ha</strong> ·{' '}
                  <strong className="text-ink">{asignacion.plantas_entregadas ?? '—'} plantas</strong> · estado{' '}
                  <strong className="text-ink">{asignacion.estado_cultivo}</strong>.
                </p>
              ) : (
                <p className="text-ink-secondary">
                  Este socio aún no está asignado al proyecto. Puedes asignarlo desde la ficha del proyecto
                  antes de generar el contrato.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Link href="/contratos">
          <Button variant="ghost" type="button">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
          </Button>
        </Link>
        <Button type="submit" disabled={saving}>
          {saving ? (
            'Guardando…'
          ) : (
            <>
              <Save className="h-4 w-4" strokeWidth={1.5} /> Crear contrato
            </>
          )}
        </Button>
      </div>
    </form>
  )
}

export function ContratoAcciones({
  contrato,
  socio,
  proyecto,
  hectareas,
  plantas,
}: {
  contrato: { id: string; numero: string; estado: string; campania: string | null; fecha: string }
  socio: { nombre_completo: string; ci: string | null }
  proyecto: { nombre: string }
  hectareas: number
  plantas: number
}) {
  const router = useRouter()
  const [estado, setEstado] = useState(contrato.estado)

  async function actualizarEstado(nuevo: string) {
    setEstado(nuevo)
    const supabase = createClient()
    const { error } = await supabase
      .from('contratos')
      .update({
        estado: nuevo,
        fecha_firma: nuevo === 'firmado' ? new Date().toISOString() : undefined,
      })
      .eq('id', contrato.id)
    if (error) {
      toast.error(`No se pudo actualizar: ${error.message}`)
      setEstado(contrato.estado)
      return
    }
    toast.success('Estado del contrato actualizado')
    registrarActividad('Actualizó estado de contrato', 'contratos', `${contrato.numero} → ${nuevo}`)
    router.refresh()
  }

  function descargarPDF() {
    import('@/lib/utils/pdf').then(({ generateContratoPDF }) => {
      generateContratoPDF({
        numero: contrato.numero,
        socioNombre: socio.nombre_completo,
        socioCI: socio.ci ?? '—',
        proyecto: proyecto.nombre,
        hectareas,
        plantas,
        campania: contrato.campania ?? '—',
        fecha: contrato.fecha,
      })
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={estado}
        onChange={(e) => actualizarEstado(e.target.value)}
        className="h-9 w-auto"
        aria-label="Estado del contrato"
      >
        <option value="borrador">Borrador</option>
        <option value="firmado">Firmado</option>
        <option value="activo">Activo</option>
        <option value="finalizado">Finalizado</option>
        <option value="cancelado">Cancelado</option>
      </Select>
      <Button variant="outline" size="md" onClick={descargarPDF}>
        <FileText className="h-4 w-4" strokeWidth={1.5} /> Generar PDF
      </Button>
    </div>
  )
}
