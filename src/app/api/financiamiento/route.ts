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

const ESTADOS = ['pendiente', 'pagada', 'vencida', 'refinanciada']

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const limit = parseLimit(url.searchParams.get('limit'), 100, 500)
  const offset = parseOffset(url.searchParams.get('offset'))
  const socio_id = url.searchParams.get('socio_id')
  const estado = url.searchParams.get('estado')
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('financiamientos')
    .select('*, socios(nombre_completo, nro_socio), pagares(id, numero, estado, saldo, fecha_vencimiento)', {
      count: 'exact',
    })
    .order('creado_en', { ascending: false })
    .range(offset, offset + limit - 1)

  if (socio_id) query = query.eq('socio_id', socio_id)
  if (estado) query = query.eq('estado', estado)
  if (desde) query = query.gte('creado_en', desde)
  if (hasta) query = query.lte('creado_en', hasta)

  const { data, error, count } = await query
  if (error) return dbError(error)
  return ok({ financiamientos: data ?? [], total: count ?? (data ?? []).length, limit, offset })
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const missing = requireFields(body, ['socio_id', 'monto_total'])
  if (missing) return ok({ error: missing }, 400)

  const monto = Number(body.monto_total)
  if (!Number.isFinite(monto) || monto <= 0) {
    return ok({ error: 'monto_total debe ser mayor a cero' }, 400)
  }
  const estado = body.estado ?? 'pendiente'
  if (!ESTADOS.includes(estado)) {
    return ok({ error: `estado debe ser uno de: ${ESTADOS.join(', ')}` }, 400)
  }

  const saldo = body.saldo_pendiente !== undefined ? Number(body.saldo_pendiente) : monto
  if (!Number.isFinite(saldo) || saldo < 0) {
    return ok({ error: 'saldo_pendiente inválido' }, 400)
  }

  const { data: financiamiento, error } = await supabase
    .from('financiamientos')
    .insert({
      socio_id: body.socio_id,
      entrega_id: body.entrega_id || null,
      monto_total: monto,
      interes: Number(body.interes ?? 0) || 0,
      saldo_pendiente: saldo,
      fecha_vencimiento: body.fecha_vencimiento || null,
      estado,
    })
    .select('*')
    .single()
  if (error) return dbError(error)

  let pagare: any = null
  let aviso: string | null = null
  if (body.pagare && typeof body.pagare === 'object' && String(body.pagare.numero ?? '').trim()) {
    const p = body.pagare
    const { data: pagareData, error: pagareError } = await supabase
      .from('pagares')
      .insert({
        numero: String(p.numero).trim(),
        financiamiento_id: financiamiento.id,
        socio_id: body.socio_id,
        monto: p.monto !== undefined ? Number(p.monto) : monto,
        saldo: p.saldo !== undefined ? Number(p.saldo) : monto,
        fecha_emision: p.fecha_emision || todayISO(),
        fecha_vencimiento: p.fecha_vencimiento || body.fecha_vencimiento || null,
        estado: p.estado && ESTADOS.includes(p.estado) ? p.estado : 'pendiente',
      })
      .select('*')
      .single()
    if (pagareError) {
      aviso = `Financiamiento creado, pero el pagaré no: ${pagareError.message}`
    } else {
      pagare = pagareData
    }
  }

  return ok({ financiamiento, pagare, aviso }, 201)
}
