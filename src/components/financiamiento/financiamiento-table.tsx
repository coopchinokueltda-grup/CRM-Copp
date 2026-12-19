'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, HandCoins, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import { formatDate, formatGs, formatLabel, todayISO } from '@/lib/utils'

function estadoEfectivo(f: any): string {
  if (f.estado === 'pendiente' && f.fecha_vencimiento && f.fecha_vencimiento < todayISO()) return 'vencida'
  return f.estado
}

export function FinanciamientoTable({ financiamientos }: { financiamientos: any[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [estado, setEstado] = useState('')
  const [abono, setAbono] = useState<any | null>(null)
  const [montoAbono, setMontoAbono] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    if (!abono) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) setAbono(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [abono, saving])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return financiamientos.filter((f) => {
      const ef = estadoEfectivo(f)
      if (estado && ef !== estado) return false
      if (!q) return true
      return [f.socios?.nombre_completo, String(f.monto_total), String(f.socios?.nro_socio ?? '')]
        .some((v) => String(v ?? '').toLowerCase().includes(q))
    })
  }, [financiamientos, query, estado])

  async function registrarAbono(e: React.FormEvent) {
    e.preventDefault()
    if (!abono) return
    const monto = Number(montoAbono)
    if (!Number.isFinite(monto) || monto <= 0) {
      toast.error('Ingresa un monto válido')
      return
    }
    const saldo = Number(abono.saldo_pendiente)
    const aplicado = Math.min(monto, saldo)
    const nuevoSaldo = Math.max(0, saldo - aplicado)
    const nuevoEstado = nuevoSaldo === 0 ? 'pagada' : 'pendiente'

    setSaving(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('financiamientos')
      .update({ saldo_pendiente: nuevoSaldo, estado: nuevoEstado })
      .eq('id', abono.id)
    if (error) {
      setSaving(false)
      toast.error(`No se pudo registrar el abono: ${error.message}`)
      return
    }
    await supabase
      .from('pagares')
      .update({ saldo: nuevoSaldo, estado: nuevoEstado })
      .eq('financiamiento_id', abono.id)
    setSaving(false)
    toast.success(`Abono aplicado: ${formatGs(aplicado)}${monto > saldo ? ' (saldo cancelado)' : ''}`)
    registrarActividad('Registró abono', 'financiamientos', `${formatGs(aplicado)} · ${abono.socios?.nombre_completo ?? ''}`)
    setAbono(null)
    setMontoAbono('')
    router.refresh()
  }

  async function eliminar(id: string) {
    setBusyId(id)
    const supabase = createClient()
    const { error } = await supabase.from('financiamientos').delete().eq('id', id)
    setBusyId(null)
    setDeletingId(null)
    if (error) {
      toast.error(`No se pudo eliminar: ${traducirErrorSupabase(error)}`)
      return
    }
    toast.success('Financiamiento eliminado')
    registrarActividad('Eliminó financiamiento', 'financiamientos', id)
    router.refresh()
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar socio…"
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
          <option value="pendiente">Pendientes</option>
          <option value="vencida">Vencidas</option>
          <option value="pagada">Pagadas</option>
          <option value="refinanciada">Refinanciadas</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin financiamientos para mostrar</p>
          <p className="mt-1 text-sm text-ink-muted">
            {financiamientos.length === 0
              ? 'Registra un financiamiento para llevar el control de la deuda del socio.'
              : 'Ajusta la búsqueda o el filtro.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Socio</th>
                <th className="text-right">Monto</th>
                <th className="text-right">Interés</th>
                <th className="text-right">Saldo pendiente</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => {
                const ef = estadoEfectivo(f)
                const total = Number(f.monto_total) || 1
                const pagadoPct = Math.min(100, Math.max(0, ((total - Number(f.saldo_pendiente)) / total) * 100))
                return (
                  <tr key={f.id}>
                    <td>
                      <Link href={`/socios/${f.socio_id}`} className="font-medium text-ink hover:text-accent">
                        {f.socios?.nombre_completo ?? 'Socio'}
                      </Link>
                      <p className="num text-xs text-ink-muted">
                        N° {String(f.socios?.nro_socio ?? '').padStart(4, '0')}
                      </p>
                    </td>
                    <td className="num text-right">{formatGs(f.monto_total)}</td>
                    <td className="num text-right text-ink-secondary">{Number(f.interes ?? 0)}%</td>
                    <td className="text-right">
                      <span className="num font-medium">{formatGs(f.saldo_pendiente)}</span>
                      <div className="ml-auto mt-1 h-1 w-24 rounded-full bg-paper-sunken">
                        <div className="h-1 rounded-full bg-accent/70" style={{ width: `${pagadoPct}%` }} />
                      </div>
                    </td>
                    <td className="num text-ink-secondary">{formatDate(f.fecha_vencimiento)}</td>
                    <td>
                      <Badge
                        variant={
                          ef === 'pagada'
                            ? 'success'
                            : ef === 'vencida'
                              ? 'danger'
                              : ef === 'refinanciada'
                                ? 'default'
                                : 'warning'
                        }
                      >
                        {formatLabel(ef)}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {Number(f.saldo_pendiente) > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAbono(f)
                              setMontoAbono('')
                            }}
                          >
                            <HandCoins className="h-3.5 w-3.5" strokeWidth={1.5} /> Abonar
                          </Button>
                        )}
                        {deletingId === f.id ? (
                          <div className="flex items-center gap-1">
                            <Button variant="danger" size="sm" onClick={() => eliminar(f.id)} disabled={busyId === f.id}>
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
                            onClick={() => setDeletingId(f.id)}
                            title="Eliminar"
                            aria-label="Eliminar financiamiento"
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
        {filtered.length} {filtered.length === 1 ? 'financiamiento' : 'financiamientos'}
      </div>

      {abono && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
          <div className="absolute inset-0" onClick={() => !saving && setAbono(null)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Registrar abono"
            className="relative z-10 w-full max-w-md animate-fade-rise rounded-panel border border-line bg-paper-raised shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="text-sm font-semibold">Registrar abono</h2>
              <Button variant="ghost" size="icon" onClick={() => setAbono(null)} aria-label="Cerrar">
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
            <form onSubmit={registrarAbono} className="space-y-4 p-5">
              <div className="rounded-control bg-paper-sunken px-4 py-3 text-sm">
                <p className="font-medium">{abono.socios?.nombre_completo}</p>
                <p className="num mt-1 text-ink-secondary">
                  Saldo pendiente: {formatGs(abono.saldo_pendiente)}
                </p>
              </div>
              <Field label="Monto del abono (Gs.)" required>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  value={montoAbono}
                  onChange={(e) => setMontoAbono(e.target.value)}
                  placeholder={String(abono.saldo_pendiente)}
                  required
                  autoFocus
                />
              </Field>
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" onClick={() => setAbono(null)} disabled={saving}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Aplicando…' : 'Aplicar abono'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
