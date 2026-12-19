'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { estadoBadge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatDate, formatNumber } from '@/lib/utils'

const ESTADOS = ['siembra', 'crecimiento', 'floracion', 'fructificacion', 'cosecha', 'finalizado']
const ESTADO_BADGE: Record<string, any> = {
  siembra: 'default',
  crecimiento: 'default',
  floracion: 'warning',
  fructificacion: 'warning',
  cosecha: 'success',
  finalizado: 'neutral',
}

export function AsignacionesProyecto({
  proyectoId,
  asignaciones,
  socios,
  tecnicos,
}: {
  proyectoId: string
  asignaciones: any[]
  socios: { id: string; nro_socio: number; nombre_completo: string; ci: string | null }[]
  tecnicos: { id: string; nombre: string }[]
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [form, setForm] = useState({
    socio_id: '',
    hectareas: '',
    plantas_entregadas: '',
    fecha_estimada_cosecha: '',
    tecnico_asignado: '',
    estado_cultivo: 'siembra',
  })

  const asignados = new Set(asignaciones.map((a) => a.socio_id))
  const disponibles = socios.filter((s) => !asignados.has(s.id))

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function asignar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.socio_id) {
      toast.error('Selecciona un socio')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.from('socios_proyectos').insert({
      socio_id: form.socio_id,
      proyecto_id: proyectoId,
      hectareas: form.hectareas === '' ? null : Number(form.hectareas),
      plantas_entregadas: form.plantas_entregadas === '' ? null : Number(form.plantas_entregadas),
      fecha_estimada_cosecha: form.fecha_estimada_cosecha || null,
      tecnico_asignado: form.tecnico_asignado || null,
      estado_cultivo: form.estado_cultivo,
    })
    setSaving(false)
    if (error) {
      toast.error(`No se pudo asignar: ${error.message}`)
      return
    }
    toast.success('Socio asignado al proyecto')
    registrarActividad('Asignó socio a proyecto', 'socios_proyectos', form.socio_id)
    setForm({
      socio_id: '',
      hectareas: '',
      plantas_entregadas: '',
      fecha_estimada_cosecha: '',
      tecnico_asignado: '',
      estado_cultivo: 'siembra',
    })
    router.refresh()
  }

  async function cambiarEstado(socioId: string, estado: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('socios_proyectos')
      .update({ estado_cultivo: estado })
      .eq('socio_id', socioId)
      .eq('proyecto_id', proyectoId)
    if (error) toast.error(`No se pudo actualizar: ${error.message}`)
    else {
      toast.success('Estado del cultivo actualizado')
      router.refresh()
    }
  }

  async function quitar(socioId: string) {
    setDeleting(socioId)
    const supabase = createClient()
    const { error } = await supabase
      .from('socios_proyectos')
      .delete()
      .eq('socio_id', socioId)
      .eq('proyecto_id', proyectoId)
    setDeleting(null)
    if (error) {
      toast.error(`No se pudo quitar la asignación: ${error.message}`)
      return
    }
    toast.success('Asignación eliminada')
    registrarActividad('Quitó socio de proyecto', 'socios_proyectos', socioId)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Asignar socio al proyecto</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={asignar} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Socio" required className="sm:col-span-2">
              <Select value={form.socio_id} onChange={(e) => set('socio_id', e.target.value)} required>
                <option value="">Seleccionar socio…</option>
                {disponibles.map((s) => (
                  <option key={s.id} value={s.id}>
                    N° {String(s.nro_socio).padStart(4, '0')} · {s.nombre_completo}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Hectáreas">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.hectareas}
                onChange={(e) => set('hectareas', e.target.value)}
                placeholder="0.00"
              />
            </Field>
            <Field label="Plantas entregadas">
              <Input
                type="number"
                min="0"
                value={form.plantas_entregadas}
                onChange={(e) => set('plantas_entregadas', e.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Cosecha estimada">
              <Input
                type="date"
                value={form.fecha_estimada_cosecha}
                onChange={(e) => set('fecha_estimada_cosecha', e.target.value)}
              />
            </Field>
            <Field label="Técnico asignado">
              <Select value={form.tecnico_asignado} onChange={(e) => set('tecnico_asignado', e.target.value)}>
                <option value="">Sin asignar</option>
                {tecnicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Estado del cultivo">
              <Select value={form.estado_cultivo} onChange={(e) => set('estado_cultivo', e.target.value)}>
                {ESTADOS.map((e) => (
                  <option key={e} value={e}>
                    {e.charAt(0).toUpperCase() + e.slice(1)}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button type="submit" disabled={saving || disponibles.length === 0} className="w-full">
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                {saving ? 'Asignando…' : disponibles.length === 0 ? 'Todos asignados' : 'Asignar socio'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Socios en el proyecto</CardTitle>
          <span className="num text-xs text-ink-muted">{asignaciones.length} asignaciones</span>
        </CardHeader>
        <CardContent className="p-0">
          {asignaciones.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              Aún no hay socios asignados a este proyecto.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Socio</th>
                    <th className="text-right">Hectáreas</th>
                    <th className="text-right">Plantas</th>
                    <th>Cosecha estimada</th>
                    <th>Técnico</th>
                    <th>Estado cultivo</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {asignaciones.map((a) => (
                    <tr key={a.socio_id}>
                      <td className="num text-ink-muted">
                        {String(a.socios?.nro_socio ?? '').padStart(4, '0')}
                      </td>
                      <td>
                        <p className="font-medium">{a.socios?.nombre_completo}</p>
                        <p className="num text-xs text-ink-muted">{a.socios?.ci ?? 'Sin CI'}</p>
                      </td>
                      <td className="num text-right">
                        {a.hectareas != null ? formatNumber(a.hectareas) : '—'}
                      </td>
                      <td className="num text-right">
                        {a.plantas_entregadas != null ? formatNumber(a.plantas_entregadas) : '—'}
                      </td>
                      <td className="num">{formatDate(a.fecha_estimada_cosecha)}</td>
                      <td>{a.profiles?.nombre ?? <span className="text-ink-muted">Sin asignar</span>}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <span className="hidden">{estadoBadge(a.estado_cultivo)}</span>
                          <select
                            value={a.estado_cultivo ?? 'siembra'}
                            onChange={(e) => cambiarEstado(a.socio_id, e.target.value)}
                            className="field-select h-8 w-auto py-1 text-xs"
                            aria-label="Estado del cultivo"
                          >
                            {ESTADOS.map((e) => (
                              <option key={e} value={e}>
                                {e.charAt(0).toUpperCase() + e.slice(1)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td>
                        <div className="flex justify-end">
                          {deleting === a.socio_id ? (
                            <div className="flex gap-1">
                              <Button variant="danger" size="sm" onClick={() => quitar(a.socio_id)}>
                                Sí
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setDeleting(null)}>
                                No
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleting(a.socio_id)}
                              aria-label="Quitar del proyecto"
                              title="Quitar del proyecto"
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
        </CardContent>
      </Card>
    </div>
  )
}
