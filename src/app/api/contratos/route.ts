import {
  getAuth,
  ok,
  unauth,
  dbError,
  readJson,
  parseLimit,
  parseOffset,
  requireFields,
} from '@/lib/api-helpers'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const ESTADOS = ['borrador', 'firmado', 'activo', 'finalizado', 'cancelado']

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const socio_id = url.searchParams.get('socio_id')
  const proyecto_id = url.searchParams.get('proyecto_id')
  const estado = url.searchParams.get('estado')
  const q = (url.searchParams.get('q') ?? '').trim()

  let query = supabase
    .from('contratos')
    .select('*, socios(nombre_completo, nro_socio, ci), proyectos(nombre)', { count: 'exact' })
    .order('fecha', { ascending: false })
    .range(offset, offset + limit - 1)

  if (socio_id) query = query.eq('socio_id', socio_id)
  if (proyecto_id) query = query.eq('proyecto_id', proyecto_id)
  if (estado) query = query.eq('estado', estado)
  if (q) {
    const safe = q.replace(/[,%()]/g, ' ')
    query = query.or(`numero.ilike.%${safe}%,campania.ilike.%${safe}%`)
  }

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ contratos: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['socio_id', 'proyecto_id'])
  if (missing) return ok({ error: missing }, 400)

  const estado = body.estado ?? 'borrador'
  if (!ESTADOS.includes(estado)) {
    return ok({ error: `estado debe ser uno de: ${ESTADOS.join(', ')}` }, 400)
  }
  const fecha = typeof body.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha) ? body.fecha : todayISO()

  let numero = String(body.numero ?? '').trim()
  if (!numero) {
    const year = new Date().getFullYear()
    const prefijo = `CTR-${year}-`
    const { data: existentes } = await supabase
      .from('contratos')
      .select('numero')
      .like('numero', `${prefijo}%`)
    let max = 0
    for (const c of existentes ?? []) {
      const suffix = Number(String((c as any).numero).slice(prefijo.length))
      if (Number.isFinite(suffix) && suffix > max) max = suffix
    }
    numero = `${prefijo}${String(max + 1).padStart(4, '0')}`
  }

  const fechaFirma =
    body.fecha_firma || (estado === 'firmado' || estado === 'activo' ? new Date().toISOString() : null)

  const { data, error } = await supabase
    .from('contratos')
    .insert({
      numero,
      socio_id: body.socio_id,
      proyecto_id: body.proyecto_id,
      fecha,
      campania: body.campania ? String(body.campania).trim() : null,
      estado,
      pdf_url: body.pdf_url || null,
      fecha_firma: fechaFirma,
      fecha_vencimiento: body.fecha_vencimiento || null,
    })
    .select('*, socios(nombre_completo, nro_socio, ci), proyectos(nombre)')
    .single()
  if (error) return dbError(error)
  return ok(data, 201)
}
