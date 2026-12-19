import { getAuth, ok, err, readJson } from '@/lib/api-helpers'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await readJson(req)
  const email = String(body.email ?? '').trim()
  const password = String(body.password ?? '')
  if (!email || !password) {
    return err('Ingresa correo electrónico y contraseña', 400)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    return err(error.message, 401)
  }

  return ok({ user: data.user, session: data.session })
}
