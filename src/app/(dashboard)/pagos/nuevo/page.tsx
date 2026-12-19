import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { PagoForm } from '@/components/pagos/pago-form'
import type { Config } from '@/types'

export const dynamic = 'force-dynamic'

export default async function NuevoPagoPage({
  searchParams,
}: {
  searchParams: Promise<{ socio?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  const [sociosRes, configRes] = await Promise.all([
    supabase
      .from('socios')
      .select('id, nro_socio, nombre_completo')
      .eq('activo', true)
      .order('nombre_completo'),
    supabase.from('config').select('*').eq('id', 1).maybeSingle(),
  ])

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Registrar pago"
        subtitle="El sistema valida que no exista un pago duplicado del mismo tipo en el período y genera el comprobante SIFEN."
      />
      <div className="mt-6">
        <PagoForm
          socios={sociosRes.data ?? []}
          config={(configRes.data ?? null) as Config | null}
          preselectedSocio={sp.socio}
        />
      </div>
    </div>
  )
}
