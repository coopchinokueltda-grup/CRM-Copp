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
import { todayISO } from '@/lib/utils'

export function FinanciamientoForm({
  socios,
  preselectedSocio,
  sugeridoPagare,
}: {
  socios: { id: string; nro_socio: number; nombre_completo: string }[]
  preselectedSocio?: string
  sugeridoPagare: string
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const year = new Date().getFullYear()
  const [form, setForm] = useState({
    socio_id: preselectedSocio ?? '',
    monto_total: '',
    interes: '0',
    fecha_vencimiento: `${year + 1}-${todayISO().slice(5)}`,
    generar_pagare: true,
    pagare_numero: sugeridoPagare,
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const monto = Number(form.monto_total)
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

    const { data: fin, error } = await supabase
      .from('financiamientos')
      .insert({
        socio_id: form.socio_id,
        monto_total: monto,
        interes: Number(form.interes) || 0,
        saldo_pendiente: monto,
        fecha_vencimiento: form.fecha_vencimiento || null,
        estado: 'pendiente',
      })
      .select('id')
      .single()

    if (error) {
      setSaving(false)
      toast.error(`No se pudo crear el financiamiento: ${error.message}`)
      return
    }

    if (form.generar_pagare) {
      const { error: pagError } = await supabase.from('pagares').insert({
        numero: form.pagare_numero.trim(),
        financiamiento_id: fin.id,
        socio_id: form.socio_id,
        monto,
        saldo: monto,
        fecha_emision: todayISO(),
        fecha_vencimiento: form.fecha_vencimiento || null,
        estado: 'pendiente',
      })
      if (pagError) {
        toast.warning(`Financiamiento creado, pero el pagaré no: ${pagError.message}`)
      }
    }

    setSaving(false)
    toast.success('Financiamiento registrado')
    registrarActividad('Creó financiamiento', 'financiamientos', `Monto ${monto}`)
    router.push('/financiamiento')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl">
      <div className="card-base">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Datos del financiamiento</h2>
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
          <Field label="Monto total (Gs.)" required>
            <Input
              type="number"
              min="1"
              step="1"
              value={form.monto_total}
              onChange={(e) => set('monto_total', e.target.value)}
              placeholder="5000000"
              required
            />
          </Field>
          <Field label="Interés (%)">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.interes}
              onChange={(e) => set('interes', e.target.value)}
            />
          </Field>
          <Field label="Fecha de vencimiento" className="sm:col-span-2">
            <Input
              type="date"
              value={form.fecha_vencimiento}
              onChange={(e) => set('fecha_vencimiento', e.target.value)}
            />
          </Field>

          <div className="rounded-control border border-line bg-paper-sunken p-4 sm:col-span-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={form.generar_pagare}
                onChange={(e) => set('generar_pagare', e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Generar pagaré a la orden
            </label>
            {form.generar_pagare && (
              <div className="mt-3 max-w-xs">
                <Field label="Número de pagaré" required>
                  <Input
                    value={form.pagare_numero}
                    onChange={(e) => set('pagare_numero', e.target.value)}
                    required
                  />
                </Field>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Link href="/financiamiento">
          <Button variant="ghost" type="button">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
          </Button>
        </Link>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? 'Guardando…' : 'Registrar financiamiento'}
        </Button>
      </div>
    </form>
  )
}
