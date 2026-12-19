/**
 * Traduce errores técnicos de Supabase / PostgreSQL a mensajes claros para el usuario.
 */
export function traducirErrorSupabase(err: unknown, fallback = 'No se pudo completar la operación.'): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : ''
  const msg = raw.trim()
  if (!msg) return fallback

  const lower = msg.toLowerCase()

  if (lower.includes('permission denied for table')) {
    const tabla = msg.match(/table\s+([a-z0-9_]+)/i)?.[1]
    return tabla
      ? `No tienes permiso para modificar "${tabla}". Revisa tu rol o los permisos en Supabase.`
      : 'No tienes permiso para realizar esta acción. Revisa tu rol o los permisos en Supabase.'
  }
  if (lower.includes('row-level security')) {
    return 'La política de seguridad de la base de datos bloqueó esta acción. Verifica tu sesión y rol.'
  }
  if (lower.includes('duplicate key') || lower.includes('unique constraint')) {
    return 'Ya existe un registro con esos mismos datos. Revisa que no esté duplicado.'
  }
  if (lower.includes('violates foreign key')) {
    if (lower.includes('delete')) {
      return 'No se puede eliminar porque otros registros dependen de este elemento.'
    }
    return 'El registro relacionado no existe o no es válido. Actualiza la página e intenta de nuevo.'
  }
  if (lower.includes('violates not-null')) {
    return 'Falta completar un campo obligatorio. Revisa el formulario.'
  }
  if (lower.includes('violates check constraint')) {
    return 'Uno de los valores ingresados no es válido. Revisa los montos o fechas.'
  }
  if (lower.includes('invalid input syntax')) {
    return 'Hay un dato con formato inválido. Revisa los números y fechas.'
  }
  if (lower.includes('jwt expired') || lower.includes('session_not_found')) {
    return 'Tu sesión venció. Vuelve a iniciar sesión para continuar.'
  }
  if (lower.includes('invalid login credentials')) {
    return 'Correo electrónico o contraseña incorrectos.'
  }
  if (lower.includes('user already registered')) {
    return 'Ya existe una cuenta registrada con ese correo electrónico.'
  }
  if (lower.includes('email rate limit') || lower.includes('rate limit')) {
    return 'Demasiados intentos seguidos. Espera un minuto antes de volver a intentar.'
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'No se pudo conectar con el servidor. Verifica tu conexión a internet.'
  }

  return msg
}
