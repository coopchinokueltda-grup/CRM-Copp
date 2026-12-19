import Link from 'next/link'
import { FileSpreadsheet } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { ReportesPanel, type ReporteDef } from '@/components/reportes/reportes-panel'
import { formatDate, formatGs, formatLabel, formatNumber, monthLabel, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

function n(v: any): number {
  return Number(v ?? 0)
}

export default async function ReportesPage() {
  const supabase = await createClient()
  const hoy = todayISO()

  const [sociosRes, cosechasRes, financiamientosRes, productosRes, cuentasRes, f120Res] =
    await Promise.all([
      supabase
        .from('socios')
        .select('nro_socio, nombre_completo, ci, telefono, comunidad, fecha_ingreso, estado_socio')
        .eq('activo', true)
        .order('nro_socio', { ascending: true }),
      supabase
        .from('cosechas')
        .select('socio_id, kg_entregados, total_bruto, precio_kg, socios(nombre_completo, nro_socio)')
        .order('fecha', { ascending: false }),
      supabase
        .from('financiamientos')
        .select('socio_id, monto_total, saldo_pendiente, fecha_vencimiento, estado, socios(nombre_completo, nro_socio)')
        .in('estado', ['pendiente', 'vencida'])
        .order('fecha_vencimiento', { ascending: true }),
      supabase
        .from('productos')
        .select('codigo, nombre, unidad, stock_actual, stock_minimo, costo_unitario, proveedores(nombre)')
        .order('nombre'),
      supabase
        .from('cuentas')
        .select('codigo, nombre, tipo, contribuyentes(razon_social), asiento_detalles(debe, haber)')
        .order('codigo', { ascending: true }),
      supabase
        .from('f120_saldos')
        .select('anio, mes, c47, c54, saldo_favor_inicial, contribuyentes(razon_social, ruc)')
        .order('anio', { ascending: false })
        .order('mes', { ascending: false })
        .limit(100),
    ])

  // 1. Socios activos
  const socios = sociosRes.data ?? []
  const sociosRows: (string | number)[][] = socios.map((s) => [
    String(s.nro_socio).padStart(4, '0'),
    s.nombre_completo,
    s.ci ?? '—',
    s.telefono ?? '—',
    s.comunidad ?? '—',
    formatDate(s.fecha_ingreso),
  ])

  // 2. Producción por socio
  const prodMap = new Map<
    string,
    { nombre: string; nro: number; kg: number; monto: number; entregas: number }
  >()
  ;(cosechasRes.data ?? []).forEach((c: any) => {
    const key = c.socio_id
    const prev =
      prodMap.get(key) ??
      {
        nombre: c.socios?.nombre_completo ?? 'Socio',
        nro: c.socios?.nro_socio ?? 0,
        kg: 0,
        monto: 0,
        entregas: 0,
      }
    prev.kg += n(c.kg_entregados)
    prev.monto += n(c.total_bruto)
    prev.entregas += 1
    prodMap.set(key, prev)
  })
  const produccionRows: (string | number)[][] = Array.from(prodMap.values())
    .sort((a, b) => b.monto - a.monto)
    .map((p) => [
      String(p.nro).padStart(4, '0'),
      p.nombre,
      p.entregas,
      formatNumber(p.kg),
      formatGs(p.kg > 0 ? p.monto / p.kg : 0),
      formatGs(p.monto),
    ])

  // 3. Deudas pendientes
  const deudas = (financiamientosRes.data ?? [])
    .filter((f) => n(f.saldo_pendiente) > 0)
    .map((f: any) => ({
      ...f,
      efectivo:
        f.estado === 'pendiente' && f.fecha_vencimiento && f.fecha_vencimiento < hoy
          ? 'vencida'
          : f.estado,
    }))
  const deudasRows: (string | number)[][] = deudas.map((f: any) => [
    String(f.socios?.nro_socio ?? '').padStart(4, '0'),
    f.socios?.nombre_completo ?? 'Socio',
    formatGs(f.monto_total),
    formatGs(f.saldo_pendiente),
    f.fecha_vencimiento ? formatDate(f.fecha_vencimiento) : '—',
    formatLabel(f.efectivo),
  ])
  const deudaTotal = deudas.reduce((s, f) => s + n(f.saldo_pendiente), 0)

  // 4. Stock bajo
  const stockBajo = (productosRes.data ?? []).filter(
    (p) => n(p.stock_actual) <= n(p.stock_minimo)
  )
  const stockRows: (string | number)[][] = stockBajo.map((p: any) => [
    p.codigo,
    p.nombre,
    formatNumber(p.stock_actual),
    formatNumber(p.stock_minimo),
    p.unidad,
    formatGs(n(p.stock_actual) * n(p.costo_unitario)),
    p.proveedores?.nombre ?? '—',
  ])

  // 5. Balance de comprobación (sumas y saldos por cuenta)
  const balanceRows: (string | number)[][] = []
  let totalDebe = 0
  let totalHaber = 0
  ;(cuentasRes.data ?? []).forEach((c: any) => {
    const detalles = c.asiento_detalles ?? []
    if (detalles.length === 0) return
    const debe = detalles.reduce((s: number, d: any) => s + n(d.debe), 0)
    const haber = detalles.reduce((s: number, d: any) => s + n(d.haber), 0)
    if (debe === 0 && haber === 0) return
    totalDebe += debe
    totalHaber += haber
    const saldo = debe - haber
    balanceRows.push([
      c.contribuyentes?.razon_social ?? '—',
      c.codigo,
      c.nombre,
      c.tipo,
      formatGs(debe),
      formatGs(haber),
      saldo > 0 ? formatGs(saldo) : '—',
      saldo < 0 ? formatGs(-saldo) : '—',
    ])
  })
  if (balanceRows.length > 0) {
    balanceRows.push([
      '',
      '',
      'TOTALES',
      '',
      formatGs(totalDebe),
      formatGs(totalHaber),
      totalDebe - totalHaber > 0 ? formatGs(totalDebe - totalHaber) : '—',
      totalHaber - totalDebe > 0 ? formatGs(totalHaber - totalDebe) : '—',
    ])
  }

  // 6. F120 histórico
  const f120Rows: (string | number)[][] = (f120Res.data ?? []).map((f: any) => [
    `${monthLabel(f.mes)} ${f.anio}`,
    f.contribuyentes?.razon_social ?? '—',
    f.contribuyentes?.ruc ?? '—',
    formatGs(f.saldo_favor_inicial),
    formatGs(f.c47),
    formatGs(f.c54),
  ])

  const reportes: ReporteDef[] = [
    {
      key: 'socios',
      label: 'Socios activos',
      title: 'Padrón de socios activos',
      subtitle: 'Datos de contacto y comunidad de los socios vigentes.',
      head: ['N°', 'Nombre completo', 'CI', 'Teléfono', 'Comunidad', 'Ingreso'],
      rows: sociosRows,
      emptyText: 'No hay socios activos registrados.',
      fileName: 'reporte_socios_activos',
    },
    {
      key: 'produccion',
      label: 'Producción por socio',
      title: 'Producción de cosecha por socio',
      subtitle: 'Kilos entregados, precio promedio y valor bruto acumulado.',
      head: ['N°', 'Socio', 'Entregas', 'Kg entregados', 'Precio prom./kg', 'Valor bruto'],
      rows: produccionRows,
      emptyText: 'Aún no hay cosechas registradas.',
      fileName: 'reporte_produccion_socio',
    },
    {
      key: 'deudas',
      label: 'Deudas pendientes',
      title: 'Deudas pendientes de socios',
      subtitle: `Saldo total pendiente: ${formatGs(deudaTotal)}.`,
      head: ['N°', 'Socio', 'Monto original', 'Saldo pendiente', 'Vencimiento', 'Estado'],
      rows: deudasRows,
      emptyText: 'No hay deudas pendientes.',
      fileName: 'reporte_deudas_pendientes',
    },
    {
      key: 'stock',
      label: 'Stock bajo',
      title: 'Productos con stock bajo',
      subtitle: 'Productos cuyo stock actual está en o por debajo del mínimo configurado.',
      head: ['Código', 'Producto', 'Stock actual', 'Stock mínimo', 'Unidad', 'Valor stock', 'Proveedor'],
      rows: stockRows,
      emptyText: 'Todos los productos tienen stock suficiente.',
      fileName: 'reporte_stock_bajo',
    },
    {
      key: 'balance',
      label: 'Balance de comprobación',
      title: 'Balance de comprobación · Sumas y saldos',
      subtitle: 'Movimientos acumulados por cuenta contable según el libro diario.',
      head: ['Contribuyente', 'Código', 'Cuenta', 'Tipo', 'Debe', 'Haber', 'Saldo deudor', 'Saldo acreedor'],
      rows: balanceRows,
      emptyText: 'Aún no hay asientos contables registrados.',
      fileName: 'balance_comprobacion',
    },
    {
      key: 'f120',
      label: 'F120 histórico',
      title: 'Cierres de Formulario 120 (IVA)',
      subtitle: 'Saldos guardados por período. El mes siguiente arrastra c47 y c54.',
      head: ['Período', 'Contribuyente', 'RUC', 'Saldo inicial', 'Saldo a favor (c47)', 'Saldo próximo período (c54)'],
      rows: f120Rows,
      emptyText: 'Todavía no se guardó ningún cierre F120.',
      fileName: 'reporte_f120_historico',
    },
  ]

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Reportes"
        subtitle="Reportes operativos, contables y de inventario listos para exportar en PDF o Excel."
        actions={
          <Link
            href="/reportes/complementarios"
            className="inline-flex h-9 items-center gap-2 rounded-control border border-line-strong bg-paper-raised px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-sunken"
          >
            <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} /> Informe INCOOP
          </Link>
        }
      />
      <ReportesPanel reportes={reportes} />
    </div>
  )
}
