'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Select } from '@/components/ui/input'
import { registrarActividad } from '@/lib/auditoria'

export function SincronizarAsientos({
  contribuyentes,
  initialContribuyente,
}: {
  contribuyentes: { id: string; razon_social: string }[]
  initialContribuyente?: string
}) {
  const router = useRouter()
  const [contribuyenteId, setContribuyenteId] = useState(initialContribuyente || contribuyentes[0]?.id || '')
  const [loading, setLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  if (contribuyentes.length === 0) return null
  const nombreSel = contribuyentes.find((c) => c.id === contribuyenteId)?.razon_social ?? ''

  function pedirConfirmacion() {
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    setConfirmOpen(true)
  }

  async function sincronizar() {
    const nombre = nombreSel
    setLoading(true)
    try {
      const res = await fetch('/api/contabilidad/asientos/sincronizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contribuyente_id: contribuyenteId }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        toast.error(json.error || 'No se pudieron sincronizar los asientos')
        return
      }
      setConfirmOpen(false)
      const creados = Number(json.creados ?? 0)
      const ya = Number(json.yaExistian ?? 0)
      const omitidos = Number(json.omitidos ?? 0)
      const avisos = Array.isArray(json.avisos) ? json.avisos : []
      if (creados === 0 && avisos.length === 0) {
        toast.info(omitidos > 0 ? `No hay comprobantes para asentar (${omitidos} omitidos).` : 'Todas las compras y ventas ya tienen asiento.')
      } else {
        toast.success(
          `${creados} asiento${creados !== 1 ? 's' : ''} creado${creados !== 1 ? 's' : ''} · ${ya} ya existían${
            omitidos > 0 ? ` · ${omitidos} omitidos` : ''
          }`
        )
      }
      if (avisos.length > 0) {
        toast.warning(`${avisos.length} comprobante${avisos.length !== 1 ? 's' : ''} sin asiento: ${avisos[0].motivo}`)
      }
      if (creados > 0) {
        registrarActividad('Sincronizó asientos faltantes', 'asientos', `${nombre} · ${creados} creados`)
      }
      router.refresh()
    } catch (e: any) {
      toast.error(`Error de conexión: ${e?.message ?? 'intenta nuevamente'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="field-label">Sincronizar compras y ventas sin asiento</span>
        <Select value={contribuyenteId} onChange={(e) => setContribuyenteId(e.target.value)}>
          {contribuyentes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.razon_social}
            </option>
          ))}
        </Select>
      </label>
      <Button variant="outline" onClick={pedirConfirmacion} disabled={loading}>
        <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} strokeWidth={1.5} />
        {loading ? 'Sincronizando…' : 'Generar asientos faltantes'}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Generar asientos automáticos"
        description={
          <>
            Se generarán los asientos de las compras y ventas sin asiento de{' '}
            <strong>{nombreSel}</strong> usando las cuentas estándar del plan (Caja, IVA Crédito/Débito, Compras/Ventas).
          </>
        }
        confirmLabel="Generar asientos"
        variant="primary"
        loading={loading}
        onConfirm={sincronizar}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
