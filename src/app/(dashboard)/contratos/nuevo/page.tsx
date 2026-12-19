import { createClient } from '@/lib/supabase/server'
import { ContratoForm } from '@/components/contratos/contrato-form'
import { PageHeader } from '@/components/shared/page-header'

export const dynamic = 'force-dynamic'

export default async function NuevoContratoPage() {
  const supabase = await createClient()
  const year = new Date().getFullYear()

  const [sociosRes, proyectosRes, countRes] = await Promise.all([
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo, ci')
      .eq('activo', true)
      .order('nombre_completo', { ascending: true }),
    supabase.from('proyectos').select('id, nombre').eq('activo', true).order('nombre'),
    supabase.from('contratos').select('*', { count: 'exact', head: true }),
  ])

  const siguiente = (countRes.count ?? 0) + 1
  const sugeridoNumero = `CTR-${year}-${String(siguiente).padStart(4, '0')}`

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Nuevo contrato"
        subtitle="Vincula un socio con un proyecto agrícola. Podrás generar el PDF y cambiar su estado desde la ficha."
      />
      <div className="mt-6">
        <ContratoForm
          socios={sociosRes.data ?? []}
          proyectos={proyectosRes.data ?? []}
          sugeridoNumero={sugeridoNumero}
        />
      </div>
    </div>
  )
}
