import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ContratoAcciones } from '@/components/contratos/contrato-form'
import { formatDate, formatNumber } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ContratoDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: contrato } = await supabase
    .from('contratos')
    .select('*, socios(id, nombre_completo, ci, nro_socio, telefono, comunidad), proyectos(id, nombre)')
    .eq('id', id)
    .maybeSingle()

  if (!contrato) notFound()

  const socio = (contrato as any).socios
  const proyecto = (contrato as any).proyectos

  const { data: asignacion } = await supabase
    .from('socios_proyectos')
    .select('hectareas, plantas_entregadas, fecha_estimada_cosecha, estado_cultivo')
    .eq('socio_id', contrato.socio_id)
    .eq('proyecto_id', contrato.proyecto_id)
    .maybeSingle()

  const clausulas = [
    ['Primera · Objeto', 'Regula las responsabilidades de la Cooperativa y del Socio en la producción y comercialización.'],
    ['Segunda · Cooperativa', 'Asistencia técnica, visitas, insumos, financiamiento, gestión de mercados y pago según precio pactado.'],
    ['Tercera · Socio', 'Destinar superficie al cultivo, seguir recomendaciones técnicas, permitir visitas y entregar el 100% de la producción.'],
    ['Cuarta · Comercialización', 'La producción será comercializada a través de la Cooperativa.'],
    ['Quinta · Incumplimiento', 'Faculta a la Cooperativa a suspender la asistencia, exigir la devolución de insumos y aplicar el Estatuto.'],
    ['Sexta · Vigencia', 'Desde la firma hasta la finalización de la campaña agrícola.'],
  ]

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title={`Contrato ${contrato.numero}`}
        subtitle={`${socio?.nombre_completo ?? 'Socio'} · ${proyecto?.nombre ?? 'Proyecto'}`}
        actions={
          <>
            <ContratoAcciones
              contrato={{
                id: contrato.id,
                numero: contrato.numero,
                estado: contrato.estado,
                campania: contrato.campania,
                fecha: contrato.fecha,
              }}
              socio={{ nombre_completo: socio?.nombre_completo ?? '', ci: socio?.ci ?? null }}
              proyecto={{ nombre: proyecto?.nombre ?? '' }}
              hectareas={Number(asignacion?.hectareas ?? 0)}
              plantas={Number(asignacion?.plantas_entregadas ?? 0)}
            />
            <Link
              href="/contratos"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Condiciones del contrato</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
            <Item label="Socio">
              <Link href={`/socios/${socio?.id}`} className="font-medium text-accent hover:underline">
                {socio?.nombre_completo}
              </Link>
              <p className="num text-xs text-ink-muted">N° {String(socio?.nro_socio ?? '').padStart(4, '0')}</p>
            </Item>
            <Item label="Cédula">
              <span className="num">{socio?.ci ?? '—'}</span>
            </Item>
            <Item label="Proyecto">
              <Link href={`/proyectos/${proyecto?.id}`} className="hover:text-accent">
                {proyecto?.nombre}
              </Link>
            </Item>
            <Item label="Campaña">{contrato.campania ?? '—'}</Item>
            <Item label="Fecha">
              <span className="num">{formatDate(contrato.fecha)}</span>
            </Item>
            <Item label="Vencimiento">
              <span className="num">{formatDate(contrato.fecha_vencimiento)}</span>
            </Item>
            <Item label="Superficie">
              <span className="num">{formatNumber(asignacion?.hectareas ?? 0)} ha</span>
            </Item>
            <Item label="Plantas">
              <span className="num">{formatNumber(asignacion?.plantas_entregadas ?? 0)}</span>
            </Item>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Estado</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">Situación actual</span>
              <Badge variant="default">{contrato.estado}</Badge>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-4">
              <span className="text-sm text-ink-secondary">Firma</span>
              <span className="num text-sm">
                {contrato.fecha_firma ? formatDate(contrato.fecha_firma) : 'Pendiente'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-4">
              <span className="text-sm text-ink-secondary">Cosecha estimada</span>
              <span className="num text-sm">{formatDate(asignacion?.fecha_estimada_cosecha)}</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Cláusulas</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {clausulas.map(([titulo, texto]) => (
            <div key={titulo}>
              <p className="text-[13px] font-medium text-ink">{titulo}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{texto}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  )
}
