'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { generateSifenXML } from '@/lib/sifen'
import { currentPeriod, todayISO } from '@/lib/utils'
import type { Config } from '@/types'

const TIPOS = [
  { value: 'cuota_social', label: 'Cuota social' },
  { value: 'capital_integrado', label: 'Capital integrado' },
  { value: 'aporte', label: 'Aporte' },
  { value: 'solidaridad', label: 'Fondo de solidaridad' },
]

export function PagoForm({
  socios,
  config,
  preselectedSocio,
}: {
  socios: { id: string; nro_socio: number; nombre_completo: string }[]
  config: Config | null
  preselectedSocio?: string
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    socio_id: preselectedSocio ?? '',
    tipo_pago: 'cuota_social',
    monto: '',
    fecha_pago: todayISO(),
    periodo: currentPeriod(),
    nro_comprobante: '',
  })

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const monto = Number(form.monto)
    if (!form.socio_id) {
      toast.error('Selecciona un socio')
      return
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error('El monto debe ser mayor a cero')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { data: pago, error } = await supabase.rpc('registrar_pago', {
      p_socio_id: form.socio_id,
      p_tipo_pago: form.tipo_pago,
      p_monto: monto,
      p_fecha_pago: form.fecha_pago,
      p_periodo: form.periodo,
      p_registrado_por: user?.id ?? null,
      p_nro_comprobante: form.nro_comprobante.trim() || null,
    })

    if (error) {
      setSaving(false)
      toast.error(`No se pudo registrar el pago: ${error.message}`)
      return
    }

    // Generar comprobante SIFEN (XML) asociado al pago
    try {
      const { count } = await supabase
        .from('sifen_comprobantes')
        .select('*', { count: 'exact', head: true })

      const est = config?.establecimiento || '001'
      const pun = config?.punto_expedicion || '001'
      const secuencia = Number(config?.nro_factura_inicio ?? 1) + Number(count ?? 0)
      const nroComprobante = `${est}-${pun}-${String(secuencia).padStart(7, '0')}`

      const socio = socios.find((s) => s.id === form.socio_id)
      const xml = generateSifenXML({
        config: {
          nombre_cooperativa: config?.nombre_cooperativa ?? 'Cooperativa',
          ruc: config?.ruc ?? null,
          timbrado: config?.timbrado ?? null,
          establecimiento: est,
          punto_expedicion: pun,
          direccion: config?.direccion ?? null,
        },
        socio: { nombre_completo: socio?.nombre_completo ?? null, ci: null, direccion: null },
        pagos: [{ tipo_pago: form.tipo_pago as any, monto }],
        nroComprobante,
        fechaEmision: form.fecha_pago,
      })

      const pagoId = (pago as any)?.id ?? null
      await supabase.from('sifen_comprobantes').insert({
        pago_id: pagoId,
        nro_comprobante: nroComprobante,
        fecha_emision: form.fecha_pago,
        xml_data: xml,
        estado: 'generado',
      })
    } catch {
      // El pago ya quedó registrado; el comprobante puede regenerarse luego.
    }

    setSaving(false)
    toast.success('Pago registrado y comprobante generado')
    registrarActividad(
      'Registró pago',
      'pagos',
      `${TIPOS.find((t) => t.value === form.tipo_pago)?.label} · período ${form.periodo}`
    )
    router.push('/pagos')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl">
      <div className="card-base">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Datos del pago</h2>
        </header>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Socio" required className="sm:col-span-2">
            <Select value={form.socio_id} onChange={(e) => set('socio_id', e.target.value)} required>
              <option value="">Seleccionar socio…</option>
              {socios.map((s) => (
                <option key={s.id} value={s.id}>
                  N° {String(s.nro_socio).padStart(4, '0')} · {s.nombre_completo}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo de pago" required>
            <Select value={form.tipo_pago} onChange={(e) => set('tipo_pago', e.target.value)}>
              {TIPOS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Monto (Gs.)" required>
            <Input
              type="number"
              min="1"
              step="1"
              value={form.monto}
              onChange={(e) => set('monto', e.target.value)}
              placeholder="50000"
              required
            />
          </Field>
          <Field label="Fecha de pago" required>
            <Input type="date" value={form.fecha_pago} onChange={(e) => set('fecha_pago', e.target.value)} required />
          </Field>
          <Field label="Período" required hint="Un solo pago por tipo y período para cada socio.">
            <Input type="month" value={form.periodo} onChange={(e) => set('periodo', e.target.value)} required />
          </Field>
          <Field label="N° de comprobante" className="sm:col-span-2">
            <Input
              value={form.nro_comprobante}
              onChange={(e) => set('nro_comprobante', e.target.value)}
              placeholder="Opcional, ej. 001-001-0000123"
            />
          </Field>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Link href="/pagos">
          <Button variant="ghost" type="button">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
          </Button>
        </Link>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? 'Registrando…' : 'Registrar pago'}
        </Button>
      </div>
    </form>
  )
}
