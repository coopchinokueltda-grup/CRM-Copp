import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { CrudManager } from '@/components/shared/crud-manager'

export const dynamic = 'force-dynamic'

export default async function ContribuyentesPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('contribuyentes')
    .select('*')
    .order('razon_social', { ascending: true })
  const contribuyentes = data ?? []
  const year = new Date().getFullYear()
  const activos = contribuyentes.filter((c) => c.estado === 'Activo').length
  const delEjercicio = contribuyentes.filter((c) => Number(c.ejercicio_fiscal) === year).length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Contribuyentes"
        subtitle="Empresas y personas atendidas en contabilidad. Abre un contribuyente para gestionar sucursales, timbrados, retenciones, recibos y más."
      />

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Contribuyentes" value={contribuyentes.length} />
        <StatCard label="Activos" value={activos} />
        <StatCard label={`Ejercicio ${year}`} value={delEjercicio} />
      </section>

      <CrudManager
        table="contribuyentes"
        title="Padrón de contribuyentes"
        singular="Contribuyente"
        rows={contribuyentes}
        detailPath="/contribuyentes"
        searchKeys={['ruc', 'razon_social', 'nombre_fantasia', 'actividad']}
        defaults={{ tipo_persona: 'JURIDICA', ejercicio_fiscal: year, saldo_favor_inicial: 0, estado: 'Activo' }}
        fields={[
          { name: 'ruc', label: 'RUC', required: true, placeholder: '80012345-6' },
          { name: 'razon_social', label: 'Razón social', required: true },
          { name: 'nombre_fantasia', label: 'Nombre de fantasía' },
          {
            name: 'tipo_persona',
            label: 'Tipo de persona',
            type: 'select',
            allowEmpty: false,
            options: [
              { value: 'JURIDICA', label: 'Jurídica' },
              { value: 'FISICA', label: 'Física' },
            ],
            defaultValue: 'JURIDICA',
          },
          { name: 'actividad', label: 'Actividad económica', required: true, placeholder: 'Comercio, servicios…' },
          { name: 'telefono', label: 'Teléfono', type: 'tel' },
          { name: 'email', label: 'Correo electrónico', type: 'email' },
          { name: 'direccion', label: 'Dirección' },
          { name: 'ejercicio_fiscal', label: 'Ejercicio fiscal', type: 'number', step: '1', defaultValue: year },
          { name: 'saldo_favor_inicial', label: 'Saldo a favor inicial (Gs.)', type: 'number', step: '1', defaultValue: 0 },
          {
            name: 'estado',
            label: 'Estado',
            type: 'select',
            options: [
              { value: 'Activo', label: 'Activo' },
              { value: 'Inactivo', label: 'Inactivo' },
            ],
            defaultValue: 'Activo',
          },
          { name: 'sucursal_principal', label: 'Sucursal principal' },
        ]}
        columns={[
          { key: 'ruc', label: 'RUC', format: 'mono' },
          { key: 'razon_social', label: 'Razón social', format: 'link' },
          { key: 'nombre_fantasia', label: 'Fantasía', emptyText: '—' },
          { key: 'actividad', label: 'Actividad' },
          { key: 'ejercicio_fiscal', label: 'Ejercicio', align: 'right', format: 'number' },
          { key: 'estado', label: 'Estado', format: 'badge', badgeMap: { Activo: 'success', Inactivo: 'neutral' } },
        ]}
      />
    </div>
  )
}
