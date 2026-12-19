import { redirect } from 'next/navigation'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ConstanciaActions } from '@/components/socios/constancia-actions'
import { calcularLiquidacionBaja } from '@/lib/socio-baja'
import { montoEnLetrasGs } from '@/lib/numero-letras'
import { formatDate, formatGs } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ConstanciaBajaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const data = await calcularLiquidacionBaja(supabase, id)
  if (!data) notFound()
  const { socio, config, stats } = data

  const anio = new Date().getFullYear()
  const fechaEmision = formatDate(new Date().toISOString().slice(0, 10))
  const liqNumero = `LIQ-N° ${anio}-${String(socio.nro_socio).padStart(4, '0')}`
  const nombreCoop = config?.nombre_cooperativa || 'COOPERATIVA'
  const inicial = nombreCoop.trim().slice(0, 1).toUpperCase()
  const yaBaja = socio.estado_socio !== 'activo' || !socio.activo

  return (
    <div className="min-h-screen bg-paper-sunken pb-10 print:bg-white print:pb-0">
      <ConstanciaActions socioId={socio.id} />

      {!yaBaja && (
        <div className="mx-auto mt-4 w-full max-w-[210mm] rounded-control border border-warning/30 bg-warning-soft/70 px-4 py-3 text-[12px] text-ink print:hidden">
          Borrador: el socio todavía figura como <strong>activo</strong>. Confirma la baja desde la pantalla
          de liquidación para dejar constancia del trámite.
        </div>
      )}

      <article className="mx-auto my-6 w-full max-w-[210mm] bg-white px-9 py-9 text-[11.5px] leading-relaxed text-ink shadow-sm ring-1 ring-line print:my-0 print:max-w-none print:px-0 print:py-0 print:text-black print:shadow-none print:ring-0">
        {/* Encabezado */}
        <header className="flex items-start justify-between gap-6 border-b border-line-strong pb-5">
          <div className="flex items-center gap-4">
            {config?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.logo_url} alt={`Logo ${nombreCoop}`} className="h-16 w-16 object-contain" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-control bg-accent text-2xl font-semibold text-white">
                {inicial}
              </div>
            )}
            <div>
              <h1 className="text-lg font-semibold uppercase tracking-tight">{nombreCoop}</h1>
              {config?.ruc && <p className="mt-0.5 text-[11px] text-ink-secondary">RUC: {config.ruc}</p>}
              <p className="text-[10.5px] text-ink-muted">
                {[config?.direccion, config?.telefono ? `Tel: ${config.telefono}` : null].filter(Boolean).join(' · ') ||
                  '—'}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="rounded-control border border-ink px-3 py-2">
              <p className="text-[9px] font-medium uppercase tracking-wide text-ink-secondary">
                Liquidación de cuentas
              </p>
              <p className="num text-base font-semibold">{liqNumero}</p>
            </div>
            <div className="mt-2 rounded-control border border-line px-3 py-1.5">
              <p className="text-[8.5px] font-medium uppercase tracking-wide text-ink-muted">
                Resolución de Consejo N°
              </p>
              <p className="num text-[12px] font-semibold">________ / {anio}</p>
            </div>
            <p className="num mt-2 text-[11px] font-semibold">FECHA: {fechaEmision}</p>
          </div>
        </header>

        {/* Datos del socio */}
        <section className="mt-5 rounded-control border border-line bg-paper-sunken/50 p-4">
          <h2 className="border-b border-line pb-1.5 text-[10px] font-medium uppercase tracking-wide text-ink-secondary">
            Datos del socio / ex-miembro
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
            <Dato label="Nombre y apellido" valor={socio.nombre_completo.toUpperCase()} />
            <Dato label="Cédula de identidad / RUC" valor={socio.ci ?? '—'} mono />
            <Dato label="Número de socio" valor={String(socio.nro_socio).padStart(4, '0')} mono />
            <Dato label="Domicilio real" valor={socio.direccion ?? '—'} />
            <Dato label="Fecha de ingreso" valor={formatDate(socio.fecha_ingreso)} mono />
            <Dato label="Estado actual" valor={socio.estado_socio.toUpperCase()} />
          </div>
        </section>

        {/* Referencia legal */}
        <p className="mt-5 text-justify text-[11px] text-ink-secondary">
          De conformidad con la <strong>Ley N° 438/94 de Cooperativas</strong> y lo resuelto por el Consejo de
          Administración según Acta de Resolución N° ________ / {anio}, se procede a la liquidación definitiva
          de los haberes y obligaciones del socio arriba mencionado tras su solicitud de retiro voluntario.
        </p>

        {/* Tabla de liquidación */}
        <section className="mt-5 overflow-hidden rounded-control border border-ink">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-ink text-white">
                <th className="px-3 py-2.5 text-left text-[10px] font-medium uppercase tracking-wide">
                  Concepto detallado
                </th>
                <th className="w-40 px-3 py-2.5 text-right text-[10px] font-medium uppercase tracking-wide">
                  Monto (Gs.)
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-paper-sunken/80">
                <td colSpan={2} className="px-3 py-1.5 text-[10px] font-semibold uppercase">
                  I. Haberes (saldos a favor del socio)
                </td>
              </tr>
              <Fila
                concepto="Aportes de capital social integrado (ejercicios anteriores)"
                monto={stats.capitalAnterior}
              />
              <Fila
                concepto="Aportes de capital social integrado (ejercicio actual)"
                monto={stats.capitalActual}
              />
              <Fila concepto="Excedentes / retornos pendientes de pago (Art. 44)" monto={0} />
              <Fila concepto="Ahorros a la vista / plazo fijo e intereses" monto={0} />

              <tr className="bg-paper-sunken/80">
                <td colSpan={2} className="px-3 py-1.5 text-[10px] font-semibold uppercase text-danger">
                  II. Deducciones (obligaciones en mora / otros)
                </td>
              </tr>
              <Fila
                concepto={`Cuotas sociales pendientes en mora (${stats.mesesPendientes} meses)`}
                monto={stats.deudaCuotas}
                deduccion
              />
              <Fila
                concepto={`Cuota de solidaridad pendiente en mora (${stats.mesesSolidaridadPendientes} meses)`}
                monto={stats.deudaSolidaridad}
                deduccion
              />
              <Fila concepto="Préstamos / créditos vigentes (capital + intereses)" monto={0} deduccion />
              <Fila concepto="Retención de impuestos IDU (solo s/ excedentes, Art. 33)" monto={0} deduccion />

              <tr className="bg-ink text-white">
                <td className="px-3 py-3 text-[12px] font-semibold uppercase">Total neto a percibir</td>
                <td className="num px-3 py-3 text-right text-[13px] font-semibold">
                  Gs. {formatGs(stats.montoALiquidar)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Monto en letras */}
        <div className="mt-4">
          <p className="text-[9px] font-medium uppercase tracking-wide text-ink-muted">Monto en letras</p>
          <p className="border-b border-dashed border-line-strong pb-1.5 text-[11.5px] font-semibold">
            SON: {montoEnLetrasGs(stats.montoALiquidar)}
          </p>
        </div>

        {/* Cláusula de conformidad */}
        <p className="mt-5 rounded-control border border-line bg-paper-sunken/40 p-3 text-justify text-[10.5px] leading-relaxed text-ink-secondary">
          <strong>CLÁUSULA DE CONFORMIDAD Y ACEPTACIÓN (ART. 33 LEY 438/94):</strong> El beneficiario declara
          haber recibido de conformidad la liquidación detallada. Acepta que la devolución de aportes se rige
          estrictamente por el <strong>Artículo 33 de la Ley N° 438/94</strong>, quedando supeditada a la
          disponibilidad de fondos líquidos de la entidad y al cierre del ejercicio económico correspondiente.
          Manifiesta que no tiene más nada que reclamar a la <strong>{nombreCoop}</strong>, otorgando carta de
          total liberación legal.
        </p>

        {/* Firmas */}
        <footer className="mt-14 grid grid-cols-2 gap-10 pb-4">
          <div className="text-center">
            <div className="mx-auto w-full max-w-[230px] border-t border-ink pt-2">
              <p className="text-[11px] font-semibold uppercase">{socio.nombre_completo}</p>
              <p className="text-[10px] text-ink-muted">C.I. N° {socio.ci ?? '—'}</p>
              <p className="mt-1 text-[9.5px] font-medium uppercase tracking-wide">
                Firma del socio / receptor
              </p>
            </div>
          </div>
          <div className="text-center">
            <div className="mx-auto w-full max-w-[230px] border-t border-ink pt-2">
              <p className="text-[11px] font-semibold">{nombreCoop}</p>
              <p className="text-[10px] text-ink-muted">Tesorería / Gerencia</p>
              <p className="mt-1 text-[9.5px] font-medium uppercase tracking-wide">
                Firma autorizada y sello
              </p>
            </div>
          </div>
        </footer>

        <p className="mt-6 border-t border-line pt-3 text-center text-[9px] uppercase tracking-widest text-ink-muted">
          Documento interno de liquidación · {nombreCoop} · Generado con CoopCRM
        </p>
      </article>
    </div>
  )
}

function Dato({ label, valor, mono }: { label: string; valor: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[10px] text-ink-muted">{label}</p>
      <p className={mono ? 'num text-[11.5px] font-medium' : 'text-[11.5px] font-medium'}>{valor}</p>
    </div>
  )
}

function Fila({ concepto, monto, deduccion }: { concepto: string; monto: number; deduccion?: boolean }) {
  return (
    <tr className="border-t border-line">
      <td className="px-3 py-2">{concepto}</td>
      <td className={`num px-3 py-2 text-right font-medium ${deduccion ? 'text-danger' : ''}`}>
        {deduccion ? `- ${formatGs(monto)}` : formatGs(monto)}
      </td>
    </tr>
  )
}
