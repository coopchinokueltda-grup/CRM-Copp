/**
 * Variables de entorno de Supabase.
 * Supabase reemplazó las "anon key" y "service role key" por
 * "publishable key" (sb_publishable_...) y "secret key" (sb_secret_...).
 * Se mantienen las variables antiguas como respaldo de compatibilidad.
 */

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
}

/** Publishable key (sb_publishable_...). Reemplaza a la antigua anon key. */
export function supabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ''
  )
}

/** Secret key (sb_secret_...). Solo servidor. Reemplaza a la antigua service role key. */
export function supabaseSecretKey(): string {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
}
