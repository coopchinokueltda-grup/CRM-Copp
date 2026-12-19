'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatGs, formatNumber, todayISO } from '@/lib/utils'

interface Item {
  key: string
  producto_id: string
  cantidad: string
  costo_unitario: string
}

let seq = 0
function nuevoItem(): Item {
  seq += 1
  return { key: `i${seq}`, producto_id: '', cantidad: '1', costo_unitario: '' }
}

const TIPOS_FIN = [
  { value: 'contado', label: 'Contado' },
  { value: 'credito', label: 'Crédito (genera financiamiento y pagaré)' },
  { value: 'subsidio', label: 'Subsidio' },
  { value: 'mixto', label: 'Mixto (genera financiamiento y pagaré)' },
]

export function EntregaForm({
  socios,
  contratos,
  productos,
  almacenes,
  tecnicos,
  usuarioId,
  sugeridoPagare,
}: {
  socios: { id: string; nro_socio: number; nombre_completo: string }[]
  contratos: { id: string; numero: string; socio_id: string }[]
  productos: { id: string; codigo: string; nombre: string; unidad: string; stock_actual: number; costo_unitario: number }[]
  almacenes: { id: string; nombre: string }[]
  tecnicos: { id: string; nombre: string }[]
  usuarioId: string | null
  sugeridoPagare: string
}) {
  const router = useRouter()
  const [socioId, setSocioId] = useState('')
  const [contratoId, setContratoId] = useState('')
  const [fecha, setFecha] = useState(todayISO())
  const [tipoFinanciamiento, setTipoFinanciamiento] = useState('contado')
  const [tecnicoId, setTecnicoId] = useState(usuarioId ?? '')
  const [almacenId, setAlmacenId] = useState(almacenes[0]?.id ?? '')
  const [pagareNumero, setPagareNumero] = useState(sugeridoPagare)
  const [observaciones, setObservaciones] = useState('')
  const [items, setItems] = useState<Item[]>([nuevoItem()])
  const [saving, setSaving] = useState(false)

  const contratosSocio = useMemo(
    () => contratos.filter((c) => c.socio_id === socioId),
    [contratos, socioId]
  )

  const productMap = useMemo(() => {
    const map = new Map<string, (typeof productos)[number]>()
    productos.forEach((p) => map.set(p.id, p))
    return map
  }, [productos])

  const total = useMemo(
    () =>
      items.reduce(
        (s, i) => s + (Number(i.cantidad) || 0) * (Number(i.costo_unitario) || 0),
        0
      ),
    [items]
  )

  const generaFinanciamiento = tipoFinanciamiento === 'credito' || tipoFinanciamiento === 'mixto'

  function setItem(key: string, patch: Partial<Item>) {
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  }

  function onProducto(key: string, productoId: string) {
    const p = productMap.get(productoId)
    setItem(key, {
      producto_id: productoId,
      costo_unitario: p ? String(p.costo_unitario ?? 0) : '',
    })
  }

  function addItem() {
    setItems((prev) => [...prev, nuevoItem()])
  }

  function removeItem(key: string) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((i) => i.key !== key)))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!socioId) {
      toast.error('Selecciona el socio que recibe los insumos')
      return
    }
    const validos = items.filter((i) => i.producto_id && Number(i.cantidad) > 0)
    if (validos.length === 0) {
      toast.error('Agrega al menos un producto con cantidad mayor a cero')
      return
    }

    // Validar stock agregado por producto
    const pedido = new Map<string, number>()
    for (const i of validos) {
      pedido.set(i.producto_id, (pedido.get(i.producto_id) ?? 0) + Number(i.cantidad))
    }
    for (const [productoId, cantidad] of pedido) {
      const p = productMap.get(productoId)
      if (!p) continue
      if (cantidad > Number(p.stock_actual)) {
        toast.error(
          `Stock insuficiente de ${p.nombre}: disponible ${formatNumber(p.stock_actual)} ${p.unidad}, solicitado ${formatNumber(cantidad)}`
        )
        return
      }
    }

    if (pageNeedsPagare(generaFinanciamiento) && !pagareNumero.trim()) {
      toast.error('Ingresa el número de pagaré')
      return
    }

    setSaving(true)
    const supabase = createClient()

    const { data: entrega, error: e1 } = await supabase
      .from('entregas_insumos')
      .insert({
        socio_id: socioId,
        contrato_id: contratoId || null,
        fecha,
        tipo_financiamiento: tipoFinanciamiento,
        tecnico_id: tecnicoId || null,
      })
      .select('id')
      .single()

    if (e1 || !entrega) {
      setSaving(false)
      toast.error(`No se pudo crear la entrega: ${e1?.message ?? 'error desconocido'}`)
      return
    }

    const { error: e2 } = await supabase.from('entrega_detalles').insert(
      validos.map((i) => ({
        entrega_id: entrega.id,
        producto_id: i.producto_id,
        cantidad: Number(i.cantidad),
        costo_unitario: Number(i.costo_unitario) || 0,
        subtotal: Number(i.cantidad) * (Number(i.costo_unitario) || 0),
      }))
    )

    if (e2) {
      await supabase.from('entregas_insumos').delete().eq('id', entrega.id)
      setSaving(false)
      toast.error(`No se guardaron los ítems: ${e2.message}`)
      return
    }

    const { error: e3 } = await supabase.from('movimientos_inventario').insert(
      validos.map((i) => ({
        producto_id: i.producto_id,
        almacen_id: almacenId || null,
        tipo_movimiento: 'salida',
        cantidad: Number(i.cantidad),
        costo_unitario: Number(i.costo_unitario) || null,
        referencia_tipo: 'Entrega de insumos',
        referencia_id: entrega.id,
        observaciones: observaciones.trim() || null,
        usuario_id: usuarioId,
      }))
    )

    if (e3) {
      await supabase.from('entregas_insumos').delete().eq('id', entrega.id)
      setSaving(false)
      toast.error(`No se pudo descontar el stock: ${e3.message}`)
      return
    }

    if (generaFinanciamiento && total > 0) {
      const { data: fin, error: e4 } = await supabase
        .from('financiamientos')
        .insert({
          entrega_id: entrega.id,
          socio_id: socioId,
          monto_total: total,
          interes: 0,
          saldo_pendiente: total,
          estado: 'pendiente',
        })
        .select('id')
        .single()

      if (e4 || !fin) {
        toast.warning(`Entrega registrada, pero no se creó el financiamiento: ${e4?.message ?? ''}`)
      } else {
        const { error: e5 } = await supabase.from('pagares').insert({
          numero: pagareNumero.trim(),
          financiamiento_id: fin.id,
          socio_id: socioId,
          monto: total,
          saldo: total,
          fecha_emision: fecha,
          estado: 'pendiente',
        })
        if (e5) {
          toast.warning(`Financiamiento creado, pero el pagaré no: ${e5.message}`)
        }
      }
    }

    setSaving(false)
    toast.success('Entrega registrada, stock descontado')
    registrarActividad(
      'Registró entrega de insumos',
      'entregas_insumos',
      `${validos.length} ítems · ${formatGs(total)} · ${tipoFinanciamiento}`
    )
    router.push('/entregas')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl">
      <Card>
        <CardHeader>
          <CardTitle>Datos de la entrega</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Socio" required className="sm:col-span-2 lg:col-span-1">
            <Select
              value={socioId}
              onChange={(e) => {
                setSocioId(e.target.value)
                setContratoId('')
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
          <Field label="Contrato" hint={socioId && contratosSocio.length === 0 ? 'El socio no tiene contratos.' : undefined}>
            <Select value={contratoId} onChange={(e) => setContratoId(e.target.value)} disabled={!socioId}>
              <option value="">Sin contrato</option>
              {contratosSocio.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.numero}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha de entrega" required>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </Field>
          <Field label="Tipo de financiamiento" required>
            <Select
              value={tipoFinanciamiento}
              onChange={(e) => setTipoFinanciamiento(e.target.value)}
            >
              {TIPOS_FIN.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Técnico responsable">
            <Select value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)}>
              <option value="">Sin asignar</option>
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre || 'Usuario'}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Almacén de salida">
            <Select value={almacenId} onChange={(e) => setAlmacenId(e.target.value)}>
              <option value="">Sin almacén</option>
              {almacenes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </Select>
          </Field>

          {generaFinanciamiento && (
            <div className="rounded-control border border-warning/30 bg-warning/5 p-3 sm:col-span-2 lg:col-span-3">
              <p className="text-xs text-ink-secondary">
                Esta entrega se registrará como deuda del socio por{' '}
                <strong className="num text-ink">{formatGs(total)}</strong>, con su pagaré asociado.
              </p>
              <div className="mt-3 max-w-xs">
                <Field label="Número de pagaré" required>
                  <Input
                    value={pagareNumero}
                    onChange={(e) => setPagareNumero(e.target.value)}
                    required
                  />
                </Field>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-5">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Insumos entregados</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="h-4 w-4" strokeWidth={1.5} /> Agregar ítem
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="w-10">#</th>
                  <th>Producto</th>
                  <th className="w-32 text-right">Cantidad</th>
                  <th className="w-40 text-right">Costo unitario (Gs.)</th>
                  <th className="w-36 text-right">Subtotal</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => {
                  const p = productMap.get(it.producto_id)
                  const subtotal = (Number(it.cantidad) || 0) * (Number(it.costo_unitario) || 0)
                  return (
                    <tr key={it.key}>
                      <td className="num text-ink-muted">{idx + 1}</td>
                      <td>
                        <Select
                          value={it.producto_id}
                          onChange={(e) => onProducto(it.key, e.target.value)}
                          aria-label={`Producto del ítem ${idx + 1}`}
                        >
                          <option value="">Seleccionar producto…</option>
                          {productos.map((pr) => (
                            <option key={pr.id} value={pr.id} disabled={Number(pr.stock_actual) <= 0}>
                              {pr.codigo} · {pr.nombre} ({formatNumber(pr.stock_actual)} {pr.unidad})
                            </option>
                          ))}
                        </Select>
                        {p && (
                          <p className="mt-1 text-[11px] text-ink-muted">
                            Disponible: {formatNumber(p.stock_actual)} {p.unidad}
                          </p>
                        )}
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={it.cantidad}
                          onChange={(e) => setItem(it.key, { cantidad: e.target.value })}
                          className="text-right"
                          aria-label={`Cantidad del ítem ${idx + 1}`}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={it.costo_unitario}
                          onChange={(e) => setItem(it.key, { costo_unitario: e.target.value })}
                          className="text-right"
                          aria-label={`Costo del ítem ${idx + 1}`}
                        />
                      </td>
                      <td className="num text-right font-medium">{formatGs(subtotal)}</td>
                      <td>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(it.key)}
                          disabled={items.length <= 1}
                          aria-label="Quitar ítem"
                          title="Quitar ítem"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-line-strong bg-paper-sunken/60">
                  <td colSpan={4} className="px-4 py-3 text-right text-sm font-medium">
                    Total de la entrega
                  </td>
                  <td className="num px-4 py-3 text-right text-sm font-semibold">{formatGs(total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="mt-5">
        <Field label="Observaciones">
          <Textarea
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className="min-h-[60px]"
            placeholder="Detalle adicional de la entrega"
          />
        </Field>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Link href="/entregas">
          <Button variant="ghost" type="button">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
          </Button>
        </Link>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? 'Registrando…' : 'Registrar entrega'}
        </Button>
      </div>
    </form>
  )
}

function pageNeedsPagare(genera: boolean) {
  return genera
}
