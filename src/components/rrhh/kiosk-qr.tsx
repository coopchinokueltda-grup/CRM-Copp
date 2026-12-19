'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import { QrCode, LogIn, LogOut, Download, Printer, RefreshCw, Copy } from 'lucide-react'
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

function buildQrUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/asistencia/qr?qr=${encodeURIComponent(token)}`
}

export function KioskQR({
  terminales,
  empleados,
  initialToken,
}: {
  terminales: { id: string; nombre: string; ubicacion: string | null; token: string }[]
  empleados: { id: string; codigo: string; nombre: string; turnos?: any }[]
  initialToken?: string
}) {
  const router = useRouter()
  const [terminalId, setTerminalId] = useState(() => {
    if (initialToken) {
      const match = terminales.find((t) => t.token === initialToken)
      if (match) return match.id
    }
    return terminales[0]?.id ?? ''
  })
  const [codigo, setCodigo] = useState('')
  const [busy, setBusy] = useState(false)
  const [rotating, setRotating] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrError, setQrError] = useState('')
  const [resultado, setResultado] = useState<{ tipo: 'entrada' | 'salida'; mensaje: string; empleado: string; hora: string } | null>(null)

  const terminal = terminales.find((t) => t.id === terminalId)

  // Mantener seleccionada una terminal válida si cambia la lista o llega ?qr=<token>
  useEffect(() => {
    if (initialToken) {
      const match = terminales.find((t) => t.token === initialToken)
      if (match && match.id !== terminalId) {
        setTerminalId(match.id)
        return
      }
    }
    if (!terminalId || !terminales.some((t) => t.id === terminalId)) {
      setTerminalId(terminales[0]?.id ?? '')
    }
  }, [terminales, terminalId, initialToken])

  // Generar imagen QR escaneable en cliente para la terminal activa
  useEffect(() => {
    if (!terminal) {
      setQrDataUrl('')
      setQrError('')
      return
    }
    let active = true
    const qrUrl = buildQrUrl(terminal.token)
    setQrError('')
    QRCode.toDataURL(qrUrl, {
      width: 512,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch((err) => {
        if (active) {
          setQrDataUrl('')
          setQrError(err?.message ?? 'No se pudo generar el código QR')
        }
      })
    return () => {
      active = false
    }
  }, [terminal?.id, terminal?.token])

  async function descargarQr() {
    if (!terminal) return
    try {
      const url = await QRCode.toDataURL(buildQrUrl(terminal.token), {
        width: 1024,
        margin: 4,
        errorCorrectionLevel: 'H',
        color: { dark: '#000000', light: '#FFFFFF' },
      })
      const link = document.createElement('a')
      link.href = url
      link.download = `qr-${terminal.token}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      toast.success(`Código QR de "${terminal.nombre}" descargado.`)
    } catch {
      toast.error('No se pudo generar la descarga del código QR.')
    }
  }

  function imprimirQr() {
    if (!terminal || !qrDataUrl) return
    const win = window.open('', '_blank', 'width=600,height=720')
    if (!win) {
      toast.error('Permite las ventanas emergentes para imprimir el código QR.')
      return
    }
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    win.document.write(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>QR Terminal - ${esc(terminal.nombre)}</title>
    <style>
      body { font-family: system-ui, sans-serif; text-align: center; padding: 40px 24px; color: #111; }
      h1 { font-size: 24px; margin: 0 0 6px; }
      p { margin: 4px 0; color: #555; font-size: 14px; }
      img { width: 320px; height: 320px; margin: 24px auto; display: block; border: 1px solid #ddd; border-radius: 12px; padding: 12px; }
      .token { font-family: monospace; font-size: 13px; background: #f4f4f5; display: inline-block; padding: 6px 12px; border-radius: 6px; margin-top: 8px; }
    </style>
  </head>
  <body>
    <h1>${esc(terminal.nombre)}</h1>
    <p>${esc(terminal.ubicacion ?? 'Control de asistencia')}</p>
    <img src="${qrDataUrl}" alt="Código QR de ${esc(terminal.nombre)}" />
    <p>Escanea este código con tu teléfono para registrar entrada o salida.</p>
    <div class="token">${esc(terminal.token)}</div>
    <script>window.onload = () => { window.print(); }</script>
  </body>
</html>`)
    win.document.close()
  }

  async function copiarEnlace() {
    if (!terminal) return
    try {
      await navigator.clipboard.writeText(buildQrUrl(terminal.token))
      toast.success('Enlace de la terminal copiado al portapapeles.')
    } catch {
      toast.error('No se pudo copiar el enlace.')
    }
  }

  async function rotarToken() {
    if (!terminal || rotating) return
    setRotating(true)
    const nuevoToken = `TRM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    const supabase = createClient()
    const { error } = await supabase
      .from('qr_terminales')
      .update({ token: nuevoToken })
      .eq('id', terminal.id)
    setRotating(false)
    if (error) {
      toast.error(`No se pudo rotar el token: ${error.message}`)
      return
    }
    toast.success('Token rotado. Se generó un nuevo código QR.')
    registrarActividad('Rotó token de terminal QR', 'qr_terminales', terminal.nombre)
    router.refresh()
  }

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
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-card border border-line bg-white p-2">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`Código QR de la terminal ${terminal.nombre}`}
                      className="h-full w-full object-contain"
                    />
                  ) : qrError ? (
                    <p className="px-2 text-center text-xs text-danger">{qrError}</p>
                  ) : (
                    <p className="text-xs text-ink-muted">Generando QR…</p>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                  <div>
                    <p className="text-xs text-ink-muted">Token de la terminal</p>
                    <p className="num mt-0.5 break-all text-sm font-medium">{terminal.token}</p>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {terminal.ubicacion ?? 'Sin ubicación'} · validación del lado del servidor activa.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
                    <Button type="button" variant="outline" size="sm" onClick={descargarQr} disabled={!qrDataUrl}>
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Descargar PNG
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={imprimirQr} disabled={!qrDataUrl}>
                      <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Imprimir
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={copiarEnlace}>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Copiar enlace
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={rotarToken} disabled={rotating}>
                      <RefreshCw className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                      {rotating ? 'Rotando…' : 'Rotar token'}
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                Escanea el código para abrir esta terminal directamente, o ingresa el código de empleado.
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
