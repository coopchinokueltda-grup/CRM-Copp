import { getAuth, ok, unauth, dbError } from '@/lib/api-helpers'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00`)
  d.setDate(d.getDate() + dias)
  return d.toISOString().slice(0, 10)
}

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const hoy = todayISO()
  const inicio30 = sumarDias(hoy, -29)
  const inicio7 = sumarDias(hoy, -6)

  const [empRes, asiHoyRes, permisosRes, asi30Res] = await Promise.all([
    supabase.from('empleados').select('id, estado, departamento, turno_id'),
    supabase.from('asistencia').select('empleado_id, estado, late_minutes').eq('fecha', hoy),
    supabase.from('solicitudes_permiso').select('id, estado, fecha_inicio, fecha_fin'),
    supabase.from('asistencia').select('fecha, estado, late_minutes').gte('fecha', inicio30).lte('fecha', hoy),
  ])

  if (empRes.error) return dbError(empRes.error)
  if (asiHoyRes.error) return dbError(asiHoyRes.error)
  if (permisosRes.error) return dbError(permisosRes.error)
  if (asi30Res.error) return dbError(asi30Res.error)

  const empleados = empRes.data ?? []
  const activos = empleados.filter((e) => e.estado === 'Activo')
  const inactivos = empleados.length - activos.length

  const porDepartamento: Record<string, number> = {}
  for (const e of empleados) {
    const dep = e.departamento || 'Sin departamento'
    porDepartamento[dep] = (porDepartamento[dep] ?? 0) + 1
  }

  const asiHoy = asiHoyRes.data ?? []
  const hoyPorEstado = {
    Presente: asiHoy.filter((a) => a.estado === 'Presente').length,
    Tardanza: asiHoy.filter((a) => a.estado === 'Tardanza').length,
    Permiso: asiHoy.filter((a) => a.estado === 'Permiso').length,
    Ausente: asiHoy.filter((a) => a.estado === 'Ausente').length,
  }
  const conMarcacionHoy = new Set(asiHoy.map((a) => a.empleado_id)).size
  const sinRegistroHoy = Math.max(0, activos.length - conMarcacionHoy)
  const tasaAsistenciaHoy =
    activos.length > 0
      ? Math.round(((hoyPorEstado.Presente + hoyPorEstado.Tardanza) / activos.length) * 100)
      : 0

  const permisos = permisosRes.data ?? []
  const permisosPendientes = permisos.filter((p) => p.estado === 'Pendiente').length

  // Serie de los últimos 7 días
  const porFecha = new Map<string, { presentes: number; tardanzas: number; permisos: number; ausentes: number }>()
  for (let i = 6; i >= 0; i--) {
    porFecha.set(sumarDias(hoy, -i), { presentes: 0, tardanzas: 0, permisos: 0, ausentes: 0 })
  }
  for (const a of asi30Res.data ?? []) {
    if (a.fecha < inicio7) continue
    const row = porFecha.get(a.fecha)
    if (!row) continue
    if (a.estado === 'Presente') row.presentes += 1
    else if (a.estado === 'Tardanza') row.tardanzas += 1
    else if (a.estado === 'Permiso') row.permisos += 1
    else row.ausentes += 1
  }
  const serie7Dias = Array.from(porFecha.entries()).map(([fecha, v]) => ({ fecha, ...v }))

  const registros30 = asi30Res.data ?? []
  const totalTardanzas30 = registros30.filter((a) => a.estado === 'Tardanza').length
  const minutosTardanza30 = registros30.reduce((s, a) => s + Number(a.late_minutes ?? 0), 0)

  return ok({
    fecha: hoy,
    empleados: {
      total: empleados.length,
      activos: activos.length,
      inactivos,
      por_departamento: porDepartamento,
    },
    asistencia_hoy: {
      ...hoyPorEstado,
      sin_registro: sinRegistroHoy,
      total_marcaciones: asiHoy.length,
      tasa_asistencia: tasaAsistenciaHoy,
    },
    permisos: {
      total: permisos.length,
      pendientes: permisosPendientes,
    },
    ultimos_30_dias: {
      desde: inicio30,
      hasta: hoy,
      registros: registros30.length,
      tardanzas: totalTardanzas30,
      minutos_tardanza: minutosTardanza30,
    },
    serie_7_dias: serie7Dias,
  })
}
