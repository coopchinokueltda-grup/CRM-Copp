import { getAuth, ok, unauth } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  return ok({
    user: { id: user.id, email: user.email },
    profile: profile ?? null,
  })
}

export async function POST() {
  const { supabase } = await getAuth()
  await supabase.auth.signOut()
  return ok({ success: true })
}
