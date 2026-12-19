'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, Eye } from 'lucide-react'
import { Badge, estadoBadge } from '@/components/ui/badge'
import { DeleteButton } from '@/components/shared/delete-button'
import { formatDate } from '@/lib/utils'
import type { Socio } from '@/types'

const PAGE_SIZE = 25

export function SociosTable({ socios }: { socios: Socio[] }) {
  const [query, setQuery] = useState('')
  const [estado, setEstado] = useState('')
  const [comunidad, setComunidad] = useState('')
  const [page, setPage] = useState(0)

  const comunidades = useMemo(
    () =>
      Array.from(new Set(socios.map((s) => s.comunidad).filter(Boolean))).sort() as string[],
    [socios]
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return socios.filter((s) => {
      if (estado && s.estado_socio !== estado) return false
      if (comunidad && s.comunidad !== comunidad) return false
      if (!q) return true
      return [s.nombre_completo, s.ci, String(s.nro_socio), s.telefono, s.email, s.comunidad]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [socios, query, estado, comunidad])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages - 1)
  const pageRows = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

  function resetPage(fn: () => void) {
    fn()
    setPage(0)
  }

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
            onChange={(e) => resetPage(() => setQuery(e.target.value))}
            placeholder="Buscar por nombre, CI, nro…"
            className="field-input h-9 pl-8"
          />
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <select
            value={estado}
            onChange={(e) => resetPage(() => setEstado(e.target.value))}
            className="field-select h-9 w-auto text-[13px]"
            aria-label="Filtrar por estado"
          >
            <option value="">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="suspendido">Suspendidos</option>
            <option value="renunciado">Renunciados</option>
            <option value="expulsado">Expulsados</option>
          </select>
          <select
            value={comunidad}
            onChange={(e) => resetPage(() => setComunidad(e.target.value))}
            className="field-select h-9 w-auto text-[13px]"
            aria-label="Filtrar por comunidad"
          >
            <option value="">Todas las comunidades</option>
            {comunidades.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {pageRows.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin socios para mostrar</p>
          <p className="mt-1 text-sm text-ink-muted">
            {socios.length === 0
              ? 'Registra el primer socio o importa tu padrón desde Excel.'
              : 'Ajusta la búsqueda o los filtros.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="w-16">N°</th>
                <th>Nombre</th>
                <th>CI</th>
                <th>Comunidad</th>
                <th>Teléfono</th>
                <th>Ingreso</th>
                <th>Estado</th>
                <th className="w-28 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((s) => (
                <tr key={s.id}>
                  <td className="num text-ink-muted">{String(s.nro_socio).padStart(4, '0')}</td>
                  <td>
                    <Link href={`/socios/${s.id}`} className="font-medium text-ink hover:text-accent">
                      {s.nombre_completo}
                    </Link>
                  </td>
                  <td className="num">{s.ci ?? '—'}</td>
                  <td>{s.comunidad ?? <span className="text-ink-muted">—</span>}</td>
                  <td className="num">{s.telefono ?? '—'}</td>
                  <td className="num text-ink-secondary">{formatDate(s.fecha_ingreso)}</td>
                  <td>{estadoBadge(s.estado_socio)}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/socios/${s.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-secondary hover:bg-paper-sunken hover:text-ink"
                        aria-label={`Ver ficha de ${s.nombre_completo}`}
                        title="Ver ficha"
                      >
                        <Eye className="h-4 w-4" strokeWidth={1.5} />
                      </Link>
                      <Link
                        href={`/socios/${s.id}/editar`}
                        className="hidden rounded-control px-2 py-1 text-[13px] text-ink-secondary hover:bg-paper-sunken hover:text-ink sm:inline-flex"
                      >
                        Editar
                      </Link>
                      <DeleteButton
                        table="socios"
                        id={s.id}
                        label={`socio ${s.nombre_completo}`}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        <span>
          {filtered.length} {filtered.length === 1 ? 'socio' : 'socios'}
          {totalPages > 1 && ` · página ${current + 1} de ${totalPages}`}
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="rounded px-2 py-1 hover:bg-paper-sunken disabled:opacity-40"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              Anterior
            </button>
            <button
              type="button"
              className="rounded px-2 py-1 hover:bg-paper-sunken disabled:opacity-40"
              disabled={current >= totalPages - 1}
              onClick={() => setPage(current + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
