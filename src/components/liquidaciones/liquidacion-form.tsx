'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Calculator, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import { formatDate, formatGs, formatNumber } from '@/lib/utils'

interface CosechaOption {
  id: string
  socio_id: string
  fecha: string
  kg_entregados: number
  precio_kg: number
  total_bruto: number
  calidad: string | null
  liquidada: boolean
}

interface Preview {
  total_bruto: number
  descuento_importe: number
  produccion_neta: number
  deuda_anterior: number
  importe_amortizado: number
  importe_recibido: number
  deuda_restante: number
}

export function LiquidacionForm({
  socios,
  cosechas,
}: {
  socios: { id: string; nro_socio: number; nombre_completo: string }[]
  cosechas: CosechaOption[]
}) {
  const router = useRouter()
  const [socioId, setSocioId] = useState('')
  const [cosechaId, setCosechaId] = useState('')
  const [descuento, setDescuento] = useState('0')
  const [amortizacion, setAmortizacion] = useState('0')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const cosechasSocio = useMemo(
    () => cosechas.filter((c) => c.socio_id === socioId),
    [cosechas, socioId]
  )
  const cosecha = cosechasSocio.find((c) => c.id === cosechaId) ?? null

  function resetPreview() {
    setPreview(null)
  }

  async function calcular() {
    if (!socioId || !cosechaId) {
      toast.error('Selecciona el socio y la cosecha')
      return
    }
    setCalculando(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('calcular_liquidacion', {
      p_socio_id: socioId,
      p_cosecha_id: cosechaId,
      p_descuento_porcentaje: Number(descuento) || 0,
      p_porcentaje_amortizacion: Number(amortizacion) || 0,
    })
    setCalculando(false)
    if (error) {
      toast.error(`No se pudo calcular: ${traducirErrorSupabase(error)}`)
      return
    }
    const row = Array.isArray(data) ? data[0] : data
    if (!row) {
      toast.error('El cálculo no devolvió resultados')
      return
    }
    setPreview({
      total_bruto: Number(row.total_bruto),
      descuento_importe: Number(row.descuento_importe),
      produccion_neta: Number(row.produccion_neta),
      deuda_anterior: Number(row.deuda_anterior),
      importe_amortizado: Number(row.importe_amortizado),
      importe_recibido: Number(row.importe_recibido),
      deuda_restante: Number(row.deuda_restante),
    })
  }

  async function registrar() {
    if (!preview) {
      toast.error('Primero calcula la liquidación')
      return
    }
    setGuardando(true)
    const supabase = createClient()
    const { data, error } = await supabase.rpc('registrar_liquidacion', {
      p_socio_id: socioId,
      p_cosecha_id: cosechaId,
      p_descuento_porcentaje: Number(descuento) || 0,
      p_porcentaje_amortizacion: Number(amortizacion) || 0,
    })
    setGuardando(false)
    if (error) {
      toast.error(`No se pudo registrar la liquidación: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success('Liquidación registrada y deuda amortizada')
    registrarActividad('Registró liquidación', 'liquidaciones', `Liquidación ${String(data).slice(0, 8)}`)
    router.push('/liquidaciones')
    router.refresh()
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>Datos de la liquidación</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Socio" required className="sm:col-span-2">
              <Select
                value={socioId}
                onChange={(e) => {
                  setSocioId(e.target.value)
                  setCosechaId('')
                  resetPreview()
                }}
                required
              >
                <option value="">Seleccionar socio…</option>
                {socios.map((s) => (
                  <option key={s.id} value={s.id}>
                    N° {String(s.nro_socio).padStart(4, '0')} · {s.nombre_completo}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Cosecha a liquidar"
              required
              className="sm:col-span-2"
              hint={
                socioId
                  ? cosechasSocio.length === 0
                    ? 'Este socio no tiene cosechas registradas.'
                    : 'Solo se listan cosechas entregadas por el socio.'
                  : 'Selecciona primero un socio.'
              }
            >
              <Select
                value={cosechaId}
                onChange={(e) => {
                  setCosechaId(e.target.value)
                  resetPreview()
                }}
                required
                disabled={!socioId}
              >
                <option value="">Seleccionar cosecha…</option>
                {cosechasSocio.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatDate(c.fecha)} · {formatNumber(c.kg_entregados)} kg · {formatGs(c.total_bruto)}
                    {c.liquidada ? ' (ya liquidada)' : ''}
                  </option>
                ))}
              </Select>
            </Field>

            {cosecha && (
              <div className="grid grid-cols-3 gap-3 rounded-control border border-line bg-paper-sunken px-4 py-3 text-sm sm:col-span-2">
                <div>
                  <p className="text-xs text-ink-muted">Kg entregados</p>
                  <p className="num mt-0.5 font-medium">{formatNumber(cosecha.kg_entregados)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Precio por kg</p>
                  <p className="num mt-0.5 font-medium">{formatGs(cosecha.precio_kg)}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">Producción bruta</p>
                  <p className="num mt-0.5 font-medium">{formatGs(cosecha.total_bruto)}</p>
                </div>
              </div>
            )}

            <Field label="Descuento (%)" hint="Se aplica sobre la producción bruta.">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={descuento}
                onChange={(e) => {
                  setDescuento(e.target.value)
                  resetPreview()
                }}
              />
            </Field>
            <Field label="Amortización de deuda (%)" hint="Se aplica sobre la producción neta.">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={amortizacion}
                onChange={(e) => {
                  setAmortizacion(e.target.value)
                  resetPreview()
                }}
              />
            </Field>

            <div className="sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                onClick={calcular}
                disabled={calculando || !socioId || !cosechaId}
              >
                <Calculator className="h-4 w-4" strokeWidth={1.5} />
                {calculando ? 'Calculando…' : 'Calcular liquidación'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card className="sticky top-24">
          <CardHeader>
            <CardTitle>Resultado</CardTitle>
          </CardHeader>
          <CardContent>
            {!preview ? (
              <p className="py-6 text-center text-sm text-ink-muted">
                Completa los datos y pulsa «Calcular liquidación» para ver el desglose.
              </p>
            ) : (
              <div className="space-y-2.5 text-sm">
                <Row label="Producción bruta" value={formatGs(preview.total_bruto)} />
                <Row label={`Descuento (${Number(descuento)}%)`} value={`− ${formatGs(preview.descuento_importe)}`} />
                <Row label="Producción neta" value={formatGs(preview.produccion_neta)} strong />
                <div className="border-t border-line pt-2.5">
                  <Row label="Deuda anterior" value={formatGs(preview.deuda_anterior)} />
                </div>
                <Row
                  label={`Amortización (${Number(amortizacion)}%)`}
                  value={`− ${formatGs(preview.importe_amortizado)}`}
                />
                <Row label="Deuda restante" value={formatGs(preview.deuda_restante)} />
                <div className="mt-3 rounded-control bg-accent-soft px-4 py-3">
                  <p className="text-xs text-accent">Importe a recibir por el socio</p>
                  <p className="num mt-1 text-xl font-semibold text-accent">
                    {formatGs(preview.importe_recibido)}
                  </p>
                </div>
                <Button onClick={registrar} disabled={guardando} className="mt-3 w-full">
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  {guardando ? 'Registrando…' : 'Registrar liquidación'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-secondary">{label}</span>
      <span className={strong ? 'num font-medium text-ink' : 'num text-ink'}>{value}</span>
    </div>
  )
}
