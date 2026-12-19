import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'
import { formatGs, formatNumber, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function CosechasPage() {
  const supabase = await createClient()

  const [cosechasRes, sociosRes, contratosRes] = await Promise.all([
    supabase
      .from('cosechas')
      .select('*, socios(nombre_completo, nro_socio), contratos(numero)')
      .order('fecha', { ascending: false }),
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo')
      .order('nombre_completo'),
    supabase
      .from('contratos')
      .select('id, numero, socios(nombre_completo)')
      .order('numero', { ascending: false }),
  ])

  const cosechas = cosechasRes.data ?? []
  const totalKg = cosechas.reduce((s, c) => s + Number(c.kg_entregados), 0)
  const totalMonto = cosechas.reduce((s, c) => s + Number(c.total_bruto), 0)
  const precioPromedio = totalKg > 0 ? totalMonto / totalKg : 0
  const sociosConEntrega = new Set(cosechas.map((c) => c.socio_id)).size

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Cosechas"
        subtitle="Registro de entregas de producción de los socios. El total bruto se calcula como kilos × precio."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Entregas registradas" value={cosechas.length} detail={`${sociosConEntrega} socios entregaron`} />
        <StatCard label="Kilos entregados" value={`${formatNumber(totalKg)} kg`} />
        <StatCard label="Valor de la producción" value={formatGs(totalMonto)} />
        <StatCard label="Precio promedio por kg" value={formatGs(precioPromedio)} />
      </section>

      <CrudManager
        table="cosechas"
        title="Entregas de cosecha"
        singular="Cosecha"
        rows={cosechas}
        searchKeys={['socios.nombre_completo', 'calidad', 'contratos.numero']}
        defaults={{ fecha: todayISO(), precio_kg: 7500 }}
        derivations={[{ target: 'total_bruto', op: 'mul', a: 'kg_entregados', b: 'precio_kg', round: 0 }]}
        fields={[
          {
            name: 'socio_id',
            label: 'Socio',
            type: 'select',
            required: true,
            options: (sociosRes.data ?? []).map((s) => ({
              value: s.id,
              label: `N° ${String(s.nro_socio).padStart(4, '0')} · ${s.nombre_completo}`,
            })),
          },
          {
            name: 'contrato_id',
            label: 'Contrato',
            type: 'select',
            options: (contratosRes.data ?? []).map((c: any) => ({
              value: c.id,
              label: `${c.numero}${c.socios?.nombre_completo ? ` · ${c.socios.nombre_completo}` : ''}`,
            })),
          },
          { name: 'fecha', label: 'Fecha de entrega', type: 'date', required: true, defaultValue: todayISO() },
          { name: 'calidad', label: 'Calidad', placeholder: 'Primera, Segunda…' },
          { name: 'kg_entregados', label: 'Kilos entregados', type: 'number', required: true, step: '0.01' },
          { name: 'precio_kg', label: 'Precio por kg (Gs.)', type: 'number', required: true, step: '1', defaultValue: 7500 },
          { name: 'humedad', label: 'Humedad (%)', type: 'number', step: '0.01' },
          {
            name: 'total_bruto',
            label: 'Total bruto (Gs.)',
            type: 'number',
            step: '1',
            hint: 'Se calcula automáticamente al ingresar kilos y precio.',
          },
          { name: 'observaciones', label: 'Observaciones', type: 'textarea', colSpan: 2 },
        ]}
        columns={[
          { key: 'fecha', label: 'Fecha', format: 'date' },
          { key: 'socios.nombre_completo', label: 'Socio' },
          { key: 'contratos.numero', label: 'Contrato', emptyText: 'Sin contrato' },
          { key: 'kg_entregados', label: 'Kg', format: 'number', align: 'right' },
          { key: 'precio_kg', label: 'Precio/kg', format: 'money', align: 'right' },
          { key: 'total_bruto', label: 'Total bruto', format: 'money', align: 'right' },
          { key: 'calidad', label: 'Calidad', emptyText: '—' },
        ]}
      />
    </div>
  )
}
