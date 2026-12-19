import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export type ServerSupabase = Awaited<ReturnType<typeof createClient>>

/** Devuelve el cliente de Supabase del servidor y el usuario autenticado. */
export async function getAuth() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return { supabase, user }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data as any, { status })
}

export function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export function unauth() {
  return err('No autorizado. Inicia sesión nuevamente.', 401)
}

export function dbError(error: any, fallback = 'Error en la base de datos') {
  const msg = error?.message ?? fallback
  const status = error?.code === '23505' ? 409 : 400
  return err(msg, status)
}

/** Toma solo las claves permitidas que vengan definidas en el cuerpo. */
export function pickDefined(body: Record<string, any>, keys: string[]) {
  const out: Record<string, any> = {}
  for (const key of keys) {
    if (body[key] !== undefined) out[key] = body[key]
  }
  return out
}

export function parseLimit(value: string | null, fallback = 100, max = 500) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(Math.floor(n), max)
}

export function parseOffset(value: string | null) {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.floor(n)
}

export function requireFields(body: Record<string, any>, fields: string[]): string | null {
  for (const f of fields) {
    const v = body[f]
    if (v === undefined || v === null || String(v).trim() === '') {
      return `El campo "${f}" es obligatorio`
    }
  }
  return null
}

export async function readJson(req: Request): Promise<Record<string, any>> {
  try {
    const data = await req.json()
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}
