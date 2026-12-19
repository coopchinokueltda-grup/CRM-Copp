import { getAuth, ok, unauth, dbError, readJson } from '@/lib/api-helpers'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

const ESTADOS = ['Presente', 'Tardanza', 'Permiso', 'Ausente']
const METODOS = ['Manual', 'QR Móvil', 'Sistema']

function minutosDeHora(hora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hora)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const desde = url.searchParams.get('desde')
  const hasta = url.searchParams.get('hasta')

  let query = supabase
    .from('asistencia')
    .select('*')
    .eq('empleado_id', id)
    .order('fecha', { ascending: false })
    .limit(200)
  if (desde) query = query.gte('fecha', desde)
  if (hasta) query = query.lte('fecha', hasta)

  const { data, error } = await query
  if (error) return dbError(error)
  return ok({ asistencia: data ?? [] })
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)

  const { data: empleado, error: empError } = await supabase
    .from('empleados')
    .select('id, nombre, turno_id, turnos(inicio, tolerancia_minutos)')
    .eq('id', id)
    .maybeSingle()
  if (empError) return dbError(empError)
  if (!empleado) return ok({ error: 'Empleado no encontrado' }, 404)

  const fecha =
    typeof body.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha) ? body.fecha : todayISO()

  const { data: existente } = await supabase
    .from('asistencia')
    .select('*')
    .eq('empleado_id', id)
    .eq('fecha', fecha)
    .maybeSingle()

  const checkIn =
    body.check_in !== undefined ? body.check_in || null : existente?.check_in ?? null
  const checkOut =
    body.check_out !== undefined ? body.check_out || null : existente?.check_out ?? null

  if (body.estado !== undefined && !ESTADOS.includes(body.estado)) {
    return ok({ error: `estado debe ser uno de: ${ESTADOS.join(', ')}` }, 400)
  }
  const metodo = body.metodo ?? existente?.metodo ?? 'Manual'
  if (!METODOS.includes(metodo)) {
    return ok({ error: `metodo debe ser uno de: ${METODOS.join(', ')}` }, 400)
  }

  // Calcular tardanza contra el turno del empleado
  let tardanzaMinutos = 0
  const turno = (empleado as any).turnos
  if (checkIn && turno?.inicio) {
    const inicio = minutosDeHora(String(turno.inicio))
    const entrada = minutosDeHora(String(checkIn))
    if (inicio !== null && entrada !== null) {
      const diff = entrada - inicio
      if (diff > Number(turno.tolerancia_minutos ?? 0)) tardanzaMinutos = diff
    }
  }

  let estado: string = body.estado ?? existente?.estado ?? 'Presente'
  if (body.estado === undefined && checkIn && body.check_in !== undefined) {
    estado = tardanzaMinutos > 0 ? 'Tardanza' : 'Presente'
  }
  const lateMinutes =
    body.late_minutes !== undefined
      ? Number(body.late_minutes) || 0
      : body.check_in !== undefined
        ? tardanzaMinutos
        : existente?.late_minutes ?? tardanzaMinutos

  const payload = {
    empleado_id: id,
    fecha,
    check_in: checkIn,
    check_out: checkOut,
    estado,
    metodo,
    audit_note: body.audit_note !== undefined ? body.audit_note || null : existente?.audit_note ?? null,
    late_minutes: lateMinutes,
    actualizado_en: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('asistencia')
    .upsert(payload, { onConflict: 'empleado_id,fecha' })
    .select('*')
    .single()
  if (error) return dbError(error)

  return ok({ asistencia: data, tardanza: { tarde: tardanzaMinutos > 0, minutos: tardanzaMinutos } }, 201)
}
