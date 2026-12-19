'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Pencil, Trash2, Search, X, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { formatGs, formatNumber, formatDate, formatLabel, cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import type {
  ColumnDef,
  Derivation,
  FieldDef,
} from '@/lib/crud-types'

function getPath(obj: any, path: string): any {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj)
}

const num = (value: any): number => {
  const x = parseFloat(String(value ?? '').replace(',', '.'))
  return Number.isFinite(x) ? x : 0
}

function applyDerivations(fields: FieldDef[], derivations: Derivation[] | undefined, values: Record<string, any>) {
  if (!derivations?.length) return values
  const out: Record<string, any> = { ...values }
  const numericTargets = new Set(fields.filter((f) => f.type === 'number').map((f) => f.name))

  for (const d of derivations) {
    const a = num(out[d.a])
    const b = typeof d.b === 'number' ? d.b : num(out[d.b ?? ''])
    const c = typeof d.c === 'number' ? d.c : num(out[d.c ?? ''])
    let result = 0
    if (d.op === 'mul') result = a * b
    else if (d.op === 'div') result = b === 0 ? 0 : a / b
    else if (d.op === 'add') result = a + b + c
    else result = a - b
    if (d.round !== undefined) result = Number(result.toFixed(d.round))
    out[d.target] = numericTargets.has(d.target) ? String(result) : result
  }
  return out
}

function initialValues(fields: FieldDef[], base?: Record<string, any>) {
  const out: Record<string, any> = {}
  for (const f of fields) {
    const raw = base ? base[f.name] : undefined
    if (f.type === 'checkbox') out[f.name] = raw !== undefined ? Boolean(raw) : Boolean(f.defaultValue ?? false)
    else if (f.type === 'date' && typeof raw === 'string' && raw) out[f.name] = raw.slice(0, 10)
    else if (f.type === 'time' && typeof raw === 'string' && raw) out[f.name] = raw.slice(0, 5)
    else if (f.type === 'select') {
      if (raw !== undefined && raw !== null) out[f.name] = String(raw)
      else if (f.defaultValue !== undefined) out[f.name] = String(f.defaultValue)
      else if (f.options?.length && !f.allowEmpty) out[f.name] = String(f.options[0].value)
      else out[f.name] = ''
    } else out[f.name] = raw === undefined || raw === null ? (f.defaultValue ?? '') : String(raw)
  }
  return out
}

