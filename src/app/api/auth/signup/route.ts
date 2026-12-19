import { ok, err, readJson } from '@/lib/api-helpers'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await readJson(req)
  const email = String(body.email ?? '').trim()
  const password = String(body.password ?? '')
  const nombre = String(body.nombre ?? '').trim()

  if (!email || !password) {
    return err('Ingresa correo electrónico y contraseña', 400)
  }
  if (password.length < 6) {
    return err('La contraseña debe tener al menos 6 caracteres', 400)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: nombre ? { nombre } : undefined },
  })
  if (error) {
    return err(error.message, 400)
  }

  return ok(
    {
      user: data.user,
      session: data.session,
      requiere_confirmacion: !data.session,
    },
    201
  )
}
