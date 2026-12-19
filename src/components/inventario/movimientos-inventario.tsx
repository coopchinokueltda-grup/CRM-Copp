'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, Trash2, X, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import { formatDateTime, formatGs, formatNumber, formatLabel } from '@/lib/utils'

const TIPOS = [
  { value: 'entrada', label: 'Entrada' },
  { value: 'salida', label: 'Salida' },
  { value: 'ajuste', label: 'Ajuste (positivo o negativo)' },
  { value: 'transferencia', label: 'Transferencia' },
]

const TIPO_VARIANT: Record<string, 'success' | 'danger' | 'warning' | 'default'> = {
  entrada: 'success',
  salida: 'danger',
  ajuste: 'warning',
  transferencia: 'default',
}

export function MovimientosInventario({
  movimientos,
  productos,
  almacenes,
  usuarioId,
}: {
  movimientos: any[]
  productos: { id: string; codigo: string; nombre: string; unidad: string; stock_actual: number; costo_unitario: number }[]
  almacenes: { id: string; nombre: string }[]
  usuarioId: string | null
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [open, setOpen] = useState(false)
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
  const [form, setForm] = useState({
    producto_id: '',
    almacen_id: almacenes[0]?.id ?? '',
    tipo_movimiento: 'entrada',
    cantidad: '',
    costo_unitario: '',
    referencia_tipo: '',
    observaciones: '',
  })

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return movimientos.filter((m) => {
      if (tipoFiltro && m.tipo_movimiento !== tipoFiltro) return false
      if (!q) return true
      return [m.productos?.nombre, m.productos?.codigo, m.almacenes?.nombre, m.referencia_tipo, m.observaciones]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [movimientos, query, tipoFiltro])

  const producto = productos.find((p) => p.id === form.producto_id)

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function openCreate(tipo = 'entrada') {
    setForm({
      producto_id: '',
      almacen_id: almacenes[0]?.id ?? '',
      tipo_movimiento: tipo,
      cantidad: '',
      costo_unitario: '',
      referencia_tipo: '',
      observaciones: '',
    })
    setOpen(true)
  }

  function onProducto(id: string) {
    const p = productos.find((x) => x.id === id)
    setForm((prev) => ({
      ...prev,
      producto_id: id,
      costo_unitario: p ? String(p.costo_unitario ?? '') : prev.costo_unitario,
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.producto_id) {
      toast.error('Selecciona un producto')
      return
    }
    const cantidad = Number(form.cantidad)
    if (!Number.isFinite(cantidad) || cantidad === 0) {
      toast.error(
        form.tipo_movimiento === 'ajuste'
          ? 'Ingresa una cantidad distinta de cero (negativa para restar)'
          : 'Ingresa una cantidad mayor a cero'
      )
      return
    }
    if (form.tipo_movimiento !== 'ajuste' && cantidad < 0) {
      toast.error('La cantidad debe ser positiva')
      return
    }
    if (form.tipo_movimiento === 'salida' && producto && cantidad > Number(producto.stock_actual)) {
      toast.error(`Stock insuficiente: disponible ${formatNumber(producto.stock_actual)} ${producto.unidad}`)
      return
    }

    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase.from('movimientos_inventario').insert({
      producto_id: form.producto_id,
      almacen_id: form.almacen_id || null,
      tipo_movimiento: form.tipo_movimiento,
      cantidad,
      costo_unitario: form.costo_unitario === '' ? null : Number(form.costo_unitario),
      referencia_tipo: form.referencia_tipo.trim() || null,
      observaciones: form.observaciones.trim() || null,
      usuario_id: usuarioId,
    })
    setSaving(false)
    if (error) {
      toast.error(`No se pudo registrar el movimiento: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success('Movimiento registrado y stock actualizado')
    registrarActividad(
      'Registró movimiento de inventario',
      'movimientos_inventario',
      `${formatLabel(form.tipo_movimiento)} · ${producto?.nombre ?? ''} · ${cantidad}`
    )
    setOpen(false)
    router.refresh()
  }

  async function eliminar(m: any) {
    setBusyId(m.id)
    const supabase = createClient()
    const { error } = await supabase.from('movimientos_inventario').delete().eq('id', m.id)
    setBusyId(null)
    setDeletingId(null)
    if (error) {
      toast.error(`No se pudo eliminar: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success('Movimiento eliminado y stock revertido')
    registrarActividad('Eliminó movimiento de inventario', 'movimientos_inventario', m.productos?.nombre)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card-base overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar producto, almacén, referencia…"
                className="field-input h-9 w-full pl-8"
              />
            </div>
            <select
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value)}
              className="field-select h-9 w-auto text-[13px]"
              aria-label="Filtrar por tipo"
            >
              <option value="">Todos los tipos</option>
              {TIPOS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label.split(' (')[0]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => openCreate('entrada')}>
              <ArrowDownToLine className="h-4 w-4" strokeWidth={1.5} /> Entrada
            </Button>
            <Button variant="outline" size="sm" onClick={() => openCreate('salida')}>
              <ArrowUpFromLine className="h-4 w-4" strokeWidth={1.5} /> Salida
            </Button>
            <Button size="sm" onClick={() => openCreate('ajuste')}>
              <Plus className="h-4 w-4" strokeWidth={1.5} /> Movimiento
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium">Sin movimientos para mostrar</p>
            <p className="mt-1 text-sm text-ink-muted">
              Registra entradas y salidas para mantener actualizado el stock.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Producto</th>
                  <th>Almacén</th>
                  <th>Tipo</th>
                  <th className="text-right">Cantidad</th>
                  <th className="text-right">Costo unit.</th>
                  <th>Referencia</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td className="num text-xs text-ink-secondary">{formatDateTime(m.creado_en)}</td>
                    <td>
                      <p className="font-medium">{m.productos?.nombre ?? 'Producto'}</p>
                      <p className="num text-xs text-ink-muted">{m.productos?.codigo}</p>
                    </td>
                    <td>{m.almacenes?.nombre ?? '—'}</td>
                    <td>
                      <Badge variant={TIPO_VARIANT[m.tipo_movimiento] ?? 'neutral'}>
                        {formatLabel(m.tipo_movimiento)}
                      </Badge>
                    </td>
                    <td className="num text-right font-medium">
                      {m.tipo_movimiento === 'entrada' ? '+' : m.tipo_movimiento === 'salida' ? '−' : ''}
                      {formatNumber(Math.abs(Number(m.cantidad)))}
                    </td>
                    <td className="num text-right text-ink-secondary">
                      {m.costo_unitario != null ? formatGs(m.costo_unitario) : '—'}
                    </td>
                    <td className="text-xs text-ink-secondary">
                      {m.referencia_tipo ?? '—'}
                      {m.observaciones ? <span className="block text-ink-muted">{m.observaciones}</span> : null}
                    </td>
                    <td>
                      <div className="flex justify-end">
                        {deletingId === m.id ? (
                          <div className="flex items-center gap-1">
                            <Button variant="danger" size="sm" disabled={busyId === m.id} onClick={() => eliminar(m)}>
                              Sí
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeletingId(null)}>
                              No
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingId(m.id)}
                            title="Eliminar movimiento (revierte stock)"
                            aria-label="Eliminar movimiento"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </Button>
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
          {filtered.length} {filtered.length === 1 ? 'movimiento' : 'movimientos'}
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 sm:items-center">
          <div className="absolute inset-0" onClick={() => !saving && setOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nuevo movimiento de inventario"
            className="relative z-10 w-full max-w-lg animate-fade-rise rounded-panel border border-line bg-paper-raised shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="text-sm font-semibold">Nuevo movimiento de inventario</h2>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Cerrar" disabled={saving}>
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <Field label="Producto" required className="sm:col-span-2">
                <Select value={form.producto_id} onChange={(e) => onProducto(e.target.value)} required>
                  <option value="">Seleccionar producto…</option>
                  {productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} · {p.nombre} (stock: {formatNumber(p.stock_actual)} {p.unidad})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tipo de movimiento" required>
                <Select value={form.tipo_movimiento} onChange={(e) => set('tipo_movimiento', e.target.value)}>
                  {TIPOS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Almacén">
                <Select value={form.almacen_id} onChange={(e) => set('almacen_id', e.target.value)}>
                  <option value="">Sin almacén</option>
                  {almacenes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label={form.tipo_movimiento === 'ajuste' ? 'Cantidad (con signo)' : 'Cantidad'}
                required
                hint={producto ? `Stock actual: ${formatNumber(producto.stock_actual)} ${producto.unidad}` : undefined}
              >
                <Input
                  type="number"
                  step="0.01"
                  value={form.cantidad}
                  onChange={(e) => set('cantidad', e.target.value)}
                  placeholder="0"
                  required
                />
              </Field>
              <Field label="Costo unitario (Gs.)">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.costo_unitario}
                  onChange={(e) => set('costo_unitario', e.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label="Referencia" className="sm:col-span-2" hint="Ej. Factura de compra, entrega de insumos, donación…">
                <Input
                  value={form.referencia_tipo}
                  onChange={(e) => set('referencia_tipo', e.target.value)}
                  placeholder="Factura 001-001-0000123"
                />
              </Field>
              <Field label="Observaciones" className="sm:col-span-2">
                <Textarea
                  value={form.observaciones}
                  onChange={(e) => set('observaciones', e.target.value)}
                  className="min-h-[60px]"
                />
              </Field>
              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                <Button variant="outline" type="button" onClick={() => setOpen(false)} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Registrando…' : 'Registrar movimiento'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
