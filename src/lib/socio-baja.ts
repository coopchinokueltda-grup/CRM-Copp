type AnySupabase = any

export interface LiquidacionBajaStats {
  capitalAnterior: number
  capitalActual: number
  capitalTotal: number
  mesesPendientes: number
  mesesSolidaridadPendientes: number
  cuotaMensual: number
  cuotaSolidaridad: number
  deudaCuotas: number
  deudaSolidaridad: number
  totalDeducciones: number
  montoALiquidar: number
}

export interface LiquidacionBaja {
  socio: {
    id: string
    nro_socio: number
    nombre_completo: string
    ci: string | null
    direccion: string | null
    fecha_ingreso: string
    estado_socio: string
    activo: boolean
    [key: string]: any
  }
  config: {
    nombre_cooperativa?: string | null
    ruc?: string | null
    direccion?: string | null
    telefono?: string | null
    logo_url?: string | null
    cuota_mensual?: number | null
    cuota_solidaridad?: number | null
    [key: string]: any
  } | null
  stats: LiquidacionBajaStats
}

/**
 * Calcula la liquidación por baja voluntaria de un socio (portado de CoopGest):
 * - Haberes: capital integrado y aportes (anteriores y del ejercicio actual).
 * - Deducciones: cuotas sociales y de solidaridad impagas desde el mes de ingreso hasta el mes actual.
 */
export async function calcularLiquidacionBaja(
  supabase: AnySupabase,
  socioId: string
): Promise<LiquidacionBaja | null> {
  const { data: socio, error: socioError } = await supabase
    .from('socios')
    .select('*')
    .eq('id', socioId)
    .maybeSingle()
  if (socioError) throw new Error(socioError.message)
  if (!socio) return null

  const [pagosRes, configRes] = await Promise.all([
    supabase.from('pagos').select('tipo_pago, monto, fecha_pago, periodo').eq('socio_id', socioId),
    supabase.from('config').select('*').eq('id', 1).maybeSingle(),
  ])
  if (pagosRes.error) throw new Error(pagosRes.error.message)

  const pagos: { tipo_pago: string; monto: number | string; fecha_pago?: string | null; periodo?: string | null }[] =
    pagosRes.data ?? []
  const config = configRes.data ?? null

  const cuotaMensual = Number(config?.cuota_mensual ?? 10000) || 10000
  const cuotaSolidaridad = Number(config?.cuota_solidaridad ?? 5000) || 5000

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonthIdx = now.getMonth()

  let capitalAnterior = 0
  let capitalActual = 0
  for (const p of pagos) {
    if (p.tipo_pago !== 'capital_integrado' && p.tipo_pago !== 'aporte') continue
    const y = Number(String(p.fecha_pago ?? '').slice(0, 4))
    if (y < currentYear) capitalAnterior += Number(p.monto ?? 0)
    else if (y === currentYear) capitalActual += Number(p.monto ?? 0)
  }
  const capitalTotal = capitalAnterior + capitalActual

  // Períodos exigibles desde el mes de ingreso hasta el mes actual (inclusive).
  const ingreso = String(socio.fecha_ingreso ?? '').slice(0, 10)
  const mIngreso = ingreso.match(/^(\d{4})-(\d{2})/)
  let y = mIngreso ? Number(mIngreso[1]) : currentYear
  let m = mIngreso ? Number(mIngreso[2]) - 1 : currentMonthIdx
  const requiredPeriods: string[] = []
  let guard = 0
  while ((y < currentYear || (y === currentYear && m <= currentMonthIdx)) && guard < 1200) {
    requiredPeriods.push(`${y}-${String(m + 1).padStart(2, '0')}`)
    m += 1
    if (m > 11) {
      m = 0
      y += 1
    }
    guard += 1
  }

  const periodo = (p: { periodo?: string | null }) => String(p.periodo ?? '').slice(0, 7)
  const paidCuota = new Set(pagos.filter((p) => p.tipo_pago === 'cuota_social').map(periodo))
  const paidSolidaridad = new Set(pagos.filter((p) => p.tipo_pago === 'solidaridad').map(periodo))

  const mesesPendientes = requiredPeriods.filter((p) => !paidCuota.has(p)).length
  const mesesSolidaridadPendientes = requiredPeriods.filter((p) => !paidSolidaridad.has(p)).length

  const deudaCuotas = mesesPendientes * cuotaMensual
  const deudaSolidaridad = mesesSolidaridadPendientes * cuotaSolidaridad
  const totalDeducciones = deudaCuotas + deudaSolidaridad

  return {
    socio,
    config,
    stats: {
      capitalAnterior,
      capitalActual,
      capitalTotal,
      mesesPendientes,
      mesesSolidaridadPendientes,
      cuotaMensual,
      cuotaSolidaridad,
      deudaCuotas,
      deudaSolidaridad,
      totalDeducciones,
      montoALiquidar: capitalTotal - totalDeducciones,
    },
  }
}
