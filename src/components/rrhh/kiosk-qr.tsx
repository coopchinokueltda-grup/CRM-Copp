'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { QrCode, LogIn, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { todayISO } from '@/lib/utils'

function nowTime(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function KioskQR({
  terminales,
  empleados,
}: {
  terminales: { id: string; nombre: string; ubicacion: string | null; token: string }[]
  empleados: { id: string; codigo: string; nombre: string; turnos?: any }[]
}) {
  const router = useRouter()
  const [terminalId, setTerminalId] = useState(terminales[0]?.id ?? '')
  const [codigo, setCodigo] = useState('')
  const [busy, setBusy] = useState(false)
  const [resultado, setResultado] = useState<{ tipo: 'entrada' | 'salida'; mensaje: string; empleado: string; hora: string } | null>(null)

  const terminal = terminales.find((t) => t.id === terminalId)

  async function registrar(e: React.FormEvent) {
    e.preventDefault()
    if (!terminal) {
      toast.error('Selecciona una terminal activa')
      return
    }
    const emp = empleados.find(
      (x) => x.codigo.toLowerCase() === codigo.trim().toLowerCase()
    )
    if (!emp) {
      toast.error('No se encontró un empleado activo con ese código')
      return
    }
    setBusy(true)
    const supabase = createClient()
    const hoy = todayISO()
    const { data: existing } = await supabase
      .from('asistencia')
      .select('*')
      .eq('empleado_id', emp.id)
      .eq('fecha', hoy)
      .maybeSingle()

    const hora = nowTime()

    if (!existing?.check_in) {
      // validar token en servidor (terminal activa)
      const { data: term } = await supabase
        .from('qr_terminales')
        .select('id, activo, token')
        .eq('id', terminal.id)
        .eq('token', terminal.token)
        .eq('activo', true)
        .maybeSingle()
      if (!term) {
        setBusy(false)
        toast.error('La terminal no es válida o fue desactivada')
        return
      }

      let estado = 'Presente'
      let late = 0
      const turno = emp.turnos
      if (turno?.inicio) {
        const [h, m] = String(turno.inicio).split(':').map(Number)
        const sched = new Date()
        sched.setHours(h || 0, m || 0, 0, 0)
        const diff = Math.floor((new Date().getTime() - sched.getTime()) / 60000)
        if (diff > Number(turno.tolerancia_minutos ?? 0)) {
          estado = 'Tardanza'
          late = diff
        }
      }

      const { error } = await supabase.from('asistencia').upsert(
        {
          empleado_id: emp.id,
          fecha: hoy,
          check_in: hora,
          estado,
          metodo: 'QR Móvil',
          late_minutes: late,
          audit_note: `Terminal ${terminal.nombre}`,
        },
        { onConflict: 'empleado_id,fecha' }
      )
      setBusy(false)
      if (error) {
        toast.error(`No se pudo registrar: ${error.message}`)
        return
      }
      setResultado({
        tipo: 'entrada',
        empleado: emp.nombre,
        hora: hora.slice(0, 5),
        mensaje: estado === 'Tardanza' ? `Entrada con tardanza (${late} min)` : 'Entrada registrada',
      })
      registrarActividad('Asistencia por QR (entrada)', 'asistencia', `${emp.nombre} en ${terminal.nombre}`)
      setCodigo('')
      router.refresh()
      return
    }

    if (!existing.check_out) {
      const { error } = await supabase
        .from('asistencia')
        .update({ check_out: hora })
        .eq('id', existing.id)
      setBusy(false)
      if (error) {
        toast.error(`No se pudo registrar la salida: ${error.message}`)
        return
      }
      setResultado({
        tipo: 'salida',
        empleado: emp.nombre,
        hora: hora.slice(0, 5),
        mensaje: 'Salida registrada',
      })
      registrarActividad('Asistencia por QR (salida)', 'asistencia', `${emp.nombre} en ${terminal.nombre}`)
      setCodigo('')
      router.refresh()
      return
    }

    setBusy(false)
    toast.info(`${emp.nombre} ya completó su marcación de hoy.`)
  }

  return (
    <div className="card-base">
      <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
        <QrCode className="h-4 w-4 text-accent" strokeWidth={1.5} />
        <h3 className="text-sm font-medium">Terminal de marcación</h3>
      </div>
      <div className="grid gap-5 p-5 lg:grid-cols-2">
        <form onSubmit={registrar} className="space-y-4">
          <Field label="Terminal" required>
            <Select value={terminalId} onChange={(e) => setTerminalId(e.target.value)} required>
              {terminales.length === 0 && <option value="">Sin terminales activas</option>}
              {terminales.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                  {t.ubicacion ? ` · ${t.ubicacion}` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Código de empleado" required hint="El empleado ingresa su código o escanea su credencial.">
            <Input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="EMP-001"
              required
              autoFocus
            />
          </Field>
          <Button type="submit" disabled={busy || !terminal} className="w-full sm:w-auto">
            <LogIn className="h-4 w-4" strokeWidth={1.5} />
            {busy ? 'Validando…' : 'Registrar entrada / salida'}
          </Button>
        </form>

        <div className="flex flex-col justify-between gap-4 rounded-card border border-dashed border-line-strong bg-paper-sunken p-5">
          {terminal ? (
            <>
              <div>
                <p className="text-xs text-ink-muted">Token de la terminal</p>
                <p className="num mt-1 break-all text-sm font-medium">{terminal.token}</p>
                <p className="mt-2 text-xs text-ink-secondary">
                  {terminal.ubicacion ?? 'Sin ubicación'} · validación del lado del servidor activa.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <QrCode className="h-4 w-4" strokeWidth={1.5} />
                La terminal valida el token contra la base antes de marcar la asistencia.
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              Crea y activa una terminal en la tabla inferior para habilitar la marcación por QR.
            </p>
          )}

          {resultado && (
            <div className="rounded-control border border-accent/25 bg-accent-soft px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-medium text-accent">
                {resultado.tipo === 'entrada' ? (
                  <LogIn className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <LogOut className="h-4 w-4" strokeWidth={1.5} />
                )}
                {resultado.mensaje}
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                {resultado.empleado} · {resultado.hora}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
