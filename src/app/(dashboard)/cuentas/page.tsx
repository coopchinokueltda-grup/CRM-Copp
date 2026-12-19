import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { InicializarPlan } from '@/components/contabilidad/inicializar-plan'

export const dynamic = 'force-dynamic'

export default async function CuentasPage() {
  const supabase = await createClient()
  const [cuentasRes, contribRes] = await Promise.all([
    supabase
      .from('cuentas')
      .select('*, contribuyentes(razon_social)')
      .order('codigo', { ascending: true }),
    supabase.from('contribuyentes').select('id, razon_social').order('razon_social'),
  ])

  const cuentas = cuentasRes.data ?? []
  const contribuyentes = contribRes.data ?? []
  const imputables = cuentas.filter((c) => c.imputable).length
  const conPlan = new Set(cuentas.map((c) => c.contribuyente_id)).size
  const idsConPlan = new Set(cuentas.map((c) => c.contribuyente_id))
  const sinPlan = contribuyentes.filter((c) => !idsConPlan.has(c.id))

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Plan de cuentas"
        subtitle="Cuentas contables por contribuyente, organizadas por código y tipo."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Cuentas registradas" value={cuentas.length} />
        <StatCard label="Cuentas imputables" value={imputables} />
        <StatCard label="Planes activos" value={conPlan} detail={`${contribuyentes.length} contribuyentes`} />
      </section>

      <InicializarPlan contribuyentes={sinPlan} />

      <CrudManager
        table="cuentas"
        title="Cuentas contables"
        singular="Cuenta"
        rows={cuentas}
        searchKeys={['codigo', 'nombre', 'contribuyentes.razon_social']}
        defaults={{ tipo: 'ACTIVO', nivel: 1, imputable: true }}
        fields={[
          {
            name: 'contribuyente_id',
            label: 'Contribuyente',
            type: 'select',
            required: true,
            options: contribuyentes.map((c) => ({ value: c.id, label: c.razon_social })),
          },
          { name: 'codigo', label: 'Código', required: true, placeholder: '1.1.01' },
          { name: 'nombre', label: 'Nombre de la cuenta', required: true, colSpan: 2 },
          {
            name: 'tipo',
            label: 'Tipo',
            type: 'select',
            required: true,
            allowEmpty: false,
            options: [
              { value: 'ACTIVO', label: 'Activo' },
              { value: 'PASIVO', label: 'Pasivo' },
              { value: 'PATRIMONIO', label: 'Patrimonio' },
              { value: 'INGRESO', label: 'Ingreso' },
              { value: 'EGRESO', label: 'Egreso' },
            ],
          },
          { name: 'nivel', label: 'Nivel', type: 'number', step: '1', defaultValue: 1 },
          { name: 'imputable', label: 'Imputable', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'contribuyentes.razon_social', label: 'Contribuyente' },
          { key: 'codigo', label: 'Código', format: 'mono' },
          { key: 'nombre', label: 'Cuenta' },
          {
            key: 'tipo',
            label: 'Tipo',
            format: 'badge',
            badgeMap: { ACTIVO: 'success', PASIVO: 'danger', PATRIMONIO: 'default', INGRESO: 'success', EGRESO: 'warning' },
          },
          { key: 'nivel', label: 'Nivel', align: 'right', format: 'number' },
          { key: 'imputable', label: 'Imputable', format: 'boolean' },
        ]}
      />
    </div>
  )
}
