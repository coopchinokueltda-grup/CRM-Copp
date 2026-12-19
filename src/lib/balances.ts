type AnySupabase = any

const n = (v: any) => Number(v ?? 0)

export const BALANCE_REPORTES = [
  'comparativo',
  'res-173-04',
  'res-49-14',
  'sumas-saldos',
  'historial-5',
] as const

export type BalanceReporteId = (typeof BALANCE_REPORTES)[number]

export const BALANCE_REPORTE_LABELS: Record<BalanceReporteId, string> = {
  comparativo: 'Balance Comparativo',
  'res-173-04': 'Balance General - Res. 173/04',
  'res-49-14': 'Estado de Resultados - Res. 49/14',
  'sumas-saldos': 'Balance de Sumas y Saldos',
  'historial-5': 'Balance Histórico 5 Años',
}

const BALANCE_TITLES: Record<string, string> = {
  comparativo: 'Balance Comparativo',
  'res-173-04': 'Balance General - Res. 173/04',
  'res-49-14': 'Estado de Resultados - Res. 49/14',
  'sumas-saldos': 'Balance de Sumas y Saldos',
  'historial-5': 'Balance Histórico 5 Años',
}

type Cuenta = {
  id: string
  codigo: string
  nombre: string
  tipo: string
  nivel: number
  imputable?: boolean
}

type Asiento = {
  id: string
  fecha?: string
  ejercicio_id?: string | null
  detalles: { cuenta_id: string; debe?: number; haber?: number }[]
}

type Ejercicio = { id: string; anio: number; cerrado?: boolean }

export interface BalanceReport {
  reporte: BalanceReporteId
  title: string
  head: string[]
  rows: (string | number)[][]
  contribuyente_id: string
  ejercicio_id: string | null
}

function parseYearFromDate(dateStr: string | undefined): number | null {
  if (!dateStr) return null
  const parts = dateStr.includes('-') ? dateStr.split('-') : dateStr.includes('/') ? dateStr.split('/') : null
  if (parts) {
    if (parts[0].length === 4) return parseInt(parts[0], 10)
    if (parts[2]?.length === 4) return parseInt(parts[2], 10)
  }
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? null : d.getFullYear()
}

async function fetchCuentas(supabase: AnySupabase, contribuyente_id: string): Promise<Cuenta[]> {
  const { data, error } = await supabase
    .from('cuentas')
    .select('id, codigo, nombre, tipo, nivel, imputable')
    .eq('contribuyente_id', contribuyente_id)
    .order('codigo', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as any[]).map((c) => ({ ...c, nivel: Number(c.nivel ?? 1) }))
}

async function fetchEjercicios(supabase: AnySupabase, contribuyente_id: string): Promise<Ejercicio[]> {
  const { data, error } = await supabase
    .from('ejercicios')
    .select('id, anio, cerrado')
    .eq('contribuyente_id', contribuyente_id)
    .order('anio', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as any[]).map((e) => ({ ...e, anio: Number(e.anio) }))
}

async function fetchAsientos(supabase: AnySupabase, contribuyente_id: string): Promise<Asiento[]> {
  const { data, error } = await supabase
    .from('asientos')
    .select('id, fecha, ejercicio_id, asiento_detalles(cuenta_id, debe, haber)')
    .eq('contribuyente_id', contribuyente_id)
    .order('fecha', { ascending: true })
  if (error) throw new Error(error.message)
  return ((data ?? []) as any[]).map((a) => ({
    id: a.id,
    fecha: a.fecha,
    ejercicio_id: a.ejercicio_id ?? null,
    detalles: a.asiento_detalles ?? [],
  }))
}

function sortCuentas(cuentas: Cuenta[]): Cuenta[] {
  return [...cuentas].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
}

function computeSaldos(cuentas: Cuenta[], asientos: Asiento[]) {
  const saldos: Record<string, { debe: number; haber: number }> = {}
  cuentas.forEach((c) => {
    saldos[c.id] = { debe: 0, haber: 0 }
  })

  asientos.forEach((asiento) => {
    ;(asiento.detalles || []).forEach((det) => {
      const saldo = saldos[det.cuenta_id]
      if (!saldo) return
      saldo.debe += n(det.debe)
      saldo.haber += n(det.haber)
    })
  })

  const byCodigo = new Map(cuentas.filter((c) => c.codigo).map((c) => [c.codigo, c]))
  const niveles = Array.from(new Set(cuentas.map((c) => Number(c.nivel ?? 1)))).sort((a, b) => b - a)

  niveles.forEach((nivel) => {
    cuentas
      .filter((c) => Number(c.nivel ?? 1) === nivel && c.codigo)
      .forEach((hija) => {
        const padreCodigo = hija.codigo.split('.').slice(0, -1).join('.')
        const padre = padreCodigo ? byCodigo.get(padreCodigo) : undefined
        if (!padre || !saldos[padre.id] || !saldos[hija.id]) return
        saldos[padre.id].debe += saldos[hija.id].debe
        saldos[padre.id].haber += saldos[hija.id].haber
      })
  })

  return saldos
}

