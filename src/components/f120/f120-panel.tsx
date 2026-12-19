'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, FileText, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { generateReportPDF } from '@/lib/utils/pdf'
import { formatGs, monthLabel } from '@/lib/utils'
import type { F120Result } from '@/lib/f120'

const R1: [string, string][] = [
  ['c10', 'Gravado 10% (neto)'],
  ['c22', 'IVA 10% débito'],
  ['c151', 'Gravado 5% (neto)'],
  ['c157', 'IVA 5% débito'],
  ['c12', 'Exentas'],
  ['c18', 'Total ventas netas'],
  ['c21', 'Total IVA débito'],
  ['c24', 'Total débito fiscal'],
]
const R2: [string, string][] = [
  ['c160', 'Gravado total últimos 6 meses'],
  ['c26', 'Exentas últimos 6 meses'],
  ['c27', 'Total operaciones gravadas y exentas'],
  ['c31', 'Total ingresos acumulados'],
]
const R3: [string, string][] = [
  ['c32', 'Gravado 5% compras (neto)'],
  ['c35', 'Gravado 10% compras (neto)'],
  ['c38', 'IVA crédito compras'],
  ['c43', 'Total IVA crédito'],
]
const R4: [string, string][] = [
  ['c44', 'IVA débito'],
  ['c45', 'IVA crédito'],
  ['c46', 'Saldo a favor período anterior'],
  ['c166', 'Saldo técnico'],
  ['c47', 'Saldo a favor del contribuyente'],
  ['c48', 'IVA determinado'],
  ['c50', 'IVA a pagar'],
]
const R5: [string, string][] = [
  ['c55', 'Saldo a pagar del período'],
  ['c51', 'Saldo a favor anterior'],
  ['c52', 'Retenciones sufridas'],
  ['c53', 'Total créditos'],
  ['c57', 'Total obligación'],
  ['c54', 'Saldo a favor para el próximo período'],
  ['c58', 'Saldo a pagar'],
]
const R6: [string, string][] = [
  ['c59', 'Exportaciones'],
  ['c60', 'Operaciones exentas'],
  ['c61', 'Operaciones no gravadas'],
  ['c62', 'Otros'],
  ['c63', 'Variables'],
  ['c64', 'Total informativo'],
  ['c170', 'Ajuste informativo'],
]

function Section({
  title,
  result,
  rows,
}: {
  title: string
  result: F120Result
  rows: [string, string][]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <table className="table-base">
          <tbody>
            {rows.map(([key, label]) => {
              const sec = key in result.r1 ? result.r1 : key in result.r2 ? result.r2 : key in result.r3 ? result.r3 : key in result.r4 ? result.r4 : key in result.r5 ? result.r5 : result.r6
              const value = sec[key]
              return (
                <tr key={key}>
                  <td className="text-ink-secondary">{label}</td>
                  <td className="num w-40 text-right font-medium">{formatGs(value)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}

export function F120Panel({
  result,
  contribuyente,
  savedAt,
}: {
  result: F120Result
  contribuyente: { id: string; razon_social: string; ruc: string }
  savedAt: string | null
}) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const periodo = `${monthLabel(result.mes)} ${result.anio}`

  async function guardarCierre() {
    setSaving(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const { error } = await supabase.from('f120_saldos').upsert(
      {
        contribuyente_id: result.contribuyente_id,
        anio: result.anio,
        mes: result.mes,
        c47: result.r4.c47,
        c54: result.r5.c54,
        saldo_favor_inicial: result.saldo_favor_inicial,
        data: result,
        created_by: user?.id ?? null,
      },
      { onConflict: 'contribuyente_id,anio,mes' }
    )
    setSaving(false)
    if (error) {
      toast.error(`No se pudo guardar el cierre: ${error.message}`)
      return
    }
    toast.success(`F120 de ${periodo} guardado como saldo del período`)
    registrarActividad('Guardó cierre F120', 'f120_saldos', `${contribuyente.razon_social} · ${periodo}`)
    router.refresh()
  }

  function exportarPDF() {
    const rows: (string | number)[][] = [
      ['IVA débito (c44)', formatGs(result.iva_debito)],
      ['IVA crédito (c45)', formatGs(result.iva_credito)],
      ['Saldo a favor anterior (c46)', formatGs(result.r4.c46)],
      ['Saldo a favor del contribuyente (c47)', formatGs(result.r4.c47)],
      ['IVA a pagar (c50)', formatGs(result.iva_a_pagar)],
      ['Retenciones sufridas (c52)', formatGs(result.r5.c52)],
      ['Saldo a pagar (c58)', formatGs(result.r5.c58)],
      ['Saldo a favor próximo período (c54)', formatGs(result.r5.c54)],
      ['Total ventas del período', formatGs(result.total_ventas)],
      ['Total compras del período', formatGs(result.total_compras)],
    ]
    generateReportPDF({
      title: `Formulario 120 — IVA · ${periodo}`,
      subtitle: `${contribuyente.razon_social} · RUC ${contribuyente.ruc}`,
      head: ['Concepto', 'Importe'],
      rows,
      fileName: `F120_${contribuyente.ruc}_${result.anio}_${String(result.mes).padStart(2, '0')}.pdf`,
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card-base flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs text-ink-muted">Liquidación del IVA</p>
          <h2 className="mt-0.5 text-lg font-semibold">
            {periodo} · {contribuyente.razon_social}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {result.debug.ventas_count} ventas · {result.debug.compras_count} compras ·{' '}
            {result.debug.retenciones_count} retenciones ·{' '}
            {result.debug.tiene_f120_anterior
              ? 'arrastra saldo del cierre anterior'
              : 'toma el saldo inicial del contribuyente'}
            {savedAt ? ` · cerrado el ${savedAt}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={exportarPDF}>
            <FileText className="h-4 w-4" strokeWidth={1.5} /> PDF
          </Button>
          <Button onClick={guardarCierre} disabled={saving}>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            {saving ? 'Guardando…' : savedAt ? 'Actualizar cierre' : 'Guardar cierre del período'}
          </Button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-base p-4">
          <p className="text-xs text-ink-muted">IVA débito</p>
          <p className="num mt-1 text-lg font-semibold">{formatGs(result.iva_debito)}</p>
        </div>
        <div className="card-base p-4">
          <p className="text-xs text-ink-muted">IVA crédito</p>
          <p className="num mt-1 text-lg font-semibold">{formatGs(result.iva_credito)}</p>
        </div>
        <div className="card-base p-4">
          <p className="text-xs text-ink-muted">Saldo a favor período</p>
          <p className="num mt-1 text-lg font-semibold">{formatGs(result.r4.c47)}</p>
        </div>
        <div className="card-base border-accent/30 bg-accent-soft/50 p-4">
          <p className="text-xs text-accent">IVA a pagar</p>
          <p className="num mt-1 text-xl font-semibold text-accent">{formatGs(result.iva_a_pagar)}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Rubro 1 · Ventas y débito fiscal" result={result} rows={R1} />
        <Section title="Rubro 3 · Compras y crédito fiscal" result={result} rows={R3} />
        <Section title="Rubro 4 · Determinación del impuesto" result={result} rows={R4} />
        <Section title="Rubro 5 · Saldo financiero" result={result} rows={R5} />
        <Section title="Rubro 2 · Acumulado 6 meses" result={result} rows={R2} />
        <Section title="Rubro 6 · Informativo" result={result} rows={R6} />
      </div>

      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
        Las bases gravadas incluyen IVA. Al guardar el cierre, los saldos c47 y c54 alimentan el cálculo del mes siguiente.
      </div>
    </div>
  )
}
