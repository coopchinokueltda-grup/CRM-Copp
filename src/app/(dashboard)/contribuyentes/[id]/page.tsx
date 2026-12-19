import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { Badge } from '@/components/ui/badge'
import { ContribuyenteDetalle } from '@/components/contabilidad/contribuyente-detalle'

export const dynamic = 'force-dynamic'

export default async function ContribuyenteDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: contribuyente } = await supabase
    .from('contribuyentes')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (!contribuyente) notFound()

  const [sucursales, ejercicios, timbrados, retenciones, recibos, activos, calendario] = await Promise.all([
    supabase.from('sucursales').select('*').eq('contribuyente_id', id).order('numero'),
    supabase.from('ejercicios').select('*').eq('contribuyente_id', id).order('anio', { ascending: false }),
    supabase.from('timbrados').select('*').eq('contribuyente_id', id).order('fecha_vencimiento', { ascending: false }),
    supabase.from('retenciones').select('*').eq('contribuyente_id', id).order('fecha', { ascending: false }),
    supabase.from('recibos').select('*').eq('contribuyente_id', id).order('fecha', { ascending: false }),
    supabase.from('activos_fijos').select('*').eq('contribuyente_id', id).order('codigo'),
    supabase.from('calendario_eventos').select('*').eq('contribuyente_id', id).order('fecha'),
  ])

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title={contribuyente.razon_social}
        subtitle={`RUC ${contribuyente.ruc} · ${contribuyente.actividad}`}
        actions={
          <Link
            href="/contribuyentes"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a contribuyentes
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary">
        <span>
          Tipo de persona:{' '}
          <strong className="text-ink">{contribuyente.tipo_persona === 'JURIDICA' ? 'Jurídica' : 'Física'}</strong>
        </span>
        <span>
          Ejercicio: <strong className="num text-ink">{contribuyente.ejercicio_fiscal}</strong>
        </span>
        <span>
          Saldo a favor inicial:{' '}
          <strong className="num text-ink">{Number(contribuyente.saldo_favor_inicial ?? 0).toLocaleString('es-PY')} Gs.</strong>
        </span>
        <Badge variant={contribuyente.estado === 'Activo' ? 'success' : 'neutral'}>{contribuyente.estado}</Badge>
        {contribuyente.direccion && <span>{contribuyente.direccion}</span>}
      </div>

      <ContribuyenteDetalle
        contribuyenteId={id}
        sucursales={sucursales.data ?? []}
        ejercicios={ejercicios.data ?? []}
        timbrados={timbrados.data ?? []}
        retenciones={retenciones.data ?? []}
        recibos={recibos.data ?? []}
        activos={activos.data ?? []}
        calendario={calendario.data ?? []}
      />
    </div>
  )
}