export function CrudManager({
  table,
  title,
  singular,
  description,
  rows,
  fields,
  columns,
  searchKeys,
  fixedValues,
  defaults,
  derivations,
  allowDelete = true,
  addLabel,
  orderBy,
  detailPath,
}: {
  table: string
  title: string
  singular: string
  description?: string
  rows: any[]
  fields: FieldDef[]
  columns: ColumnDef[]
  searchKeys?: string[]
  fixedValues?: Record<string, any>
  defaults?: Record<string, any>
  derivations?: Derivation[]
  allowDelete?: boolean
  addLabel?: string
  orderBy?: { column: string; ascending?: boolean }
  detailPath?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, any>>(() => initialValues(fields, { ...defaults }))
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, saving])

  const filtered = useMemo(() => {
    let list = rows
    if (query.trim() && searchKeys?.length) {
      const q = query.trim().toLowerCase()
      list = list.filter((row) =>
        searchKeys.some((key) => {
          const value = getPath(row, key)
          return value !== null && value !== undefined && String(value).toLowerCase().includes(q)
        })
      )
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key)
      list = [...list].sort((a, b) => {
        let av: any = getPath(a, sort.key)
        let bv: any = getPath(b, sort.key)
        if (col?.format === 'money' || col?.format === 'number') {
          av = Number(av ?? 0)
          bv = Number(bv ?? 0)
          return sort.dir === 'asc' ? av - bv : bv - av
        }
        const cmp = String(av ?? '').localeCompare(String(bv ?? ''), 'es', { numeric: true })
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return list
  }, [rows, query, sort, columns, searchKeys])

  function openCreate() {
    setEditingId(null)
    setValues(initialValues(fields, { ...defaults }))
    setOpen(true)
  }

  function openEdit(row: any) {
    setEditingId(row.id)
    const base: Record<string, any> = { ...(defaults ?? {}) }
    for (const f of fields) {
      const raw = getPath(row, f.name)
      if (raw !== undefined) base[f.name] = raw
    }
    setValues(initialValues(fields, base))
    setOpen(true)
  }

  function setField(name: string, value: any) {
    setValues((prev) => applyDerivations(fields, derivations, { ...prev, [name]: value }))
  }

  function buildPayload() {
    const payload: Record<string, any> = { ...(fixedValues ?? {}) }
    for (const f of fields) {
      const raw = values[f.name]
      if (f.type === 'checkbox') payload[f.name] = Boolean(raw)
      else if (f.type === 'number') payload[f.name] = raw === '' || raw === null || raw === undefined ? null : Number(raw)
      else payload[f.name] = raw === '' || raw === undefined ? null : raw
    }
    return payload
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const supabase = createClient()
    const payload = buildPayload()
    const finalValues = applyDerivations(fields, derivations, values)
    for (const d of derivations ?? []) {
      const v = finalValues[d.target]
      payload[d.target] = v === '' || v === undefined || v === null ? null : Number(v)
    }

    const queryBuilder = editingId
      ? supabase.from(table).update(payload).eq('id', editingId)
      : supabase.from(table).insert(payload)

    const { error } = await queryBuilder
    setSaving(false)

    if (error) {
      toast.error(`No se pudo guardar: ${traducirErrorSupabase(error)}`)
      return
    }

    toast.success(editingId ? `${singular} actualizado` : `${singular} creado`)
    registrarActividad(
      editingId ? `Actualizó ${singular.toLowerCase()}` : `Creó ${singular.toLowerCase()}`,
      table
    )
    setOpen(false)
    router.refresh()
  }

  async function handleDelete(row: any) {
    setBusyId(row.id)
    const supabase = createClient()
    const { error } = await supabase.from(table).delete().eq('id', row.id)
    setBusyId(null)
    setDeletingId(null)
    if (error) {
      toast.error(`No se pudo eliminar: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success(`${singular} eliminado`)
    registrarActividad(`Eliminó ${singular.toLowerCase()}`, table)
    router.refresh()
  }

  function renderCell(col: ColumnDef, row: any) {
    const value = getPath(row, col.key)
    if (value === null || value === undefined || value === '') {
      return <span className="text-ink-muted">{col.emptyText ?? '—'}</span>
    }
    switch (col.format) {
      case 'money':
        return <span className="num">{formatGs(value)}</span>
      case 'number':
        return <span className="num">{formatNumber(value)}</span>
      case 'date':
        return <span className="num">{formatDate(value)}</span>
      case 'mono':
        return <span className="num">{String(value)}</span>
      case 'boolean':
        return (
          <Badge variant={value ? 'success' : 'neutral'}>{value ? 'Sí' : 'No'}</Badge>
        )
      case 'badge': {
        const key = String(value)
        return (
          <Badge variant={col.badgeMap?.[key] ?? 'neutral'}>{formatLabel(key)}</Badge>
        )
      }
      case 'link':
        return detailPath ? (
          <Link href={`${detailPath}/${row.id}`} className="font-medium text-ink hover:text-accent">
            {String(value)}
          </Link>
        ) : (
          <span>{String(value)}</span>
        )
      default:
        return <span>{String(value)}</span>
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card-base overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-ink">{title}</h3>
            {description && <p className="mt-0.5 text-xs text-ink-muted">{description}</p>}
          </div>
          <div className="flex items-center gap-2">
            {searchKeys && searchKeys.length > 0 && (
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar…"
                  aria-label={`Buscar en ${title.toLowerCase()}`}
                  className="field-input h-9 pl-8"
                />
              </div>
            )}
            <Button size="sm" onClick={openCreate} className="shrink-0">
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              {addLabel ?? `Nuevo ${singular.toLowerCase()}`}
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-ink">
              {rows.length === 0 ? `Sin ${title.toLowerCase()}` : 'Sin resultados'}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
              {rows.length === 0
                ? `Los registros de ${singular.toLowerCase()} que agregues aparecerán aquí.`
                : 'Prueba con otro término de búsqueda.'}
            </p>
          </div>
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
                      aria-sort={
                        sort?.key === col.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                      }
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
                  <th scope="col" className="w-28 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id}>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={col.align === 'right' ? 'text-right' : undefined}
                      >
                        {renderCell(col, row)}
                      </td>
                    ))}
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {deletingId === row.id ? (
                          <>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => handleDelete(row)}
                              disabled={busyId === row.id}
                            >
                              {busyId === row.id ? 'Eliminando…' : 'Confirmar'}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeletingId(null)}>
                              No
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(row)}
                              aria-label={`Editar ${singular.toLowerCase()}`}
                              title="Editar"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.5} />
                            </Button>
                            {allowDelete && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeletingId(row.id)}
                                aria-label={`Eliminar ${singular.toLowerCase()}`}
                                title="Eliminar"
                              >
                                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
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

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 sm:items-center">
          <div className="absolute inset-0" onClick={() => !saving && setOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${editingId ? 'Editar' : 'Nuevo'} ${singular.toLowerCase()}`}
            className="relative z-10 w-full max-w-2xl animate-fade-rise rounded-panel border border-line bg-paper-raised shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="text-sm font-semibold text-ink">
                {editingId ? `Editar ${singular.toLowerCase()}` : `Nuevo ${singular.toLowerCase()}`}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                disabled={saving}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="grid max-h-[70vh] grid-cols-1 gap-4 overflow-y-auto px-5 py-4 sm:grid-cols-2">
                {fields.map((f) => {
                  const value = values[f.name]
                  const onChange = (v: any) => setField(f.name, v)
                  const span = f.colSpan === 2 ? 'sm:col-span-2' : ''

                  if (f.type === 'checkbox') {
                    return (
                      <label
                        key={f.name}
                        className={cn('flex items-center gap-2.5 pt-1 text-sm text-ink', span)}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(value)}
                          onChange={(e) => onChange(e.target.checked)}
                          className="h-4 w-4 rounded border-line-strong accent-accent"
                        />
                        {f.label}
                      </label>
                    )
                  }

                  return (
                    <Field key={f.name} label={f.label} required={f.required} hint={f.hint} className={span}>
                      {f.type === 'select' ? (
                        <Select
                          value={String(value ?? '')}
                          onChange={(e) => onChange(e.target.value)}
                          required={f.required}
                        >
                          {(f.allowEmpty !== false || !f.required) && <option value="">—</option>}
                          {f.options?.map((opt) => (
                            <option key={String(opt.value)} value={String(opt.value)}>
                              {opt.label}
                            </option>
                          ))}
                        </Select>
                      ) : f.type === 'textarea' ? (
                        <Textarea
                          value={String(value ?? '')}
                          onChange={(e) => onChange(e.target.value)}
                          placeholder={f.placeholder}
                          required={f.required}
                        />
                      ) : (
                        <Input
                          type={f.type ?? 'text'}
                          step={f.type === 'number' ? f.step ?? 'any' : undefined}
                          value={String(value ?? '')}
                          onChange={(e) => onChange(e.target.value)}
                          placeholder={f.placeholder}
                          required={f.required}
                        />
                      )}
                    </Field>
                  )
                })}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
                <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : `Crear ${singular.toLowerCase()}`}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
