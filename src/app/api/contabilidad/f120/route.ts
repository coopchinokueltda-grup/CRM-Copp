import { getAuth, ok, unauth, dbError, readJson } from '@/lib/api-helpers'
import { calcularF120 } from '@/lib/f120'

export const runtime = 'nodejs'

function parsePeriodo(url: URL) {
  const now = new Date()
  const contribuyenteId = url.searchParams.get('contribuyente_id') ?? ''
  const anio = Number(url.searchParams.get('anio') ?? now.getFullYear())
  const mes = Number(url.searchParams.get('mes') ?? now.getMonth() + 1)
  return { contribuyenteId, anio, mes }
}

function validarPeriodo(contribuyenteId: string, anio: number, mes: number): string | null {
  if (!contribuyenteId) return 'Falta el parámetro contribuyente_id'
  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) return 'El año es inválido'
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return 'El mes debe estar entre 1 y 12'
  return null
}

export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const { contribuyenteId, anio, mes } = parsePeriodo(url)
  const invalid = validarPeriodo(contribuyenteId, anio, mes)
  if (invalid) return ok({ error: invalid }, 400)

  try {
    const result = await calcularF120(supabase, contribuyenteId, anio, mes)
    return ok(result)
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo calcular el F120' }, 400)
  }
}

export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const contribuyenteId = String(body.contribuyente_id ?? '')
  const anio = Number(body.anio)
  const mes = Number(body.mes)
  const invalid = validarPeriodo(contribuyenteId, anio, mes)
  if (invalid) return ok({ error: invalid }, 400)

  let result: any
  try {
    result = await calcularF120(supabase, contribuyenteId, anio, mes)
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudo calcular el F120' }, 400)
  }

  const c47 = body.c47 !== undefined ? Number(body.c47) || 0 : result.r4.c47
  const c54 = body.c54 !== undefined ? Number(body.c54) || 0 : result.r5.c54
  const saldo_favor_inicial =
    body.saldo_favor_inicial !== undefined ? Number(body.saldo_favor_inicial) || 0 : result.saldo_favor_inicial
  const data = body.data !== undefined ? body.data : result

  const { data: saved, error } = await supabase
    .from('f120_saldos')
    .upsert(
      {
        contribuyente_id: contribuyenteId,
        anio,
        mes,
        c47,
        c54,
        saldo_favor_inicial,
        data,
        created_by: user.id,
      },
      { onConflict: 'contribuyente_id,anio,mes' }
    )
    .select('*')
    .single()

  if (error) return dbError(error)
  return ok({ saldo: saved, resultado: result }, 201)
}
