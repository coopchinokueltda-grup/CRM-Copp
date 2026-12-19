'use client'

import { useState } from 'react'
import { ExportButtons } from '@/components/shared/export-buttons'
import { cn } from '@/lib/utils'

export interface ReporteDef {
  key: string
  label: string
  title: string
  subtitle: string
  head: string[]
  rows: (string | number)[][]
  emptyText: string
  fileName: string
}

export function ReportesPanel({ reportes }: { reportes: ReporteDef[] }) {
  const [active, setActive] = useState(reportes[0]?.key ?? '')
  const current = reportes.find((r) => r.key === active) ?? reportes[0]

  if (!current) return null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1 border-b border-line">
        {reportes.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setActive(r.key)}
            className={cn(
              '-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-medium transition-colors',
              active === r.key
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink'
            )}
          >
            {r.label}
            <span className="num text-[11px] text-ink-muted">{r.rows.length}</span>
          </button>
        ))}
      </div>

      <div className="card-base overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <h3 className="text-sm font-medium">{current.title}</h3>
            <p className="mt-0.5 text-xs text-ink-muted">{current.subtitle}</p>
          </div>
          {current.rows.length > 0 && (
            <ExportButtons
              fileName={current.fileName}
              title={current.title}
              subtitle={current.subtitle}
              head={current.head}
              rows={current.rows}
            />
          )}
        </div>

        {current.rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-muted">{current.emptyText}</p>
        ) : (
          <div className="max-h-[560px] overflow-auto">
            <table className="table-base">
              <thead className="sticky top-0 z-10">
                <tr>
                  {current.head.map((h, i) => (
                    <th key={i} className={i > 0 && i >= current.head.length - 2 ? 'text-right' : undefined}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={
                          typeof cell === 'string' && /^[\d.,\s−-]+$/.test(cell) && cell.trim() !== ''
                            ? 'num'
                            : undefined
                        }
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          {current.rows.length} {current.rows.length === 1 ? 'fila' : 'filas'}
        </div>
      </div>
    </div>
  )
}
