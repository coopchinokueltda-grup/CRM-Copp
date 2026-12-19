import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { formatGs, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ComprasPage() {
  const supabase = await createClient()
  const [comprasRes, contribRes] = await Promise.all([
    supabase
      .from('compras')
      .select('*, contribuyentes(razon_social)')
      .order('fecha', { ascending: false }),
    supabase.from('contribuyentes').select('id, razon_social').order('razon_social'),
  ])

  const compras = comprasRes.data ?? []
  const contribuyentes = contribRes.data ?? []
  const totalCompras = compras.reduce((s, c) => s + Number(c.total), 0)
  const totalGravado = compras.reduce((s, c) => s + Number(c.gravado_10), 0)
  const ivaCredito = compras.reduce((s, c) => s + Number(c.iva10) + Number(c.iva5), 0)

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Compras"
        subtitle="Registro de compras por contribuyente. IVA y total se calculan automáticamente (los gravados incluyen IVA)."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Compras registradas" value={compras.length} />
        <StatCard label="Gravado 10%" value={formatGs(totalGravado)} />
        <StatCard label="IVA crédito" value={formatGs(ivaCredito)} />
        <StatCard label="Total compras" value={formatGs(totalCompras)} />
      </section>

      <CrudManager
        table="compras"
        title="Libro de compras"
        singular="Compra"
        rows={compras}
        searchKeys={['proveedor', 'factura', 'ruc', 'contribuyentes.razon_social']}
        defaults={{ fecha: todayISO(), moneda: 'GS', tipo_cambio: 1, condicion: 'Contado' }}
        derivations={[
          { target: 'iva10', op: 'div', a: 'gravado_10', b: 11, round: 0 },
          { target: 'iva5', op: 'div', a: 'gravado_5', b: 21, round: 0 },
          { target: 'total', op: 'add', a: 'gravado_10', b: 'gravado_5', c: 'exentas', round: 0 },
        ]}
        fields={[
          {
            name: 'contribuyente_id',
            label: 'Contribuyente',
            type: 'select',
            required: true,
            colSpan: 2,
            options: contribuyentes.map((c) => ({ value: c.id, label: c.razon_social })),
          },
          { name: 'fecha', label: 'Fecha de emisión', type: 'date', required: true, defaultValue: todayISO() },
          { name: 'vencimiento', label: 'Vencimiento', type: 'date' },
          { name: 'proveedor', label: 'Proveedor', required: true, colSpan: 2 },
          { name: 'ruc', label: 'RUC del proveedor', required: true },
          { name: 'factura', label: 'N° de factura', required: true, placeholder: '001-001-0000123' },
          { name: 'serie', label: 'Serie' },
          { name: 'timbrado', label: 'Timbrado' },
          { name: 'cdc', label: 'CDC', colSpan: 2, placeholder: 'Código de control de 44 dígitos (opcional)' },
          {
            name: 'condicion',
            label: 'Condición',
            type: 'select',
            options: [
              { value: 'Contado', label: 'Contado' },
              { value: 'Crédito', label: 'Crédito' },
            ],
          },
          {
            name: 'moneda',
            label: 'Moneda',
            type: 'select',
            allowEmpty: false,
            options: [
              { value: 'GS', label: 'Guaraníes (GS)' },
              { value: 'USD', label: 'Dólares (USD)' },
            ],
            defaultValue: 'GS',
          },
          { name: 'tipo_cambio', label: 'Tipo de cambio', type: 'number', step: '0.0001', defaultValue: 1 },
          { name: 'gravado_10', label: 'Gravado 10% (incluye IVA)', type: 'number', step: '1' },
          { name: 'gravado_5', label: 'Gravado 5% (incluye IVA)', type: 'number', step: '1' },
          { name: 'exentas', label: 'Exentas', type: 'number', step: '1' },
          { name: 'iva10', label: 'IVA 10%', type: 'number', step: '1', hint: 'Calculado: gravado 10% ÷ 11' },
          { name: 'iva5', label: 'IVA 5%', type: 'number', step: '1', hint: 'Calculado: gravado 5% ÷ 21' },
          { name: 'total', label: 'Total (Gs.)', type: 'number', step: '1', hint: 'Calculado: gravado 10% + 5% + exentas' },
          { name: 'observacion', label: 'Observación', type: 'textarea', colSpan: 2 },
        ]}
        columns={[
          { key: 'fecha', label: 'Fecha', format: 'date' },
          { key: 'contribuyentes.razon_social', label: 'Contribuyente' },
          { key: 'factura', label: 'Factura', format: 'mono' },
          { key: 'proveedor', label: 'Proveedor' },
          { key: 'ruc', label: 'RUC', format: 'mono' },
          { key: 'gravado_10', label: 'Gravado 10%', format: 'money', align: 'right' },
          { key: 'iva10', label: 'IVA 10%', format: 'money', align: 'right' },
          { key: 'total', label: 'Total', format: 'money', align: 'right' },
        ]}
      />
    </div>
  )
}
