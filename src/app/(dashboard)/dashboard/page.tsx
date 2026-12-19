import Link from 'next/link'
import { ArrowRight, Users, CreditCard, HandCoins, UserCheck, Landmark, ScanLine } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatGs, formatDateTime, MONTHS_ES, monthRange, todayISO } from '@/lib/utils'
import { IngresosChart } from './charts'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const now = new Date()
  const year = now.getFullYear()
  const mes = now.getMonth() + 1
  const { start, end } = monthRange(year, mes)

  const [
    sociosActivos,
    sociosTotal,
    pagosMes,
    financiamientos,
    empleados,
    presentes,
    stockBajo,
    pagosAnio,
    actividad,
  ] = await Promise.all([
    supabase.from('socios').select('*', { count: 'exact', head: true }).eq('activo', true).eq('estado_socio', 'activo'),
    supabase.from('socios').select('*', { count: 'exact', head: true }),
    supabase.from('pagos').select('monto').gte('fecha_pago', start).lte('fecha_pago', end),
    supabase.from('financiamientos').select('saldo_pendiente').in('estado', ['pendiente', 'vencida']),
    supabase.from('empleados').select('*', { count: 'exact', head: true }).eq('estado', 'Activo'),
    supabase.from('asistencia').select('*', { count: 'exact', head: true }).eq('fecha', todayISO()).in('estado', ['Presente', 'Tardanza']),
    supabase.from('productos').select('id, stock_actual, stock_minimo'),
    supabase.from('pagos').select('monto, fecha_pago').gte('fecha_pago', `${year}-01-01`).lte('fecha_pago', `${year}-12-31`),
    supabase.from('actividad').select('*').order('creado_en', { ascending: false }).limit(6),
  ])

  const ingresosMes = (pagosMes.data ?? []).reduce((s, p) => s + Number(p.monto), 0)
  const deudaPendiente = (financiamientos.data ?? []).reduce((s, f) => s + Number(f.saldo_pendiente), 0)
  const lowStockCount = (stockBajo.data ?? []).filter(
    (p: any) => Number(p.stock_minimo) > 0 && Number(p.stock_actual) <= Number(p.stock_minimo)
  ).length

  const mensual = Array.from({ length: 12 }, (_, i) => ({
    mes: MONTHS_ES[i].slice(0, 3),
    monto: 0,
  }))
  ;(pagosAnio.data ?? []).forEach((p: any) => {
    const m = new Date(p.fecha_pago + 'T00:00:00').getMonth()
    if (!isNaN(m)) mensual[m].monto += Number(p.monto)
  })

  // Productos con stock bajo real
  const { data: productos } = await supabase
    .from('productos')
    .select('id, nombre, stock_actual, stock_minimo, unidad')
    .order('stock_actual', { ascending: true })
    .limit(50)
  const stockBajoList = (productos ?? []).filter((p) => Number(p.stock_actual) <= Number(p.stock_minimo)).slice(0, 5)

  // Deudas por socio
  const { data: deudas } = await supabase
    .from('financiamientos')
    .select('id, saldo_pendiente, estado, socios(nombre_completo)')
    .in('estado', ['pendiente', 'vencida'])
    .order('saldo_pendiente', { ascending: false })
    .limit(5)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Panel"
        subtitle={`Resumen de la cooperativa · ${now.toLocaleDateString('es-PY', { month: 'long', year: 'numeric' })}`}
        actions={
          <>
            <Link href="/pagos/nuevo">
              <Button variant="outline" size="md">
                <CreditCard className="h-4 w-4" strokeWidth={1.5} /> Registrar pago
              </Button>
            </Link>
            <Link href="/socios/nuevo">
              <Button size="md">
                <Users className="h-4 w-4" strokeWidth={1.5} /> Nuevo socio
              </Button>
            </Link>
          </>
        }
      />

      {/* Fila de indicadores con ritmo: 4 compactos */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Socios activos"
          value={sociosActivos.count ?? 0}
          detail={`${sociosTotal.count ?? 0} registros en total`}
        />
        <StatCard
          label={`Ingresos de ${MONTHS_ES[mes - 1]}`}
          value={formatGs(ingresosMes)}
          detail={`${pagosMes.data?.length ?? 0} pagos registrados`}
        />
        <StatCard
          label="Deuda por cobrar"
          value={formatGs(deudaPendiente)}
          detail={`${financiamientos.data?.length ?? 0} financiamientos abiertos`}
        />
        <StatCard
          label="Personal presente"
          value={`${presentes.count ?? 0} / ${empleados.count ?? 0}`}
          detail={`${lowStockCount} productos con stock bajo`}
        />
      </section>

      {/* Gráfico principal + lista lateral */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Ingresos por mes · {year}</CardTitle>
            <span className="num text-xs text-ink-muted">
              Total {formatGs(mensual.reduce((s, m) => s + m.monto, 0))}
            </span>
          </CardHeader>
          <CardContent>
            <IngresosChart data={mensual} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deuda por socio</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(deudas ?? []).length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin deudas pendientes</p>
            ) : (
              <ul className="divide-y divide-line">
                {(deudas ?? []).map((d: any) => {
                  const max = Number(deudas?.[0]?.saldo_pendiente) || 1
                  return (
                    <li key={d.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm text-ink">
                          {d.socios?.nombre_completo ?? 'Socio'}
                        </span>
                        <span className="num text-[13px] text-ink-secondary">
                          {formatGs(d.saldo_pendiente)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 w-full rounded-full bg-paper-sunken">
                        <div
                          className="h-1 rounded-full bg-accent/70"
                          style={{ width: `${Math.min(100, (Number(d.saldo_pendiente) / max) * 100)}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="border-t border-line px-5 py-2.5">
              <Link
                href="/financiamiento"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                Ver financiamientos <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Actividad + stock bajo */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Actividad reciente</CardTitle>
            <Link href="/auditoria" className="text-[13px] font-medium text-accent hover:underline">
              Auditoría
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {(actividad.data ?? []).length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">
                Aún no hay actividad registrada
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {(actividad.data ?? []).map((a: any) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink">{a.accion}</p>
                      <p className="truncate text-xs text-ink-muted">
                        {a.user_nombre ?? 'Sistema'} · {a.entidad}
                      </p>
                    </div>
                    <span className="num shrink-0 text-xs text-ink-muted">
                      {formatDateTime(a.creado_en)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Stock bajo mínimo</CardTitle>
            <Link href="/productos" className="text-[13px] font-medium text-accent hover:underline">
              Productos
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {stockBajoList.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-muted">Todo el stock está en orden</p>
            ) : (
              <ul className="divide-y divide-line">
                {stockBajoList.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span className="truncate text-sm text-ink">{p.nombre}</span>
                    <Badge variant="warning">
                      {Number(p.stock_actual)} {p.unidad}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Accesos rápidos */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { href: '/asistencia', label: 'Registrar asistencia', icon: UserCheck },
          { href: '/financiamiento/nuevo', label: 'Nuevo financiamiento', icon: HandCoins },
          { href: '/f120', label: 'Calcular F120', icon: Landmark },
          { href: '/ocr', label: 'Escanear comprobante', icon: ScanLine },
        ].map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className="card-base flex items-center gap-3 px-4 py-3 text-sm text-ink-secondary transition-colors hover:bg-paper-sunken hover:text-ink"
            >
              <Icon className="h-4 w-4 text-accent" strokeWidth={1.5} />
              {item.label}
            </Link>
          )
        })}
      </section>
    </div>
  )
}
