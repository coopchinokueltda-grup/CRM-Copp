import { getAuth, ok, unauth, dbError, readJson } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const rows: any[] = Array.isArray(body) ? body : Array.isArray(body.socios) ? body.socios : []
  if (rows.length === 0) {
    return ok({ error: 'Envía un arreglo de socios en el cuerpo (o en la propiedad "socios").' }, 400)
  }

  const normalized = rows
    .filter((r) => r && typeof r === 'object' && String(r.nombre_completo ?? '').trim())
    .map((r) => {
      const estado = String(r.estado_socio ?? 'activo').toLowerCase()
      return {
        nombre_completo: String(r.nombre_completo).trim(),
        ci: r.ci ? String(r.ci).trim() : null,
        telefono: r.telefono ? String(r.telefono).trim() : null,
        email: r.email ? String(r.email).trim() : null,
        direccion: r.direccion ? String(r.direccion).trim() : null,
        comunidad: r.comunidad ? String(r.comunidad).trim() : null,
        fecha_ingreso: r.fecha_ingreso ? String(r.fecha_ingreso).slice(0, 10) : null,
        estado_socio: ['activo', 'suspendido', 'renunciado', 'expulsado'].includes(estado)
          ? estado
          : 'activo',
        activo: estado === 'activo',
      }
    })
    .map((r, i, arr) => {
      if (!r.fecha_ingreso) {
        // La base aplica DEFAULT CURRENT_DATE si se omite
        delete (r as any).fecha_ingreso
      }
      return r
    })

  if (normalized.length === 0) {
    return ok({ error: 'Ninguna fila tiene el campo "nombre_completo".' }, 400)
  }

  let insertados = 0
  const errores: string[] = []
  for (let i = 0; i < normalized.length; i += 100) {
    const chunk = normalized.slice(i, i + 100)
    const { error, count } = await supabase.from('socios').insert(chunk, { count: 'exact' })
    if (error) errores.push(error.message)
    else insertados += count ?? chunk.length
  }

  return ok({ insertados, total: normalized.length, errores }, errores.length && !insertados ? 400 : 201)
}
