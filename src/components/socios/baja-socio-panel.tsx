'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, FileText, UserMinus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { registrarActividad } from '@/lib/auditoria'
import { formatDate, formatGs } from '@/lib/utils'
import type { LiquidacionBaja } from '@/lib/socio-baja'

export function BajaSocioPanel({ data }: { data: LiquidacionBaja }) {
  const router = useRouter()
  const { socio, stats } = data
  const [processing, setProcessing] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const yaBaja = socio.estado_socio !== 'activo' || !socio.activo

  async function confirmarBaja() {
    setProcessing(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('socios')
      .update({
        estado_socio: 'renunciado',
        activo: false,
        actualizado_en: new Date().toISOString(),
      })
      .eq('id', socio.id)
    setProcessing(false)
    if (error) {
      toast.error(`No se pudo procesar la baja: ${traducirErrorSupabase(error)}`)
      return
    }
    setConfirmOpen(false)
    toast.success('Baja procesada. Generando constancia de liquidación…')
    await registrarActividad(
      'Procesó baja de socio',
      'socios',
      `${socio.nombre_completo} · Saldo estimado ${formatGs(stats.montoALiquidar)}`
    )
    router.push(`/socios/${socio.id}/baja/constancia`)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/socios/${socio.id}`}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver al expediente
        </Link>
        <Link
          href={`/socios/${socio.id}/baja/constancia`}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"
        >
          <FileText className="h-4 w-4" strokeWidth={1.5} /> Ver constancia de liquidación
        </Link>
      </div>

      {yaBaja && (
        <div className="card-base border-warning/30 bg-warning-soft/60 p-4 text-[13px] text-ink">
          Este socio ya no se encuentra activo (estado actual: <strong>{socio.estado_socio}</strong>). La
          constancia se puede consultar o imprimir, pero no es necesario volver a procesar la baja.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="card-base overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-sm font-semibold text-ink">Resumen de haberes y deducciones</h2>
            <p className="mt-1 text-[12px] text-ink-muted">
              {socio.nombre_completo} · Socio N° {String(socio.nro_socio).padStart(4, '0')} · Ingreso{' '}
              {formatDate(socio.fecha_ingreso)}
            </p>
          </div>
          <table className="table-base">
            <tbody>
              <tr>
                <td colSpan={2} className="bg-paper-sunken/70 text-[12px] font-medium text-ink-secondary">
                  I. Haberes (saldos a favor del socio)
                </td>
              </tr>
              <tr>
                <td>Capital social integrado (ejercicios anteriores)</td>
                <td className="num text-right">{formatGs(stats.capitalAnterior)}</td>
              </tr>
              <tr>
                <td>Capital social integrado (ejercicio actual)</td>
                <td className="num text-right">{formatGs(stats.capitalActual)}</td>
              </tr>
              <tr className="font-medium">
                <td>Subtotal capital integrado</td>
                <td className="num text-right">{formatGs(stats.capitalTotal)}</td>
              </tr>
              <tr>
                <td colSpan={2} className="bg-paper-sunken/70 text-[12px] font-medium text-ink-secondary">
                  II. Deducciones (obligaciones en mora)
                </td>
              </tr>
              <tr>
                <td>
                  Cuotas sociales pendientes ({stats.mesesPendientes} meses × {formatGs(stats.cuotaMensual)})
                </td>
                <td className="num text-right text-danger">- {formatGs(stats.deudaCuotas)}</td>
              </tr>
              <tr>
                <td>
                  Cuota de solidaridad pendiente ({stats.mesesSolidaridadPendientes} meses ×{' '}
                  {formatGs(stats.cuotaSolidaridad)})
                </td>
                <td className="num text-right text-danger">- {formatGs(stats.deudaSolidaridad)}</td>
              </tr>
              <tr className="font-medium">
                <td>Total deducciones</td>
                <td className="num text-right text-danger">- {formatGs(stats.totalDeducciones)}</td>
              </tr>
              <tr className="bg-accent-soft/50 text-base font-semibold">
                <td>Total neto a percibir</td>
                <td className="num text-right">{formatGs(stats.montoALiquidar)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card-base flex flex-col gap-4 p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-danger-soft text-danger">
                <UserMinus className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink">Confirmación de baja</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                  Al confirmar, el socio será dado de baja del padrón activo y se generará la constancia de
                  liquidación final (Ley N° 438/94, Art. 32 y 33).
                </p>
              </div>
            </div>
            <Button variant="danger" onClick={() => setConfirmOpen(true)} disabled={processing || yaBaja}>
              <UserMinus className="h-4 w-4" strokeWidth={1.5} />
              {processing ? 'Procesando…' : 'Confirmar baja y generar liquidación'}
            </Button>
            <Button variant="ghost" onClick={() => router.back()} disabled={processing}>
              Cancelar
            </Button>
          </div>

          <div className="rounded-card border border-warning/30 bg-warning-soft/50 p-4 text-[12px] leading-relaxed text-ink-secondary">
            <p className="font-medium text-ink">Información legal</p>
            <p className="mt-1">
              Según el Art. 32 de la Ley 438/94, el capital social será devuelto una vez aprobados los
              estados financieros del ejercicio en que se produjo la baja, descontando las deudas
              pendientes.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirmar baja de socio"
        description={
          <>
            ¿Confirmas la baja de <strong>{socio.nombre_completo}</strong>? El socio pasará a estado{' '}
            <strong>renunciado</strong> y se inhabilitará en el padrón. Saldo estimado a liquidar:{' '}
            <strong className="num">{formatGs(stats.montoALiquidar)}</strong>.
          </>
        }
        confirmLabel="Sí, procesar baja"
        variant="danger"
        loading={processing}
        onConfirm={confirmarBaja}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
