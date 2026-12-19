import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import { MobileNav, Topbar } from '@/components/layout/navbar'
import { MONTHS_ES } from '@/lib/utils'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('nombre, rol')
    .eq('id', user.id)
    .single()

  const nombre = profile?.nombre || user.email?.split('@')[0] || 'Usuario'
  const rol = profile?.rol || 'operador'

  const now = new Date()
  const period = `${MONTHS_ES[now.getMonth()].slice(0, 3)} ${now.getFullYear()}`

  return (
    <div className="flex min-h-screen">
      <Sidebar period={period} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav nombre={nombre} rol={rol} />
        <Topbar nombre={nombre} rol={rol} />
        <main className="mx-auto w-full max-w-app flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  )
}