function saldoNatural(cuenta: Cuenta, saldo?: { debe: number; haber: number }): number {
  const debe = saldo?.debe || 0
  const haber = saldo?.haber || 0
  return cuenta.tipo === 'ACTIVO' || cuenta.tipo === 'EGRESO' ? debe - haber : haber - debe
}

function totalPorTipo(
  cuentas: Cuenta[],
  saldos: Record<string, { debe: number; haber: number }>,
  tipo: string
): number {
  const roots = cuentas.filter((c) => c.tipo === tipo && Number(c.nivel ?? 1) === 1)
  const base = roots.length ? roots : cuentas.filter((c) => c.tipo === tipo && c.imputable)
  return base.reduce((acc, c) => acc + saldoNatural(c, saldos[c.id]), 0)
}

function asientosDeEjercicio(todos: Asiento[], ejercicio: Ejercicio | undefined): Asiento[] {
  if (!ejercicio) return todos
  return todos.filter(
    (a) => a.ejercicio_id === ejercicio.id || (!a.ejercicio_id && parseYearFromDate(a.fecha) === ejercicio.anio)
  )
}

/** Genera uno de los 5 balances contables de Arandu para un contribuyente y ejercicio. */
export async function buildBalanceReport(
  supabase: AnySupabase,
  opts: { contribuyente_id: string; ejercicio_id?: string | null; reporte: string }
): Promise<BalanceReport> {
  const id = String(opts.reporte ?? '')
  if (!(BALANCE_REPORTES as readonly string[]).includes(id)) {
    throw new Error(`Reporte de balance inválido. Usa uno de: ${BALANCE_REPORTES.join(', ')}`)
  }
  if (!opts.contribuyente_id) throw new Error('Seleccione un contribuyente.')

  const cuentas = await fetchCuentas(supabase, opts.contribuyente_id)
  if (!cuentas.length) {
    throw new Error('No se encontró un plan de cuentas. Inicialízalo desde el módulo Cuentas.')
  }

  const sorted = sortCuentas(cuentas)
  const title = BALANCE_TITLES[id] || 'Balance'
  const ejercicios = await fetchEjercicios(supabase, opts.contribuyente_id)
  const actual = opts.ejercicio_id
    ? ejercicios.find((e) => e.id === opts.ejercicio_id)
    : ejercicios[ejercicios.length - 1]

  const todosAsientos = await fetchAsientos(supabase, opts.contribuyente_id)

  if (id === 'comparativo') {
    const baseActual = actual || ejercicios[ejercicios.length - 1]
    const anterior = baseActual ? ejercicios.find((e) => e.anio === baseActual.anio - 1) : undefined
    const saldosActual = computeSaldos(cuentas, asientosDeEjercicio(todosAsientos, baseActual))
    const saldosAnterior = computeSaldos(cuentas, anterior ? asientosDeEjercicio(todosAsientos, anterior) : [])
    const base = sorted.filter((c) => Number(c.nivel ?? 1) === 1)
    const lista = base.length ? base : sorted.filter((c) => c.imputable)

    const rows: (string | number)[][] = lista.map((c) => {
      const valorActual = saldoNatural(c, saldosActual[c.id])
      const valorAnterior = saldoNatural(c, saldosAnterior[c.id])
      const variacion = valorActual - valorAnterior
      const porcentaje =
        valorAnterior !== 0 ? `${((variacion / Math.abs(valorAnterior)) * 100).toFixed(1)}%` : '—'
      return [`${c.codigo} ${c.nombre}`, valorActual, valorAnterior, variacion, porcentaje]
    })

    return {
      reporte: id as BalanceReporteId,
      title,
      head: ['CUENTA', 'ACTUAL', 'ANTERIOR', 'VARIACIÓN', 'VAR. %'],
      rows,
      contribuyente_id: opts.contribuyente_id,
      ejercicio_id: baseActual?.id ?? null,
    }
  }

  if (id === 'historial-5') {
    const ultimos = ejercicios.slice(-5)
    if (!ultimos.length) throw new Error('No hay ejercicios registrados para el histórico.')

    const rows: (string | number)[][] = []
    for (const ejercicio of ultimos) {
      const asientos = asientosDeEjercicio(todosAsientos, ejercicio)
      const saldos = computeSaldos(cuentas, asientos)
      const activo = totalPorTipo(cuentas, saldos, 'ACTIVO')
      const pasivo = totalPorTipo(cuentas, saldos, 'PASIVO')
      const patrimonio = totalPorTipo(cuentas, saldos, 'PATRIMONIO')
      const ingresos = totalPorTipo(cuentas, saldos, 'INGRESO')
      const egresos = totalPorTipo(cuentas, saldos, 'EGRESO')
      rows.push([ejercicio.anio, activo, pasivo, patrimonio, ingresos, egresos, ingresos - egresos])
    }

    return {
      reporte: id as BalanceReporteId,
      title,
      head: ['AÑO', 'ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESOS', 'EGRESOS', 'RESULTADO'],
      rows,
      contribuyente_id: opts.contribuyente_id,
      ejercicio_id: actual?.id ?? ultimos[ultimos.length - 1]?.id ?? null,
    }
  }

  const asientos = asientosDeEjercicio(todosAsientos, actual)
  const saldos = computeSaldos(cuentas, asientos)

  if (id === 'sumas-saldos') {
    const rows: (string | number)[][] = sorted.map((c) => {
      const saldo = saldos[c.id] || { debe: 0, haber: 0 }
      return [c.codigo, `${c.imputable ? '  ' : ''}${c.nombre}`, saldo.debe, saldo.haber, saldoNatural(c, saldo)]
    })

    const imputables = sorted.filter((c) => c.imputable)
    const totalDebe = imputables.reduce((acc, c) => acc + (saldos[c.id]?.debe || 0), 0)
    const totalHaber = imputables.reduce((acc, c) => acc + (saldos[c.id]?.haber || 0), 0)
    rows.push(['', 'TOTALES', totalDebe, totalHaber, totalDebe - totalHaber])

    return {
      reporte: id as BalanceReporteId,
      title,
      head: ['CÓDIGO', 'CUENTA / CONCEPTO', 'DEBE', 'HABER', 'SALDO'],
      rows,
      contribuyente_id: opts.contribuyente_id,
      ejercicio_id: actual?.id ?? null,
    }
  }

  if (id === 'res-49-14') {
    const rows: (string | number)[][] = []
    for (const tipo of ['INGRESO', 'EGRESO']) {
      rows.push(['', tipo === 'INGRESO' ? 'INGRESOS' : 'EGRESOS', ''])
      sorted
        .filter((c) => c.tipo === tipo)
        .forEach((c) => rows.push([c.codigo, `${c.imputable ? '  ' : ''}${c.nombre}`, saldoNatural(c, saldos[c.id])]))
      rows.push(['', `TOTAL ${tipo === 'INGRESO' ? 'INGRESOS' : 'EGRESOS'}`, totalPorTipo(cuentas, saldos, tipo)])
    }

    const ingresos = totalPorTipo(cuentas, saldos, 'INGRESO')
    const egresos = totalPorTipo(cuentas, saldos, 'EGRESO')
    rows.push(['', 'RESULTADO DEL EJERCICIO', ingresos - egresos])

    return {
      reporte: id as BalanceReporteId,
      title,
      head: ['CÓDIGO', 'CUENTA', 'SALDO'],
      rows,
      contribuyente_id: opts.contribuyente_id,
      ejercicio_id: actual?.id ?? null,
    }
  }

  // res-173-04 (Balance General)
  const rows: (string | number)[][] = []
  for (const tipo of ['ACTIVO', 'PASIVO', 'PATRIMONIO']) {
    rows.push(['', tipo, ''])
    sorted
      .filter((c) => c.tipo === tipo)
      .forEach((c) => rows.push([c.codigo, `${c.imputable ? '  ' : ''}${c.nombre}`, saldoNatural(c, saldos[c.id])]))
    rows.push(['', `TOTAL ${tipo}`, totalPorTipo(cuentas, saldos, tipo)])
  }

  const activo = totalPorTipo(cuentas, saldos, 'ACTIVO')
  const pasivo = totalPorTipo(cuentas, saldos, 'PASIVO')
  const patrimonio = totalPorTipo(cuentas, saldos, 'PATRIMONIO')
  rows.push(['', 'TOTAL PASIVO + PATRIMONIO', pasivo + patrimonio])
  rows.push(['', 'DIFERENCIA (ACTIVO - PASIVO - PATRIMONIO)', activo - pasivo - patrimonio])

  return {
    reporte: id as BalanceReporteId,
    title,
    head: ['CÓDIGO', 'CUENTA', 'SALDO'],
    rows,
    contribuyente_id: opts.contribuyente_id,
    ejercicio_id: actual?.id ?? null,
  }
}
