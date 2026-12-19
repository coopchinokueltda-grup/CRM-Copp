'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { estadoBadge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatDate, todayISO } from '@/lib/utils'

const TIPOS = ['Vacaciones', 'Licencia médica', 'Permiso personal', 'Capacitación', 'Maternidad / Paternidad', 'Otro']

function fechasEntre(inicio: string, fin: string): string[] {
  const out: string[] = []
  const start = new Date(inicio + 'T00:00:00')
  const end = new Date(fin + 'T00:00:00')
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return out
  const cur = new Date(start)
  while (cur <= end && out.length < 60) {
    const pad = (n: number) => String(n).padStart(2, '0')
    out.push(`${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`)
    cur.setDate(cur.getDate() + 1)
  }
  return out
}

export function PermisosPanel({
  solicitudes,
  empleados,
  revisorNombre,
}: {
  solicitudes: any[]
  empleados: { id: string; codigo: string; nombre: string }[]
  revisorNombre: string
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [form, setForm] = useState({
    empleado_id: '',
    tipo: TIPOS[0],
    fecha_inicio: todayISO(),
    fecha_fin: todayISO(),
    motivo: '',
  })

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    if (!form.empleado_id) {
      toast.error('Selecciona un empleado')
      return
    }
    if (form.fecha_fin < form.fecha_inicio) {
      toast.error('La fecha de fin no puede ser anterior al inicio')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.from('solicitudes_permiso').insert({
      empleado_id: form.empleado_id,
      tipo: form.tipo,
      fecha_inicio: form.fecha_inicio,
      fecha_fin: form.fecha_fin,
      motivo: form.motivo.trim() || null,
      estado: 'Pendiente',
    })
    setSaving(false)
    if (error) {
      toast.error(`No se pudo registrar la solicitud: ${error.message}`)
      return
    }
    toast.success('Solicitud registrada')
    registrarActividad('Creó solicitud de permiso', 'solicitudes_permiso', form.tipo)
    setForm({ ...form, motivo: '', empleado_id: '' })
    router.refresh()
  }

  async function resolver(solicitud: any, nuevoEstado: 'Aprobada' | 'Rechazada') {
    setBusyId(solicitud.id)
    const supabase = createClient()
    const { error } = await supabase
      .from('solicitudes_permiso')
      .update({ estado: nuevoEstado, revisado_por: revisorNombre })
      .eq('id', solicitud.id)
    if (error) {
      setBusyId(null)
      toast.error(`No se pudo actualizar: ${error.message}`)
      return
    }

    // Al aprobar, bloquear los días como Permiso en la asistencia
    if (nuevoEstado === 'Aprobada') {
      const fechas = fechasEntre(solicitud.fecha_inicio, solicitud.fecha_fin)
      if (fechas.length > 0) {
        const rows = fechas.map((fecha) => ({
          empleado_id: solicitud.empleado_id,
          fecha,
          estado: 'Permiso',
          metodo: 'Sistema',
          audit_note: `Permiso aprobado: ${solicitud.tipo}`,
        }))
        const { error: asistError } = await supabase
          .from('asistencia')
          .upsert(rows, { onConflict: 'empleado_id,fecha' })
        if (asistError) {
          toast.warning(`Permiso aprobado, pero no se marcó asistencia: ${asistError.message}`)
        }
      }
    }

    setBusyId(null)
    toast.success(nuevoEstado === 'Aprobada' ? 'Permiso aprobado' : 'Permiso rechazado')
    registrarActividad(
      nuevoEstado === 'Aprobada' ? 'Aprobó permiso' : 'Rechazó permiso',
      'solicitudes_permiso',
      solicitud.empleados?.nombre
    )
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Nueva solicitud de permiso</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={crear} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Empleado" required className="lg:col-span-2">
              <Select value={form.empleado_id} onChange={(e) => set('empleado_id', e.target.value)} required>
                <option value="">Seleccionar empleado…</option>
                {empleados.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.codigo} · {e.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tipo de permiso" required>
              <Select value={form.tipo} onChange={(e) => set('tipo', e.target.value)}>
                {TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Desde" required>
              <Input type="date" value={form.fecha_inicio} onChange={(e) => set('fecha_inicio', e.target.value)} required />
            </Field>
            <Field label="Hasta" required>
              <Input type="date" value={form.fecha_fin} onChange={(e) => set('fecha_fin', e.target.value)} required />
            </Field>
            <Field label="Motivo" className="sm:col-span-2 lg:col-span-4">
              <Textarea
                value={form.motivo}
                onChange={(e) => set('motivo', e.target.value)}
                className="min-h-[44px]"
                placeholder="Detalle breve del motivo"
              />
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={saving} className="w-full">
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                {saving ? 'Guardando…' : 'Solicitar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Solicitudes</CardTitle>
          <span className="num text-xs text-ink-muted">{solicitudes.length} registros</span>
        </CardHeader>
        <CardContent className="p-0">
          {solicitudes.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              Todavía no hay solicitudes de permiso.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {solicitudes.map((s) => (
                <li key={s.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{s.empleados?.nombre ?? 'Empleado'}</p>
                      <span className="text-xs text-ink-muted">{s.empleados?.codigo}</span>
                      {estadoBadge(s.estado)}
                    </div>
                    <p className="mt-1 text-sm text-ink-secondary">
                      {s.tipo} · <span className="num">{formatDate(s.fecha_inicio)}</span> al{' '}
                      <span className="num">{formatDate(s.fecha_fin)}</span>
                    </p>
                    {s.motivo && <p className="mt-1 text-xs text-ink-muted">{s.motivo}</p>}
                    {s.revisado_por && (
                      <p className="mt-1 text-xs text-ink-muted">Revisado por {s.revisado_por}</p>
                    )}
                  </div>
                  {s.estado === 'Pendiente' && (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button size="sm" disabled={busyId === s.id} onClick={() => resolver(s, 'Aprobada')}>
                        <Check className="h-4 w-4" strokeWidth={1.5} /> Aprobar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === s.id}
                        onClick={() => resolver(s, 'Rechazada')}
                      >
                        <X className="h-4 w-4" strokeWidth={1.5} /> Rechazar
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
