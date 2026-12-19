import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { F120Panel } from '@/components/f120/f120-panel'
import { calcularF120 } from '@/lib/f120'
import { formatDateTime, monthLabel, MONTHS_ES } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function F120Page({
  searchParams,
}: {
  searchParams: Promise<{ contribuyente?: string; anio?: string; mes?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const now = new Date()
  const anio = Number(sp.anio) || now.getFullYear()
  const mes = Math.min(12, Math.max(1, Number(sp.mes) || now.getMonth() + 1))

  const { data: contribuyentes } = await supabase
    .from('contribuyentes')
    .select('id, razon_social, ruc')
    .order('razon_social')

  const lista = contribuyentes ?? []
  const selectedId =
    sp.contribuyente && lista.some((c) => c.id === sp.contribuyente)
      ? sp.contribuyente
      : lista[0]?.id
  const contribuyente = lista.find((c) => c.id === selectedId)

  let result = null
  let errorMsg: string | null = null
  let savedAt: string | null = null
  if (contribuyente) {
    try {
      result = await calcularF120(supabase, contribuyente.id, anio, mes)
      const { data: saved } = await supabase
        .from('f120_saldos')
        .select('creado_en')
        .eq('contribuyente_id', contribuyente.id)
        .eq('anio', anio)
        .eq('mes', mes)
        .maybeSingle()
      savedAt = saved ? formatDateTime(saved.creado_en) : null
    } catch (err: any) {
      errorMsg = err?.message ?? 'No se pudo calcular el F120'
    }
  }

  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="F120 · IVA"
        subtitle="Formulario 120 de liquidación del IVA por contribuyente y período, con arrastre automático de saldos."
      />

      <form method="GET" className="card-base grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="flex flex-col gap-1 text-xs text-ink-secondary">
          Contribuyente
          <select name="contribuyente" defaultValue={selectedId ?? ''} className="field-select mt-1">
            {lista.length === 0 && <option value="">Sin contribuyentes</option>}
            {lista.map((c) => (
              <option key={c.id} value={c.id}>
                {c.razon_social} · {c.ruc}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-secondary">
          Año
          <select name="anio" defaultValue={String(anio)} className="field-select mt-1">
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-secondary">
          Mes
          <select name="mes" defaultValue={String(mes)} className="field-select mt-1">
            {MONTHS_ES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-9 rounded-control bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
        >
          Calcular período
        </button>
      </form>

      {lista.length === 0 ? (
        <div className="card-base px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin contribuyentes registrados</p>
          <p className="mt-1 text-sm text-ink-muted">
            Agrega un contribuyente y sus compras/ventas para liquidar el IVA.
          </p>
        </div>
      ) : errorMsg ? (
        <div className="card-base px-6 py-10 text-center text-sm text-danger">{errorMsg}</div>
      ) : result && contribuyente ? (
        <F120Panel
          result={result}
          contribuyente={contribuyente}
          savedAt={savedAt}
        />
      ) : (
        <div className="card-base px-6 py-10 text-center text-sm text-ink-muted">
          Selecciona un contribuyente para calcular el formulario de {monthLabel(mes)} {anio}.
        </div>
      )}
    </div>
  )
}
