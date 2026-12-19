import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { ConfiguracionPanel } from '@/components/configuracion/configuracion-panel'
import type { Config, Profile } from '@/types'

export const dynamic = 'force-dynamic'

export default async function ConfiguracionPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [configRes, profilesRes] = await Promise.all([
    supabase.from('config').select('*').eq('id', 1).maybeSingle(),
    supabase.from('profiles').select('*').order('nombre', { ascending: true }),
  ])

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Configuración"
        subtitle="Datos institucionales para comprobantes y reportes, tu perfil y los roles del equipo."
      />
      <ConfiguracionPanel
        config={(configRes.data ?? null) as Config | null}
        profiles={(profilesRes.data ?? []) as Profile[]}
        currentUserId={user?.id ?? ''}
        currentEmail={user?.email ?? ''}
      />
    </div>
  )
}
