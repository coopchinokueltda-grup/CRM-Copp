import { getAuth, ok } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function POST() {
  const { supabase } = await getAuth()
  await supabase.auth.signOut()
  return ok({ success: true })
}
