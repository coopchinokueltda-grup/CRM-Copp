'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, ChevronDown } from 'lucide-react'
import { Badge, estadoBadge } from '@/components/ui/badge'
import { formatDate, formatGs, formatLabel, formatNumber } from '@/lib/utils'

const TIPO_FIN: Record<string, 'success' | 'warning' | 'default' | 'neutral'> = {
  credito: 'warning',
  contado: 'success',
  subsidio: 'default',
  mixto: 'neutral',
}

export function EntregasList({ entregas }: { entregas: any[] }) {
  const [query, setQuery] = useState('')
  const [tipo, setTipo] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entregas.filter((e) => {
      if (tipo && e.tipo_financiamiento !== tipo) return false
      if (!q) return true
      return [e.socios?.nombre_completo, e.contratos?.numero, e.fecha, String(e.socios?.nro_socio ?? '')]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [entregas, query, tipo])

  return (
    <div className="card-base overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar socio, contrato…"
            className="field-input h-9 w-full pl-8"
          />
        </div>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="field-select h-9 w-auto text-[13px] sm:ml-auto"
          aria-label="Filtrar por tipo de financiamiento"
        >
          <option value="">Todos los tipos</option>
          <option value="contado">Contado</option>
          <option value="credito">Crédito</option>
          <option value="subsidio">Subsidio</option>
          <option value="mixto">Mixto</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-ink-muted">Sin entregas que coincidan con el filtro.</p>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.map((e) => {
            const abierta = openId === e.id
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(abierta ? null : e.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 text-left transition-colors hover:bg-paper-sunken/60 sm:px-5"
                  aria-expanded={abierta}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num text-xs text-ink-muted">{formatDate(e.fecha)}</span>
                      <Link
                        href={`/socios/${e.socio_id}`}
                        onClick={(ev) => ev.stopPropagation()}
                        className="text-sm font-medium text-ink hover:text-accent"
                      >
                        {e.socios?.nombre_completo ?? 'Socio'}
                      </Link>
                      <span className="num text-[11px] text-ink-muted">
                        N° {String(e.socios?.nro_socio ?? '').padStart(4, '0')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      {(e.entrega_detalles ?? []).length} ítem(s)
                      {e.contratos?.numero ? ` · Contrato ${e.contratos.numero}` : ''}
                      {e.profiles?.nombre ? ` · ${e.profiles.nombre}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {e.financiamiento && (
                      <span className="num hidden text-xs text-ink-muted sm:inline">
                        Saldo {formatGs(e.financiamiento.saldo_pendiente)}
                      </span>
                    )}
                    <Badge variant={TIPO_FIN[e.tipo_financiamiento] ?? 'neutral'}>
                      {formatLabel(e.tipo_financiamiento)}
                    </Badge>
                    <span className="num w-28 text-right text-sm font-medium">{formatGs(e.total)}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-ink-muted transition-transform ${abierta ? 'rotate-180' : ''}`}
                      strokeWidth={1.5}
                    />
                  </div>
                </button>

                {abierta && (
                  <div className="border-t border-line bg-paper-sunken/40 px-4 py-3 sm:px-5">
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Producto</th>
                          <th className="text-right">Cantidad</th>
                          <th className="text-right">Costo unitario</th>
                          <th className="text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(e.entrega_detalles ?? []).map((d: any) => (
                          <tr key={d.id}>
                            <td>
                              <p className="font-medium">{d.productos?.nombre ?? 'Producto'}</p>
                              <p className="num text-xs text-ink-muted">{d.productos?.codigo}</p>
                            </td>
                            <td className="num text-right">
                              {formatNumber(d.cantidad)} {d.productos?.unidad ?? ''}
                            </td>
                            <td className="num text-right text-ink-secondary">{formatGs(d.costo_unitario)}</td>
                            <td className="num text-right font-medium">
                              {formatGs(d.subtotal ?? Number(d.cantidad) * Number(d.costo_unitario ?? 0))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {e.financiamiento && (
                      <p className="mt-2 text-xs text-ink-secondary">
                        Financiamiento asociado por {formatGs(e.financiamiento.monto_total)} · saldo pendiente{' '}
                        <strong className="num text-ink">{formatGs(e.financiamiento.saldo_pendiente)}</strong>
                      </p>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        {filtered.length} {filtered.length === 1 ? 'entrega' : 'entregas'}
      </div>
    </div>
  )
}
