import Link from 'next/link'
import { ArrowLeft, FileSpreadsheet } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { InformeComplementarioButton } from '@/components/reportes/informe-complementario-button'
import { obtenerDatosInforme } from '@/lib/informe-complementario'

export const dynamic = 'force-dynamic'

export default async function InformeComplementarioPage() {
  const supabase = await createClient()
  const datos = await obtenerDatosInforme(supabase)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Informe complementario INCOOP"
        subtitle="Planilla oficial de informes complementarios para cooperativas, generada en formato .xlsm."
        actions={
          <Link
            href="/reportes"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a reportes
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Período del informe" value={datos.periodo} detail={datos.nombre_cooperativa} />
        <StatCard label="Socios totales" value={datos.socios_total} detail="Padrón completo" />
        <StatCard label="Socios activos" value={datos.socios_activos} detail="Estado activo y habilitado" />
        <StatCard
          label="Bajas"
          value={datos.socios_renunciados + datos.socios_expulsados}
          detail={`${datos.socios_renunciados} renunciados · ${datos.socios_expulsados} expulsados`}
        />
      </section>

      <div className="card-base flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <FileSpreadsheet className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink">Planilla INCOOP (.xlsm)</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-secondary">
              El archivo descargado completa automáticamente la portada (nombre de la cooperativa y
              período) y la hoja de socios con el total, activos, expulsados y renunciados. Conserva
              las macros y fórmulas originales de la plantilla oficial.
            </p>
          </div>
        </div>

        <div className="rounded-control border border-line bg-paper-sunken/40 p-4">
          <p className="text-[12px] font-medium text-ink-secondary">Datos que se completan en la planilla</p>
          <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
            <div className="flex justify-between gap-2 border-b border-line/70 py-1">
              <dt className="text-ink-secondary">Portada (INICIO · B2)</dt>
              <dd className="text-right font-medium text-ink">
                {datos.nombre_cooperativa} · {datos.periodo}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-line/70 py-1">
              <dt className="text-ink-secondary">Socios totales (SOCIO · C5)</dt>
              <dd className="num text-right font-medium text-ink">{datos.socios_total}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-line/70 py-1">
              <dt className="text-ink-secondary">Socios activos (C6 / D5)</dt>
              <dd className="num text-right font-medium text-ink">{datos.socios_activos}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-line/70 py-1">
              <dt className="text-ink-secondary">Socios expulsados (C8 / D8)</dt>
              <dd className="num text-right font-medium text-ink">{datos.socios_expulsados}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-line/70 py-1">
              <dt className="text-ink-secondary">Socios renunciados (C10 / D10)</dt>
              <dd className="num text-right font-medium text-ink">{datos.socios_renunciados}</dd>
            </div>
          </dl>
        </div>

        <div className="flex items-center gap-3">
          <InformeComplementarioButton />
          <span className="text-[12px] text-ink-muted">
            El nombre del archivo incluye el año y mes de generación.
          </span>
        </div>
      </div>
    </div>
  )
}
