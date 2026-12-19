'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bell, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input, Select, Textarea } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import { cn, formatDate, MONTHS_ES, todayISO } from '@/lib/utils'

export interface CalendarioEvento {
  id: string
  contribuyente_id: string
  titulo: string
  descripcion?: string | null
  fecha: string
  tipo: string
  notificar_dias_antes?: number | null
  contribuyentes?: { razon_social?: string } | null
}

const MONTHS = MONTHS_ES
const DAYS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa']

const TIPOS = [
  { value: 'vencimiento', label: 'Vencimiento' },
  { value: 'presentacion', label: 'Presentación' },
  { value: 'recordatorio', label: 'Recordatorio' },
]

function diffFromToday(fecha: string): number | null {
  if (!fecha) return null
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const target = new Date(`${fecha}T00:00:00`)
  if (isNaN(target.getTime())) return null
  return Math.round((target.getTime() - hoy.getTime()) / 86400000)
}

export function CalendarioPanel({
  eventos: eventosIniciales,
  contribuyentes,
}: {
  eventos: CalendarioEvento[]
  contribuyentes: { id: string; razon_social: string }[]
}) {
  const [eventos, setEventos] = useState<CalendarioEvento[]>(eventosIniciales)
  const [filtroContrib, setFiltroContrib] = useState('')
  const now = new Date()
  const [mes, setMes] = useState(now.getMonth())
  const [anio, setAnio] = useState(now.getFullYear())
  const [selectedDate, setSelectedDate] = useState<string>(todayISO())
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<CalendarioEvento | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!modalOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) setModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOpen, saving])
  const [form, setForm] = useState({
    contribuyente_id: contribuyentes[0]?.id ?? '',
    titulo: '',
    descripcion: '',
    fecha: todayISO(),
    tipo: 'recordatorio',
    notificar_dias_antes: 3,
  })

  const visibles = useMemo(
    () => eventos.filter((e) => !filtroContrib || e.contribuyente_id === filtroContrib),
    [eventos, filtroContrib]
  )

  const porFecha = useMemo(() => {
    const map: Record<string, CalendarioEvento[]> = {}
    visibles.forEach((e) => {
      if (!map[e.fecha]) map[e.fecha] = []
      map[e.fecha].push(e)
    })
    return map
  }, [visibles])

  const proximos = useMemo(
    () =>
      visibles
        .filter((e) => {
          const diff = diffFromToday(e.fecha)
          return diff !== null && diff >= 0 && diff <= (e.notificar_dias_antes ?? 3)
        })
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [visibles]
  )

  const eventosDia = (porFecha[selectedDate] ?? []).slice().sort((a, b) => a.titulo.localeCompare(b.titulo))

  const primerDia = new Date(anio, mes, 1).getDay()
  const diasDelMes = new Date(anio, mes + 1, 0).getDate()
  const celdas: (number | null)[] = [
    ...Array.from({ length: primerDia }, () => null),
    ...Array.from({ length: diasDelMes }, (_, i) => i + 1),
  ]

  function irMes(delta: number) {
    if (delta < 0) {
      if (mes === 0) {
        setMes(11)
        setAnio((a) => a - 1)
      } else setMes((m) => m - 1)
    } else {
      if (mes === 11) {
        setMes(0)
        setAnio((a) => a + 1)
      } else setMes((m) => m + 1)
    }
  }

  function abrirNuevo(fecha?: string) {
    const fechaBase = fecha || selectedDate || todayISO()
    setForm({
      contribuyente_id: filtroContrib || contribuyentes[0]?.id || '',
      titulo: '',
      descripcion: '',
      fecha: fechaBase,
      tipo: 'recordatorio',
      notificar_dias_antes: 3,
    })
    setModalOpen(true)
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.contribuyente_id) {
      toast.error('Selecciona un contribuyente')
      return
    }
    if (!form.titulo.trim()) {
      toast.error('Ingresa un título para el evento')
      return
    }
    if (!form.fecha) {
      toast.error('Selecciona una fecha')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('calendario_eventos')
      .insert({
        contribuyente_id: form.contribuyente_id,
        titulo: form.titulo.trim(),
        descripcion: form.descripcion.trim() || null,
        fecha: form.fecha,
        tipo: form.tipo,
        notificar_dias_antes: Number(form.notificar_dias_antes) || 0,
      })
      .select('*, contribuyentes(razon_social)')
      .single()
    setSaving(false)
    if (error) {
      toast.error(`No se pudo guardar el evento: ${traducirErrorSupabase(error)}`)
      return
    }
    setEventos((prev) => [...prev, data as CalendarioEvento])
    setSelectedDate(form.fecha)
    setModalOpen(false)
    toast.success('Evento registrado')
    registrarActividad('Registró evento de calendario', 'calendario_eventos', `${form.titulo} · ${form.fecha}`)
  }

  function eliminar(ev: CalendarioEvento) {
    setPendingDelete(ev)
  }

  async function confirmarEliminar() {
    if (!pendingDelete) return
    setDeleting(true)
    const supabase = createClient()
    const { error } = await supabase.from('calendario_eventos').delete().eq('id', pendingDelete.id)
    setDeleting(false)
    if (error) {
      toast.error(`No se pudo eliminar: ${traducirErrorSupabase(error)}`)
      return
    }
    const deleted = pendingDelete
    setPendingDelete(null)
    setEventos((prev) => prev.filter((e) => e.id !== deleted.id))
    toast.success('Evento eliminado')
    registrarActividad('Eliminó evento de calendario', 'calendario_eventos', deleted.titulo)
  }

  const tipoColor: Record<string, string> = {
    vencimiento: 'bg-danger-soft text-danger',
    presentacion: 'bg-accent-soft text-accent',
    recordatorio: 'bg-paper-sunken text-ink-secondary',
  }

  return (
    <div className="flex flex-col gap-5">
      {proximos.length > 0 && (
        <div className="card-base flex flex-col gap-2 border-accent/25 bg-accent-soft/40 p-4">
          <div className="flex items-center gap-2 text-[13px] font-medium text-accent">
            <Bell className="h-4 w-4" strokeWidth={1.5} />
            {proximos.length} evento{proximos.length !== 1 ? 's' : ''} próximo{proximos.length !== 1 ? 's' : ''}
          </div>
          <div className="flex flex-wrap gap-2">
            {proximos.map((ev) => {
              const diff = diffFromToday(ev.fecha)
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedDate(ev.fecha)}
                  className="rounded-control border border-line bg-paper-raised px-2.5 py-1.5 text-left text-[12px] text-ink transition-colors hover:border-accent/40"
                >
                  <span className="font-medium">{ev.titulo}</span>
                  <span className="ml-2 text-ink-muted">
                    {formatDate(ev.fecha)} · {diff === 0 ? 'hoy' : `en ${diff} día${diff === 1 ? '' : 's'}`}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => irMes(-1)} aria-label="Mes anterior">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <span className="min-w-[150px] text-center text-sm font-medium text-ink">
            {MONTHS[mes]} {anio}
          </span>
          <Button variant="outline" size="icon" onClick={() => irMes(1)} aria-label="Mes siguiente">
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const hoy = new Date()
              setMes(hoy.getMonth())
              setAnio(hoy.getFullYear())
              setSelectedDate(todayISO())
            }}
          >
            Hoy
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={filtroContrib}
            onChange={(e) => setFiltroContrib(e.target.value)}
            className="h-9 w-56"
            aria-label="Filtrar por contribuyente"
          >
            <option value="">Todos los contribuyentes</option>
            {contribuyentes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.razon_social}
              </option>
            ))}
          </Select>
          <Button onClick={() => abrirNuevo(selectedDate)} disabled={contribuyentes.length === 0}>
            <Plus className="h-4 w-4" strokeWidth={1.5} /> Nuevo evento
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="card-base overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-paper-sunken/60">
            {DAYS.map((d) => (
              <div key={d} className="px-2 py-2 text-center text-[11px] font-medium text-ink-muted">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {celdas.map((dia, idx) => {
              if (dia === null) {
                return <div key={`v-${idx}`} className="min-h-[92px] border-b border-r border-line/60 bg-paper-sunken/20" />
              }
              const fecha = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
              const evs = porFecha[fecha] ?? []
              const esHoy = fecha === todayISO()
              const seleccionado = fecha === selectedDate
              return (
                <button
                  key={fecha}
                  type="button"
                  onClick={() => setSelectedDate(fecha)}
                  onDoubleClick={() => abrirNuevo(fecha)}
                  className={cn(
                    'flex min-h-[92px] flex-col gap-1 border-b border-r border-line/60 p-1.5 text-left align-top transition-colors hover:bg-paper-sunken/50',
                    seleccionado && 'bg-accent-soft/40 ring-1 ring-inset ring-accent/40'
                  )}
                >
                  <span
                    className={cn(
                      'num inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px]',
                      esHoy ? 'bg-accent font-medium text-white' : 'text-ink-secondary'
                    )}
                  >
                    {dia}
                  </span>
                  <div className="flex w-full flex-col gap-0.5">
                    {evs.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className={cn(
                          'truncate rounded px-1 py-0.5 text-[11px] leading-tight',
                          tipoColor[ev.tipo] ?? 'bg-paper-sunken text-ink-secondary'
                        )}
                      >
                        {ev.titulo}
                      </span>
                    ))}
                    {evs.length > 3 && (
                      <span className="px-1 text-[10px] text-ink-muted">+{evs.length - 3} más</span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="card-base flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">{formatDate(selectedDate)}</h3>
              <p className="text-[12px] text-ink-muted">
                {eventosDia.length} evento{eventosDia.length !== 1 ? 's' : ''}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => abrirNuevo(selectedDate)} disabled={contribuyentes.length === 0}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} /> Agregar
            </Button>
          </div>
          {eventosDia.length === 0 ? (
            <p className="rounded-control bg-paper-sunken/50 px-3 py-6 text-center text-[13px] text-ink-muted">
              Sin eventos para esta fecha. Doble clic en un día del calendario para crear uno.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {eventosDia.map((ev) => (
                <li key={ev.id} className="rounded-control border border-line p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-ink">{ev.titulo}</p>
                      <p className="text-[11px] text-ink-muted">
                        {TIPOS.find((t) => t.value === ev.tipo)?.label ?? ev.tipo}
                        {ev.contribuyentes?.razon_social ? ` · ${ev.contribuyentes.razon_social}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => eliminar(ev)}
                      className="rounded-control p-1 text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
                      aria-label={`Eliminar ${ev.titulo}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                  {ev.descripcion && <p className="mt-1.5 text-[12px] leading-relaxed text-ink-secondary">{ev.descripcion}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 py-8"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={guardar} className="card-base w-full max-w-md p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-ink">Nuevo evento</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-control p-1 text-ink-muted hover:bg-paper-sunken hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="field-label">
                  Contribuyente <span className="text-danger">*</span>
                </span>
                <Select
                  value={form.contribuyente_id}
                  onChange={(e) => setForm({ ...form, contribuyente_id: e.target.value })}
                  required
                >
                  {contribuyentes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razon_social}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">
                  Título <span className="text-danger">*</span>
                </span>
                <Input
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  placeholder="Ej. Vencimiento IVA"
                  required
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="field-label">Fecha</span>
                  <Input
                    type="date"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    required
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="field-label">Tipo</span>
                  <Select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                    {TIPOS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="field-label">Avisar días antes</span>
                <Input
                  type="number"
                  min={0}
                  value={form.notificar_dias_antes}
                  onChange={(e) => setForm({ ...form, notificar_dias_antes: Number(e.target.value) })}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">Descripción</span>
                <Textarea
                  value={form.descripcion}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                  placeholder="Detalle opcional del evento"
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar evento'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Eliminar evento"
        description={
          <>
            ¿Eliminar el evento <strong>{pendingDelete?.titulo}</strong>? Esta acción no se puede deshacer.
          </>
        }
        confirmLabel="Eliminar evento"
        variant="danger"
        loading={deleting}
        onConfirm={confirmarEliminar}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
