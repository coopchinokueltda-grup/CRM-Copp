import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { formatGs } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function CajaPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('movimientos_caja')
    .select('*')
    .order('creado_en', { ascending: false })
  const movimientos = data ?? []

  const ingresos = movimientos.filter((m) => m.tipo === 'ingreso').reduce((s, m) => s + Number(m.monto), 0)
  const egresos = movimientos.filter((m) => m.tipo === 'egreso').reduce((s, m) => s + Number(m.monto), 0)
  const saldo = ingresos - egresos

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Caja"
        subtitle="Movimientos de ingresos, egresos y transferencias de la cooperativa."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Ingresos" value={formatGs(ingresos)} />
        <StatCard label="Egresos" value={formatGs(egresos)} />
        <StatCard label="Saldo en caja" value={formatGs(saldo)} detail={saldo >= 0 ? 'Disponible' : 'Déficit'} />
        <StatCard label="Movimientos" value={movimientos.length} />
      </section>

      <CrudManager
        table="movimientos_caja"
        title="Libro de caja"
        singular="Movimiento"
        rows={movimientos}
        searchKeys={['concepto', 'tipo']}
        defaults={{ tipo: 'ingreso' }}
        fields={[
          {
            name: 'tipo',
            label: 'Tipo de movimiento',
            type: 'select',
            required: true,
            allowEmpty: false,
            options: [
              { value: 'ingreso', label: 'Ingreso' },
              { value: 'egreso', label: 'Egreso' },
              { value: 'transferencia', label: 'Transferencia' },
            ],
            defaultValue: 'ingreso',
          },
          { name: 'monto', label: 'Monto (Gs.)', type: 'number', required: true, step: '1' },
          { name: 'concepto', label: 'Concepto', type: 'textarea', colSpan: 2 },
        ]}
        columns={[
          { key: 'creado_en', label: 'Fecha', format: 'date' },
          {
            key: 'tipo',
            label: 'Tipo',
            format: 'badge',
            badgeMap: { ingreso: 'success', egreso: 'danger', transferencia: 'default' },
          },
          { key: 'concepto', label: 'Concepto', emptyText: '—' },
          { key: 'monto', label: 'Monto', format: 'money', align: 'right' },
        ]}
      />
    </div>
  )
}
