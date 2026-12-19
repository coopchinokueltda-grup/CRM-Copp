'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { estadoBadge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'

export function ContratosTable({ contratos }: { contratos: any[] }) {
  const [query, setQuery] = useState('')
  const [estado, setEstado] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return contratos.filter((c) => {
      if (estado && c.estado !== estado) return false
      if (!q) return true
      return [c.numero, c.socios?.nombre_completo, c.socios?.ci, c.proyectos?.nombre, c.campania]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [contratos, query, estado])

  return (
    <div className="card-base overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por número, socio, proyecto…"
            className="field-input h-9 pl-8"
          />
        </div>
        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="field-select h-9 w-auto text-[13px] sm:ml-auto"
          aria-label="Filtrar por estado"
        >
          <option value="">Todos los estados</option>
          <option value="borrador">Borrador</option>
          <option value="firmado">Firmado</option>
          <option value="activo">Activo</option>
          <option value="finalizado">Finalizado</option>
          <option value="cancelado">Cancelado</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin contratos para mostrar</p>
          <p className="mt-1 text-sm text-ink-muted">
            {contratos.length === 0
              ? 'Crea el primer contrato de producción con un socio.'
              : 'Ajusta la búsqueda o el filtro de estado.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Número</th>
                <th>Socio</th>
                <th>Proyecto</th>
                <th>Campaña</th>
                <th>Fecha</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th className="w-16 text-right">Ver</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/contratos/${c.id}`} className="num font-medium text-ink hover:text-accent">
                      {c.numero}
                    </Link>
                  </td>
                  <td>{c.socios?.nombre_completo ?? '—'}</td>
                  <td>{c.proyectos?.nombre ?? '—'}</td>
                  <td>{c.campania ?? '—'}</td>
                  <td className="num text-ink-secondary">{formatDate(c.fecha)}</td>
                  <td className="num text-ink-secondary">{formatDate(c.fecha_vencimiento)}</td>
                  <td>{estadoBadge(c.estado)}</td>
                  <td className="text-right">
                    <Link
                      href={`/contratos/${c.id}`}
                      className="text-[13px] font-medium text-accent hover:underline"
                    >
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        {filtered.length} {filtered.length === 1 ? 'contrato' : 'contratos'}
      </div>
    </div>
  )
}
