'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ListPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Select } from '@/components/ui/input'
import { registrarActividad } from '@/lib/auditoria'

export function InicializarPlan({
  contribuyentes,
}: {
  contribuyentes: { id: string; razon_social: string }[]
}) {
  const router = useRouter()
  const [contribuyenteId, setContribuyenteId] = useState(contribuyentes[0]?.id ?? '')
  const [loading, setLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  function pedirConfirmacion() {
    if (!contribuyenteId) {
      toast.error('Selecciona un contribuyente')
      return
    }
    setConfirmOpen(true)
  }

  async function inicializar() {
    const nombre = contribuyentes.find((c) => c.id === contribuyenteId)?.razon_social ?? ''
    setLoading(true)
    try {
      const res = await fetch('/api/contabilidad/plan-cuentas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contribuyente_id: contribuyenteId }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        toast.error(json.error || 'No se pudo inicializar el plan de cuentas')
        return
      }
      setConfirmOpen(false)
      toast.success(`Plan de cuentas creado (${json.creadas} cuentas)`)
      registrarActividad('Inicializó plan de cuentas estándar', 'cuentas', nombre)
      router.refresh()
    } catch (e: any) {
      toast.error(`Error de conexión: ${e?.message ?? 'intenta nuevamente'}`)
    } finally {
      setLoading(false)
    }
  }

  if (contribuyentes.length === 0) return null
  const nombreSel = contribuyentes.find((c) => c.id === contribuyenteId)?.razon_social ?? ''

  return (
    <div className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="field-label">Contribuyentes sin plan de cuentas</span>
        <Select value={contribuyenteId} onChange={(e) => setContribuyenteId(e.target.value)}>
          {contribuyentes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.razon_social}
            </option>
          ))}
        </Select>
      </label>
      <Button onClick={pedirConfirmacion} disabled={loading}>
        <ListPlus className="h-4 w-4" strokeWidth={1.5} />
        {loading ? 'Creando plan…' : 'Inicializar plan estándar'}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Inicializar plan de cuentas"
        description={
          <>
            Se crearán las 27 cuentas base (Activo, Pasivo, Patrimonio, Ingresos y Egresos) para{' '}
            <strong>{nombreSel}</strong>.
          </>
        }
        confirmLabel="Crear cuentas"
        variant="primary"
        loading={loading}
        onConfirm={inicializar}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
