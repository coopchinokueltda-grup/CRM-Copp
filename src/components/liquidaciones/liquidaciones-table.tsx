'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search, FileText, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { generateReciboPDF } from '@/lib/utils/pdf'
import { formatDateTime, formatGs } from '@/lib/utils'

export function LiquidacionesTable({ liquidaciones }: { liquidaciones: any[] }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [filtro, setFiltro] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return liquidaciones.filter((l) => {
      if (filtro === 'pendientes' && l.pagada) return false
      if (filtro === 'pagadas' && !l.pagada) return false
      if (!q) return true
      return [l.socios?.nombre_completo, String(l.socios?.nro_socio ?? '')]
        .some((v) => String(v ?? '').toLowerCase().includes(q))
    })
  }, [liquidaciones, query, filtro])

  async function marcarPagada(l: any) {
    setBusyId(l.id)
    const supabase = createClient()
    const { error } = await supabase
      .from('liquidaciones')
      .update({ pagada: true, fecha_pago: new Date().toISOString() })
      .eq('id', l.id)
    setBusyId(null)
    if (error) {
      toast.error(`No se pudo actualizar: ${error.message}`)
      return
    }
    toast.success('Liquidación marcada como pagada')
    registrarActividad('Marcó liquidación pagada', 'liquidaciones', l.socios?.nombre_completo)
    router.refresh()
  }

  function comprobante(l: any) {
    generateReciboPDF({
      nroComprobante: `LIQ-${String(l.id).slice(0, 8).toUpperCase()}`,
      fecha: formatDateTime(l.creado_en),
      socio: l.socios?.nombre_completo ?? 'Socio',
      socioNro: l.socios?.nro_socio ?? 0,
      items: [
        { descripcion: 'Producción bruta de cosecha', monto: Number(l.total_produccion) },
        { descripcion: `Descuento (${Number(l.descuento_porcentaje)}%)`, monto: -Number(l.descuento_importe) },
        { descripcion: 'Producción neta', monto: Number(l.produccion_neta) },
        {
          descripcion: `Amortización de deuda (${Number(l.porcentaje_amortizacion)}%)`,
          monto: -Number(l.importe_amortizado),
        },
        { descripcion: 'Deuda anterior', monto: Number(l.deuda_anterior) },
      ],
      total: Number(l.importe_recibido),
    })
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
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          className="field-select h-9 w-auto text-[13px] sm:ml-auto"
          aria-label="Filtrar liquidaciones"
        >
          <option value="">Todas</option>
          <option value="pendientes">Pendientes de pago</option>
          <option value="pagadas">Pagadas</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium">Sin liquidaciones para mostrar</p>
          <p className="mt-1 text-sm text-ink-muted">
            {liquidaciones.length === 0
              ? 'Calcula una liquidación de cosecha para amortizar deuda y obtener el saldo a pagar al socio.'
              : 'Ajusta la búsqueda o el filtro.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Socio</th>
                <th className="text-right">Producción</th>
                <th className="text-right">Deuda anterior</th>
                <th className="text-right">Amortizado</th>
                <th className="text-right">A recibir</th>
                <th>Estado</th>
                <th className="text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="num text-xs text-ink-secondary">{formatDateTime(l.creado_en)}</td>
                  <td>
                    <Link href={`/socios/${l.socio_id}`} className="font-medium text-ink hover:text-accent">
                      {l.socios?.nombre_completo ?? 'Socio'}
                    </Link>
                  </td>
                  <td className="num text-right">{formatGs(l.total_produccion)}</td>
                  <td className="num text-right text-ink-secondary">{formatGs(l.deuda_anterior)}</td>
                  <td className="num text-right">{formatGs(l.importe_amortizado)}</td>
                  <td className="num text-right font-medium">{formatGs(l.importe_recibido)}</td>
                  <td>
                    <Badge variant={l.pagada ? 'success' : 'warning'}>{l.pagada ? 'Pagada' : 'Pendiente'}</Badge>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => comprobante(l)}
                        title="Comprobante PDF"
                        aria-label="Descargar comprobante"
                      >
                        <FileText className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                      {!l.pagada && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === l.id}
                          onClick={() => marcarPagada(l)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          {busyId === l.id ? '…' : 'Pagada'}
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
        {filtered.length} {filtered.length === 1 ? 'liquidación' : 'liquidaciones'}
      </div>
    </div>
  )
}
