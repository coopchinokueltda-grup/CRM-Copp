'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatGs, todayISO } from '@/lib/utils'

interface ContribOption {
  id: string
  razon_social: string
  ruc: string
}
interface Linea {
  key: string
  cuenta_id: string
  debe: string
  haber: string
}

let seq = 0
function nuevaLinea(): Linea {
  seq += 1
  return { key: `l${seq}`, cuenta_id: '', debe: '', haber: '' }
}

export function AsientoForm({
  contribuyentes,
  preselected,
}: {
  contribuyentes: ContribOption[]
  preselected?: string
}) {
  const router = useRouter()
  const [contribuyenteId, setContribuyenteId] = useState(preselected ?? '')
  const [fecha, setFecha] = useState(todayISO())
  const [descripcion, setDescripcion] = useState('')
  const [lineas, setLineas] = useState<Linea[]>([nuevaLinea(), nuevaLinea()])
  const [cuentas, setCuentas] = useState<any[]>([])
  const [ejercicios, setEjercicios] = useState<any[]>([])
  const [ejercicioId, setEjercicioId] = useState('')
  const [loadingCuentas, setLoadingCuentas] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    if (!contribuyenteId) {
      setCuentas([])
      setEjercicios([])
      setEjercicioId('')
      return
    }
    setLoadingCuentas(true)
    const supabase = createClient()
    Promise.all([
      supabase
        .from('cuentas')
        .select('id, codigo, nombre, tipo, imputable')
        .eq('contribuyente_id', contribuyenteId)
        .order('codigo', { ascending: true }),
      supabase
        .from('ejercicios')
        .select('id, anio, fecha_apertura, fecha_cierre')
        .eq('contribuyente_id', contribuyenteId)
        .order('anio', { ascending: false }),
    ]).then(([c, e]) => {
      if (!active) return
      setCuentas(c.data ?? [])
      setEjercicios(e.data ?? [])
      const year = Number(fecha.slice(0, 4))
      const ej = (e.data ?? []).find((x: any) => x.anio === year) ?? (e.data ?? [])[0]
      setEjercicioId(ej?.id ?? '')
      setLoadingCuentas(false)
    })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contribuyenteId])

  const totalDebe = useMemo(
    () => lineas.reduce((s, l) => s + (Number(l.debe) || 0), 0),
    [lineas]
  )
  const totalHaber = useMemo(
    () => lineas.reduce((s, l) => s + (Number(l.haber) || 0), 0),
    [lineas]
  )
  const cuadra = Math.abs(totalDebe - totalHaber) < 0.01 && totalDebe > 0
  const cuentasImputables = useMemo(() => cuentas.filter((c) => c.imputable !== false), [cuentas])

  function setLinea(key: string, patch: Partial<Linea>) {
    setLineas((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  function addLinea() {
    setLineas((prev) => [...prev, nuevaLinea()])
  }

  function removeLinea(key: string) {
    setLineas((prev) => (prev.length <= 2 ? prev : prev.filter((l) => l.key !== key)))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    if (!descripcion.trim()) {
      toast.error('Ingresa una descripción del asiento')
      return
    }
    const validas = lineas.filter((l) => l.cuenta_id && (Number(l.debe) > 0 || Number(l.haber) > 0))
    if (validas.length < 2) {
      toast.error('El asiento requiere al menos dos líneas con cuenta y monto')
      return
    }
    if (validas.some((l) => Number(l.debe) > 0 && Number(l.haber) > 0)) {
      toast.error('Una línea no puede tener débito y crédito a la vez')
      return
    }
    if (!cuadra) {
      toast.error(
        `El asiento no cuadra: debe ${formatGs(totalDebe)} vs haber ${formatGs(totalHaber)}`
      )
      return
    }
    setSaving(true)
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { data: existentes } = await supabase
      .from('asientos')
      .select('numero')
      .eq('contribuyente_id', contribuyenteId)
      .order('numero', { ascending: false })
      .limit(1)
    const numero = Number(existentes?.[0]?.numero ?? 0) + 1

    const { data: asiento, error } = await supabase
      .from('asientos')
      .insert({
        contribuyente_id: contribuyenteId,
        ejercicio_id: ejercicioId || null,
        numero,
        fecha,
        descripcion: descripcion.trim(),
        created_by: user?.id ?? null,
      })
      .select('id')
      .single()

    if (error || !asiento) {
      setSaving(false)
      toast.error(`No se pudo crear el asiento: ${error?.message ?? 'error desconocido'}`)
      return
    }

    const { error: detError } = await supabase.from('asiento_detalles').insert(
      validas.map((l) => ({
        asiento_id: asiento.id,
        cuenta_id: l.cuenta_id,
        debe: Number(l.debe) || 0,
        haber: Number(l.haber) || 0,
      }))
    )

    if (detError) {
      await supabase.from('asientos').delete().eq('id', asiento.id)
      setSaving(false)
      toast.error(`No se pudieron guardar las líneas: ${detError.message}`)
      return
    }

    setSaving(false)
    toast.success(`Asiento N° ${numero} registrado`)
    registrarActividad('Registró asiento contable', 'asientos', `Asiento N° ${numero} · ${descripcion.trim()}`)
    router.push(`/asientos/${asiento.id}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl">
      <Card>
        <CardHeader>
          <CardTitle>Datos generales</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Contribuyente" required className="sm:col-span-2">
            <Select
              value={contribuyenteId}
              onChange={(e) => setContribuyenteId(e.target.value)}
              required
            >
              <option value="">Seleccionar contribuyente…</option>
              {contribuyentes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razon_social} · {c.ruc}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </Field>
          <Field label="Ejercicio fiscal" hint={ejercicios.length === 0 ? 'Sin ejercicios definidos' : undefined}>
            <Select value={ejercicioId} onChange={(e) => setEjercicioId(e.target.value)}>
              <option value="">Sin ejercicio</option>
              {ejercicios.map((ej) => (
                <option key={ej.id} value={ej.id}>
                  {ej.anio}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Descripción / concepto" required className="sm:col-span-2 lg:col-span-4">
            <Input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Compra de mercaderías al contado según factura 001-001-0000123"
              required
            />
          </Field>
        </CardContent>
      </Card>

      <Card className="mt-5">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Líneas del asiento</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addLinea}>
            <Plus className="h-4 w-4" strokeWidth={1.5} /> Agregar línea
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {!contribuyenteId ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">
              Selecciona un contribuyente para cargar su plan de cuentas.
            </p>
          ) : loadingCuentas ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">Cargando cuentas…</p>
          ) : cuentas.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">
              Este contribuyente no tiene cuentas. Crea su plan de cuentas en{' '}
              <Link href="/cuentas" className="font-medium text-accent hover:underline">
                Plan de cuentas
              </Link>
              .
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="w-10">#</th>
                    <th>Cuenta contable</th>
                    <th className="w-40 text-right">Debe (Gs.)</th>
                    <th className="w-40 text-right">Haber (Gs.)</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((l, i) => (
                    <tr key={l.key}>
                      <td className="num text-ink-muted">{i + 1}</td>
                      <td>
                        <Select
                          value={l.cuenta_id}
                          onChange={(e) => setLinea(l.key, { cuenta_id: e.target.value })}
                          aria-label={`Cuenta de la línea ${i + 1}`}
                        >
                          <option value="">Seleccionar cuenta…</option>
                          {cuentasImputables.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.codigo} · {c.nombre}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={l.debe}
                          onChange={(e) =>
                            setLinea(l.key, {
                              debe: e.target.value,
                              haber: e.target.value ? '' : l.haber,
                            })
                          }
                          placeholder="0"
                          className="text-right"
                          aria-label={`Debe línea ${i + 1}`}
                        />
                      </td>
                      <td>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={l.haber}
                          onChange={(e) =>
                            setLinea(l.key, {
                              haber: e.target.value,
                              debe: e.target.value ? '' : l.debe,
                            })
                          }
                          placeholder="0"
                          className="text-right"
                          aria-label={`Haber línea ${i + 1}`}
                        />
                      </td>
                      <td>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLinea(l.key)}
                          disabled={lineas.length <= 2}
                          aria-label="Quitar línea"
                          title="Quitar línea"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line-strong bg-paper-sunken/60">
                    <td colSpan={2} className="px-4 py-3 text-sm font-medium">
                      Totales
                    </td>
                    <td className="num px-4 py-3 text-right text-sm font-semibold">
                      {formatGs(totalDebe)}
                    </td>
                    <td className="num px-4 py-3 text-right text-sm font-semibold">
                      {formatGs(totalHaber)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          {totalDebe === 0 && totalHaber === 0 ? (
            <span className="text-ink-muted">Ingresa los importes de cada línea.</span>
          ) : cuadra ? (
            <span className="font-medium text-accent">El asiento cuadra (debe = haber).</span>
          ) : (
            <span className="font-medium text-danger">
              Diferencia: {formatGs(totalDebe - totalHaber)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link href="/asientos">
            <Button variant="ghost" type="button">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
            </Button>
          </Link>
          <Button type="submit" disabled={saving || !cuadra || !contribuyenteId}>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            {saving ? 'Guardando…' : 'Registrar asiento'}
          </Button>
        </div>
      </div>
    </form>
  )
}
