'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react'
import { EmptyState } from '@/components/shared/page-header'

export interface Column<T> {
  key: string
  label: string
  align?: 'left' | 'right'
  render?: (row: T) => React.ReactNode
  sortValue?: (row: T) => string | number
}

export function DataTable<T extends { id?: string }>({
  data,
  columns,
  actions,
  searchKeys,
  searchPlaceholder = 'Buscar…',
  emptyTitle = 'Sin registros',
  emptyDescription,
  initialSort,
}: {
  data: T[]
  columns: Column<T>[]
  actions?: (row: T) => React.ReactNode
  searchKeys?: (keyof T)[]
  searchPlaceholder?: string
  emptyTitle?: string
  emptyDescription?: string
  initialSort?: { key: string; dir: 'asc' | 'desc' }
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(initialSort ?? null)

  const filtered = useMemo(() => {
    let rows = data
    if (query.trim() && searchKeys?.length) {
      const q = query.trim().toLowerCase()
      rows = rows.filter((row) =>
        searchKeys.some((key) => {
          const value = row[key]
          return value !== null && value !== undefined && String(value).toLowerCase().includes(q)
        })
      )
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key)
      rows = [...rows].sort((a, b) => {
        const av = col?.sortValue ? col.sortValue(a) : ((a as any)[sort.key] ?? '')
        const bv = col?.sortValue ? col.sortValue(b) : ((b as any)[sort.key] ?? '')
        const cmp = String(av).localeCompare(String(bv), 'es', { numeric: true })
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return rows
  }, [data, query, sort, columns, searchKeys])

  return (
    <div className="card-base overflow-hidden">
      {searchKeys && searchKeys.length > 0 && (
        <div className="border-b border-line px-4 py-3">
          <div className="relative max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="field-input pl-8"
            />
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={col.align === 'right' ? 'text-right' : undefined}
                    aria-sort={sort?.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-ink"
                      onClick={() =>
                        setSort((prev) =>
                          prev?.key === col.key
                            ? { key: col.key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                            : { key: col.key, dir: 'asc' }
                        )
                      }
                    >
                      {col.label}
                      {sort?.key === col.key ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-45" strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </button>
                  </th>
                ))}
                {actions && <th scope="col" className="w-24 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row, i) => (
                <tr key={(row as any).id ?? i}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={col.align === 'right' ? 'num text-right' : undefined}
                    >
                      {col.render ? col.render(row) : String((row as any)[col.key] ?? '—')}
                    </td>
                  ))}
                  {actions && (
                    <td>
                      <div className="flex items-center justify-end gap-1">{actions(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        {filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}
      </div>
    </div>
  )
}
