import { monthRange } from '@/lib/utils'

type AnySupabase = any

const n = (x: any) => Number(x || 0)

export interface F120Result {
  contribuyente_id: string
  anio: number
  mes: number
  periodo: { start: string; end: string }
  debug: {
    ventas_count: number
    compras_count: number
    retenciones_count: number
    recibos_count: number
    total_recibos_ingreso: number
    total_recibos_egreso: number
    saldo_favor_contribuyente: number
    tiene_f120_anterior: boolean
  }
  saldo_favor_inicial: number
  total_ventas: number
  total_compras: number
  iva_debito: number
  iva_credito: number
  iva_a_pagar: number
  saldo_favor_mes: number
  r1: Record<string, number>
  r2: Record<string, number>
  r3: Record<string, number>
  r4: Record<string, number>
  r5: Record<string, number>
  r6: Record<string, number>
  estado: string
}

/**
 * Cálculo del Formulario 120 (IVA) — portado de Arandu.
 * Bases: gravado_10 y gravado_5 incluyen IVA; base neta = gravado - iva.
 */
export async function calcularF120(
  supabase: AnySupabase,
  contribuyenteId: string,
  anio: number,
  mes: number
): Promise<F120Result> {
  if (!contribuyenteId || !anio || !mes) throw new Error('Faltan parámetros: contribuyente, año y mes')
  if (mes < 1 || mes > 12) throw new Error('Mes inválido')

  const { start, end } = monthRange(anio, mes)

  const { data: contribuyente } = await supabase
    .from('contribuyentes')
    .select('saldo_favor_inicial')
    .eq('id', contribuyenteId)
    .single()

  const saldoFavorInicial = Number(contribuyente?.saldo_favor_inicial || 0)

  // Buscar el último F120 guardado antes del mes actual (retrocediendo mes a mes)
  let prevF120Data: any = null
  let searchYear = anio
  let searchMonth = mes - 1
  if (searchMonth < 1) {
    searchMonth = 12
    searchYear = anio - 1
  }

  for (let i = 0; i < 12; i++) {
    const { data: f120 } = await supabase
      .from('f120_saldos')
      .select('c47,c54,saldo_favor_inicial')
      .eq('contribuyente_id', contribuyenteId)
      .eq('anio', searchYear)
      .eq('mes', searchMonth)
      .maybeSingle()

    if (f120) {
      prevF120Data = f120
      break
    }

    searchMonth--
    if (searchMonth < 1) {
      searchMonth = 12
      searchYear--
    }
  }

  const c46_anterior = prevF120Data ? n(prevF120Data.c47) : saldoFavorInicial
  const c54_anterior = prevF120Data ? n(prevF120Data.c54) : saldoFavorInicial > 0 ? saldoFavorInicial : 0

  const histStartDate = new Date(anio, mes - 6, 1)
  const histStart = monthRange(histStartDate.getFullYear(), histStartDate.getMonth() + 1).start

  const [ventas, compras, retenciones, histVentas, recibos] = await Promise.all([
    supabase.from('ventas').select('gravado_10,gravado_5,exentas,iva10,iva5,total,fecha').eq('contribuyente_id', contribuyenteId).gte('fecha', start).lte('fecha', end),
    supabase.from('compras').select('gravado_10,gravado_5,exentas,iva10,iva5,total,fecha').eq('contribuyente_id', contribuyenteId).gte('fecha', start).lte('fecha', end),
    supabase.from('retenciones').select('monto_retenido,fecha').eq('contribuyente_id', contribuyenteId).gte('fecha', start).lte('fecha', end),
    supabase.from('ventas').select('gravado_10,gravado_5,exentas,iva10,iva5,fecha').eq('contribuyente_id', contribuyenteId).gte('fecha', histStart).lte('fecha', end),
    supabase.from('recibos').select('monto_total,tipo,fecha').eq('contribuyente_id', contribuyenteId).gte('fecha', start).lte('fecha', end),
  ])

  const vd = ventas.data || []
  const cd = compras.data || []
  const hd = histVentas.data || []
  const rd = recibos.data || []

  // ── RUBRO 1: Ventas ─────────────────────────────────────────
  const c10 = vd.reduce((s: number, v: any) => s + (n(v.gravado_10) - n(v.iva10)), 0)
  const c22 = vd.reduce((s: number, v: any) => s + n(v.iva10), 0)
  const c150 = 0
  const c156 = 0
  const c151 = vd.reduce((s: number, v: any) => s + (n(v.gravado_5) - n(v.iva5)), 0)
  const c157 = vd.reduce((s: number, v: any) => s + n(v.iva5), 0)
  const c12 = vd.reduce((s: number, v: any) => s + n(v.exentas), 0)
  const c152 = 0
  const c153 = 0
  const c14 = 0
  const c15 = 0
  const c23 = 0
  const c154 = 0
  const c158 = 0
  const c155 = 0
  const c159 = 0
  const c17 = 0
  const c18 = c10 + c150 + c151 + c12 + c152 + c153 + c14 + c15 + c154 + c155 + c17
  const c21 = c156 + c157 + c158 + c159
  const c24 = c22 + c23

  // ── RUBRO 2: Acumulado 6 meses ──────────────────────────────
  const c160 = hd.reduce((s: number, v: any) => s + n(v.gravado_10) + n(v.gravado_5), 0)
  const c161 = 0
  const c26 = hd.reduce((s: number, v: any) => s + n(v.exentas), 0)
  const c27 = c160 + c161 + c26
  const c162 = 0
  const c163 = 0
  const c29 = 0
  const c30 = c162 + c163 + c29
  const c31 = c27 + c30

  // ── RUBRO 3: Compras ────────────────────────────────────────
  const c32 = cd.reduce((s: number, c: any) => s + (n(c.gravado_5) - n(c.iva5)), 0)
  const c35 = cd.reduce((s: number, c: any) => s + (n(c.gravado_10) - n(c.iva10)), 0)
  const c38 = cd.reduce((s: number, c: any) => s + n(c.iva10) + n(c.iva5), 0)
  const c33 = 0
  const c36 = 0
  const c39 = 0
  const c164 = c31 > 0 ? Math.round(c39 * (c27 / c31)) : 0
  const c165 = 0
  const c34 = 0
  const c37 = 0
  const c42 = 0
  const c43 = c38 + c164 + c165 + c42

  // ── RUBRO 4: Determinación del impuesto ─────────────────────
  const c44 = c21 + c24
  const c45 = c43
  const c46 = c46_anterior
  const sumC = c45 + c46
  const c166 = c44 < sumC ? sumC - c44 : 0
  const c167 = 0
  const c47 = Math.max(0, c166 - c167)
  const c48 = c44 > sumC ? c44 - sumC : 0
  const c49 = 0
  const c168 = 0
  const c50 = Math.max(0, c48 - c49 - c168)

  // ── RUBRO 5: Saldo financiero ───────────────────────────────
  const c55 = c50
  const c51 = c54_anterior
  const c52 = (retenciones.data || []).reduce((s: number, r: any) => s + n(r.monto_retenido), 0)
  const c169 = 0
  const c56 = 0
  const c53 = c51 + c52 + c169
  const c57 = c55 + c56
  const c54 = c53 > c57 ? c53 - c57 : 0
  const c58 = c57 > c53 ? c57 - c53 : 0

  // ── RUBRO 6: Informativo ────────────────────────────────────
  const c59 = 0
  const c65 = 0
  const c60 = 0
  const c66 = 0
  const c61 = 0
  const c62 = 0
  const c63 = 0
  const c64 = c65 + c66
  const c170 = c58 > 0 ? c64 : 0

  const totalVentas = vd.reduce((s: number, v: any) => s + n(v.total), 0)
  const totalCompras = cd.reduce((s: number, c: any) => s + n(c.total), 0)
  const totalRecibosIngreso = rd.filter((r: any) => r.tipo === 'INGRESO').reduce((s: number, r: any) => s + n(r.monto_total), 0)
  const totalRecibosEgreso = rd.filter((r: any) => r.tipo === 'EGRESO').reduce((s: number, r: any) => s + n(r.monto_total), 0)

  return {
    contribuyente_id: contribuyenteId,
    anio,
    mes,
    periodo: { start, end },
    debug: {
      ventas_count: vd.length,
      compras_count: cd.length,
      retenciones_count: retenciones.data?.length ?? 0,
      recibos_count: rd.length,
      total_recibos_ingreso: totalRecibosIngreso,
      total_recibos_egreso: totalRecibosEgreso,
      saldo_favor_contribuyente: saldoFavorInicial,
      tiene_f120_anterior: !!prevF120Data,
    },
    saldo_favor_inicial: c46_anterior,
    total_ventas: totalVentas,
    total_compras: totalCompras,
    iva_debito: c44,
    iva_credito: c43,
    iva_a_pagar: c50,
    saldo_favor_mes: c47,
    r1: { c10, c22, c150, c156, c151, c157, c12, c152, c153, c14, c15, c23, c154, c158, c155, c159, c17, c18, c21, c24 },
    r2: { c160, c161, c26, c27, c162, c163, c29, c30, c31 },
    r3: { c32, c35, c38, c33, c36, c39, c164, c165, c34, c37, c42, c43 },
    r4: { c44, c45, c46, c166, c167, c47, c48, c49, c168, c50 },
    r5: { c55, c51, c52, c169, c56, c53, c57, c54, c58 },
    r6: { c59, c65, c60, c66, c61, c62, c63, c64, c170 },
    estado: 'CÁLCULO',
  }
}
