'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { LogIn, LogOut, QrCode, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { estadoBadge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatLabel } from '@/lib/utils'

function nowTime(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function lateMinutes(turnoInicio: string | null | undefined, tolerancia: number):
  | { late: false }
  | { late: true; minutes: number } {
  if (!turnoInicio) return { late: false }
  const [h, m] = turnoInicio.split(':').map(Number)
  const now = new Date()
  const scheduled = new Date()
  scheduled.setHours(h || 0, m || 0, 0, 0)
  const diff = Math.floor((now.getTime() - scheduled.getTime()) / 60000)
  if (diff > (tolerancia ?? 0)) return { late: true, minutes: diff }
  return { late: false }
}

const ESTADOS: { value: 'Presente' | 'Tardanza' | 'Permiso' | 'Ausente'; label: string }[] = [
  { value: 'Presente', label: 'Presente' },
  { value: 'Tardanza', label: 'Tardanza' },
  { value: 'Permiso', label: 'Permiso' },
  { value: 'Ausente', label: 'Ausente' },
]

export function AsistenciaPanel({
  fecha,
  empleados,
  registros,
}: {
  fecha: string
  empleados: any[]
  registros: any[]
}) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)

  const byEmpleado = useMemo(() => {
    const map: Record<string, any> = {}
    registros.forEach((r) => {
      map[r.empleado_id] = r
    })
    return map
  }, [registros])

  const stats = useMemo(() => {
    const values = Object.values(byEmpleado)
    return {
      presentes: values.filter((r) => r.estado === 'Presente').length,
      tardanzas: values.filter((r) => r.estado === 'Tardanza').length,
      permisos: values.filter((r) => r.estado === 'Permiso').length,
      ausentes: values.filter((r) => r.estado === 'Ausente').length,
      sinRegistro: empleados.filter((e) => !byEmpleado[e.id]).length,
    }
  }, [byEmpleado, empleados])

  async function upsertRegistro(empleado: any, data: Record<string, any>, mensaje: string) {
    setBusyId(empleado.id)
    const supabase = createClient()
    const existing = byEmpleado[empleado.id]
    const payload = {
      empleado_id: empleado.id,
      fecha,
      metodo: 'Manual',
      ...data,
    }
    const { error } = await supabase
      .from('asistencia')
      .upsert(payload, { onConflict: 'empleado_id,fecha' })
    setBusyId(null)
    if (error) {
      toast.error(`No se pudo registrar: ${error.message}`)
      return
    }
    toast.success(`${empleado.nombre}: ${mensaje}`)
    registrarActividad('Registró asistencia', 'asistencia', `${empleado.nombre} · ${fecha}`)
    router.refresh()
  }

  function marcarEntrada(empleado: any) {
    const turno = empleado.turnos
    const late = lateMinutes(turno?.inicio, Number(turno?.tolerancia_minutos ?? 0))
    const hora = nowTime()
    if (late.late) {
      upsertRegistro(
        empleado,
        { check_in: hora, estado: 'Tardanza', late_minutes: late.minutes },
        `entrada con tardanza (${late.minutes} min)`
      )
    } else {
      upsertRegistro(
        empleado,
        { check_in: hora, estado: 'Presente', late_minutes: 0 },
        'entrada registrada'
      )
    }
  }

  function marcarSalida(empleado: any) {
    const existing = byEmpleado[empleado.id]
    if (!existing?.check_in) {
      toast.error('Primero registra la entrada del empleado.')
      return
    }
    upsertRegistro(empleado, { check_out: nowTime() }, 'salida registrada')
  }

  function marcarEstado(empleado: any, estado: string) {
    upsertRegistro(empleado, { estado }, `marcado como ${estado.toLowerCase()}`)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card-base flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <label htmlFor="fecha-asistencia" className="text-[13px] font-medium text-ink-secondary">
            Fecha
          </label>
          <input
            id="fecha-asistencia"
            type="date"
            value={fecha}
            onChange={(e) => router.push(`/asistencia?fecha=${e.target.value}`)}
            className="field-input h-9 w-auto"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
          <span>
            <strong className="num text-ink">{stats.presentes}</strong> presentes
          </span>
          <span>
            <strong className="num text-ink">{stats.tardanzas}</strong> tardanzas
          </span>
          <span>
            <strong className="num text-ink">{stats.permisos}</strong> permisos
          </span>
          <span>
            <strong className="num text-ink">{stats.ausentes}</strong> ausentes
          </span>
          <span>
            <strong className="num text-ink">{stats.sinRegistro}</strong> sin registro
          </span>
          <Link href="/asistencia/qr" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
            <QrCode className="h-3.5 w-3.5" strokeWidth={1.5} /> Terminal QR
          </Link>
        </div>
      </div>

      <div className="card-base overflow-hidden">
        {empleados.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-muted">
            No hay empleados activos. Agrégalos desde la sección Empleados.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Empleado</th>
                  <th>Turno</th>
                  <th>Estado</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Origen</th>
                  <th className="text-right">Marcación</th>
                </tr>
              </thead>
              <tbody>
                {empleados.map((emp) => {
                  const reg = byEmpleado[emp.id]
                  const busy = busyId === emp.id
                  return (
                    <tr key={emp.id}>
                      <td className="num text-ink-secondary">{emp.codigo}</td>
                      <td>
                        <p className="font-medium">{emp.nombre}</p>
                        <p className="text-xs text-ink-muted">{emp.departamento}</p>
                      </td>
                      <td className="text-xs text-ink-secondary">
                        {emp.turnos ? (
                          <>
                            {emp.turnos.nombre}
                            <br />
                            <span className="num">
                              {String(emp.turnos.inicio).slice(0, 5)}–{String(emp.turnos.fin).slice(0, 5)}
                            </span>
                          </>
                        ) : (
                          'Sin turno'
                        )}
                      </td>
                      <td>
                        {reg ? (
                          <div className="flex flex-col gap-0.5">
                            {estadoBadge(reg.estado)}
                            {reg.late_minutes ? (
                              <span className="num text-[11px] text-warning">+{reg.late_minutes} min</span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-ink-muted">Sin registro</span>
                        )}
                      </td>
                      <td className="num">{reg?.check_in ? String(reg.check_in).slice(0, 5) : '—'}</td>
                      <td className="num">{reg?.check_out ? String(reg.check_out).slice(0, 5) : '—'}</td>
                      <td className="text-xs text-ink-secondary">{reg?.metodo ?? '—'}</td>
                      <td>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => marcarEntrada(emp)}>
                            <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} /> Entrada
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || !reg?.check_in || Boolean(reg?.check_out)}
                            onClick={() => marcarSalida(emp)}
                          >
                            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} /> Salida
                          </Button>
                          <select
                            value={reg?.estado ?? ''}
                            disabled={busy}
                            onChange={(e) => marcarEstado(emp, e.target.value)}
                            className="field-select h-8 w-auto py-1 text-xs"
                            aria-label={`Estado de ${emp.nombre}`}
                          >
                            <option value="">Estado…</option>
                            {ESTADOS.map((es) => (
                              <option key={es.value} value={es.value}>
                                {es.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          La entrada automática compara la hora actual con el inicio del turno y su tolerancia.
        </div>
      </div>

      {Object.keys(byEmpleado).length > 0 && (
        <div className="card-base overflow-hidden">
          <div className="border-b border-line px-4 py-3">
            <h3 className="text-sm font-medium">Detalle de registros del día</h3>
          </div>
          <ul className="divide-y divide-line">
            {empleados
              .filter((e) => byEmpleado[e.id])
              .map((e) => {
                const r = byEmpleado[e.id]
                return (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                    <span>
                      <span className="num mr-2 text-xs text-ink-muted">{e.codigo}</span>
                      {e.nombre}
                    </span>
                    <span className="text-xs text-ink-secondary">
                      {formatLabel(r.estado)}
                      {r.audit_note ? ` · ${r.audit_note}` : ''}
                    </span>
                  </li>
                )
              })}
          </ul>
        </div>
      )}
    </div>
  )
}
