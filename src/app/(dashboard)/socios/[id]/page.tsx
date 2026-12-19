import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Pencil, MapPin, CreditCard, HandCoins, Phone, Mail, CalendarDays, Users, UserMinus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge, estadoBadge } from '@/components/ui/badge'
import { DeleteButton } from '@/components/shared/delete-button'
import { formatDate, formatGs, formatLabel } from '@/lib/utils'
import type { Socio } from '@/types'

export const dynamic = 'force-dynamic'

export default async function SocioDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: socio } = await supabase.from('socios').select('*').eq('id', id).maybeSingle()
  if (!socio) notFound()
  const s = socio as Socio

  const [pagosRes, financiamientosRes, contratosRes, liquidacionesRes] = await Promise.all([
    supabase
      .from('pagos')
      .select('id, tipo_pago, monto, fecha_pago, periodo, nro_comprobante')
      .eq('socio_id', id)
      .order('fecha_pago', { ascending: false })
      .limit(10),
    supabase
      .from('financiamientos')
      .select('id, monto_total, interes, saldo_pendiente, fecha_vencimiento, estado')
      .eq('socio_id', id)
      .order('creado_en', { ascending: false }),
    supabase
      .from('contratos')
      .select('id, numero, fecha, campania, estado, proyectos(nombre)')
      .eq('socio_id', id)
      .order('fecha', { ascending: false }),
    supabase
      .from('liquidaciones')
      .select('id, total_produccion, deuda_anterior, importe_amortizado, importe_recibido, pagada, creado_en')
      .eq('socio_id', id)
      .order('creado_en', { ascending: false })
      .limit(10),
  ])

  const pagos = pagosRes.data ?? []
  const financiamientos = financiamientosRes.data ?? []
  const contratos = contratosRes.data ?? []
  const liquidaciones = liquidacionesRes.data ?? []

  const totalPagos = pagos.reduce((sum, p: any) => sum + Number(p.monto), 0)
  const deudaTotal = financiamientos
    .filter((f: any) => ['pendiente', 'vencida'].includes(f.estado))
    .reduce((sum, f: any) => sum + Number(f.saldo_pendiente), 0)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title={s.nombre_completo}
        subtitle={`Socio N° ${String(s.nro_socio).padStart(4, '0')} · ingresó el ${formatDate(s.fecha_ingreso)}`}
        actions={
          <>
            <Link href={`/pagos/nuevo?socio=${s.id}`}>
              <Button variant="outline" size="md">
                <CreditCard className="h-4 w-4" strokeWidth={1.5} /> Registrar pago
              </Button>
            </Link>
            {s.estado_socio === 'activo' && s.activo && (
              <Link href={`/socios/${s.id}/baja`}>
                <Button variant="outline" size="md">
                  <UserMinus className="h-4 w-4" strokeWidth={1.5} /> Dar de baja
                </Button>
              </Link>
            )}
            {s.estado_socio === 'renunciado' && (
              <Link href={`/socios/${s.id}/baja/constancia`}>
                <Button variant="outline" size="md">
                  <UserMinus className="h-4 w-4" strokeWidth={1.5} /> Constancia de baja
                </Button>
              </Link>
            )}
            <Link href={`/socios/${s.id}/editar`}>
              <Button size="md">
                <Pencil className="h-4 w-4" strokeWidth={1.5} /> Editar
              </Button>
            </Link>
            <DeleteButton table="socios" id={s.id} label="socio" redirectTo="/socios" />
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Ficha del socio</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            <InfoRow icon={<Users className="h-4 w-4" />} label="Estado">
              <div className="flex items-center gap-2">
                {estadoBadge(s.estado_socio)}
                {!s.activo && <Badge variant="neutral">Inhabilitado</Badge>}
              </div>
            </InfoRow>
            <InfoRow icon={<CalendarDays className="h-4 w-4" />} label="Cédula de identidad">
              <span className="num">{s.ci ?? '—'}</span>
            </InfoRow>
            <InfoRow icon={<Phone className="h-4 w-4" />} label="Teléfono">
              <span className="num">{s.telefono ?? '—'}</span>
            </InfoRow>
            <InfoRow icon={<Mail className="h-4 w-4" />} label="Correo">
              {s.email ?? '—'}
            </InfoRow>
            <InfoRow icon={<MapPin className="h-4 w-4" />} label="Comunidad">
              {s.comunidad ?? '—'}
            </InfoRow>
            <InfoRow icon={<CalendarDays className="h-4 w-4" />} label="Nacimiento">
              <span className="num">{formatDate(s.fecha_nacimiento)}</span>
            </InfoRow>
            <div className="sm:col-span-2">
              <p className="text-xs text-ink-muted">Dirección</p>
              <p className="mt-1 text-sm">{s.direccion ?? '—'}</p>
            </div>
            {s.latitud != null && s.longitud != null && (
              <div className="sm:col-span-2">
                <p className="text-xs text-ink-muted">Coordenadas GPS</p>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${s.latitud}&mlon=${s.longitud}#map=16/${s.latitud}/${s.longitud}`}
                  target="_blank"
                  rel="noreferrer"
                  className="num mt-1 inline-flex text-sm font-medium text-accent hover:underline"
                >
                  {Number(s.latitud).toFixed(6)}, {Number(s.longitud).toFixed(6)}
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Resumen financiero</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-secondary">Deuda pendiente</span>
                <span className="num text-lg font-medium">{formatGs(deudaTotal)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-sm text-ink-secondary">Pagos recientes</span>
                <span className="num text-lg font-medium">{formatGs(totalPagos)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-sm text-ink-secondary">Contratos</span>
                <span className="num text-lg font-medium">{contratos.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Acciones</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Link href={`/financiamiento/nuevo?socio=${s.id}`}>
                <Button variant="outline" size="sm" className="w-full justify-start">
                  <HandCoins className="h-4 w-4" strokeWidth={1.5} /> Nuevo financiamiento
                </Button>
              </Link>
              <Link href="/contratos/nuevo">
                <Button variant="outline" size="sm" className="w-full justify-start">
                  <Pencil className="h-4 w-4" strokeWidth={1.5} /> Nuevo contrato
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Financiamientos</CardTitle>
            <span className="num text-xs text-ink-muted">{financiamientos.length} registros</span>
          </CardHeader>
          <CardContent className="p-0">
            {financiamientos.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin financiamientos</p>
            ) : (
              <ul className="divide-y divide-line">
                {financiamientos.map((f: any) => (
                  <li key={f.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="num text-sm font-medium">{formatGs(f.monto_total)}</p>
                      <p className="text-xs text-ink-muted">
                        Saldo {formatGs(f.saldo_pendiente)} · vence {formatDate(f.fecha_vencimiento)}
                      </p>
                    </div>
                    {estadoBadge(f.estado)}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Pagos recientes</CardTitle>
            <Link href={`/pagos?socio=${s.id}`} className="text-[13px] font-medium text-accent hover:underline">
              Ver todos
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {pagos.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin pagos registrados</p>
            ) : (
              <ul className="divide-y divide-line">
                {pagos.map((p: any) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div>
                      <p className="text-sm">{formatLabel(p.tipo_pago)}</p>
                      <p className="num text-xs text-ink-muted">
                        Período {p.periodo} · {formatDate(p.fecha_pago)}
                      </p>
                    </div>
                    <span className="num text-sm font-medium">{formatGs(p.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Contratos</CardTitle>
            <Link href="/contratos" className="text-[13px] font-medium text-accent hover:underline">
              Ver contratos
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {contratos.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin contratos</p>
            ) : (
              <ul className="divide-y divide-line">
                {contratos.map((c: any) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <Link href={`/contratos/${c.id}`} className="text-sm font-medium hover:text-accent">
                        {c.numero}
                      </Link>
                      <p className="text-xs text-ink-muted">
                        {c.proyectos?.nombre ?? 'Proyecto'} · {c.campania ?? 'Sin campaña'}
                      </p>
                    </div>
                    {estadoBadge(c.estado)}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Liquidaciones</CardTitle>
            <Link href="/liquidaciones" className="text-[13px] font-medium text-accent hover:underline">
              Ver todas
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {liquidaciones.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin liquidaciones</p>
            ) : (
              <ul className="divide-y divide-line">
                {liquidaciones.map((l: any) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="num text-sm font-medium">{formatGs(l.importe_recibido)} a recibir</p>
                      <p className="num text-xs text-ink-muted">
                        Producción {formatGs(l.total_produccion)} · amortizado {formatGs(l.importe_amortizado)}
                      </p>
                    </div>
                    <Badge variant={l.pagada ? 'success' : 'warning'}>{l.pagada ? 'Pagada' : 'Pendiente'}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}

function InfoRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs text-ink-muted">
        <span className="text-ink-muted">{icon}</span>
        {label}
      </p>
      <div className="mt-1 text-sm text-ink">{children}</div>
    </div>
  )
}
