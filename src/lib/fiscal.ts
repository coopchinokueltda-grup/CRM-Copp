type AnySupabase = any

const n = (v: any) => Number(v ?? 0)

export interface FiscalItem {
  id?: string
  fecha?: string
  factura?: string
  timbrado?: string
  ruc?: string
  proveedor?: string
  cliente?: string
  gravado_10?: number
  gravado_5?: number
  exentas?: number
  iva10?: number
  iva5?: number
  total?: number
  [key: string]: any
}

function parseYearFromDate(dateStr: string): number | null {
  if (!dateStr) return null
  const parts = dateStr.includes('-') ? dateStr.split('-') : dateStr.includes('/') ? dateStr.split('/') : null
  if (parts) {
    if (parts[0].length === 4) return parseInt(parts[0], 10)
    if (parts[2]?.length === 4) return parseInt(parts[2], 10)
  }
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? null : d.getFullYear()
}

function parseMonthFromDate(dateStr: string): number | null {
  if (!dateStr) return null
  const parts = dateStr.includes('-') ? dateStr.split('-') : dateStr.includes('/') ? dateStr.split('/') : null
  if (parts) {
    if (parts[0].length === 4) return parseInt(parts[1], 10)
    if (parts[2]?.length === 4) return parseInt(parts[1], 10)
  }
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? null : d.getMonth() + 1
}

function formatFecha(dateStr: string | undefined): string {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-GB')
}

function splitRuc(ruc: string | undefined): { base: string; dv: string } {
  if (!ruc) return { base: '', dv: '' }
  const [base, dv] = ruc.split('-')
  return { base: base || '', dv: dv || '' }
}

export async function fetchFiscalItems(
  supabase: AnySupabase,
  opts: {
    contribuyente_id: string
    ejercicio_id?: string | null
    tipo: 'ventas' | 'compras'
    mes?: number | null
  }
): Promise<FiscalItem[]> {
  let anio: number | null = null
  if (opts.ejercicio_id) {
    const { data: ej } = await supabase
      .from('ejercicios')
      .select('anio')
      .eq('id', opts.ejercicio_id)
      .maybeSingle()
    if (ej?.anio) anio = Number(ej.anio)
  }

  const { data, error } = await supabase
    .from(opts.tipo)
    .select('*')
    .eq('contribuyente_id', opts.contribuyente_id)
    .order('fecha', { ascending: true })
  if (error) throw new Error(error.message)

  let items = (data ?? []) as FiscalItem[]
  if (anio) items = items.filter((item) => parseYearFromDate(String(item.fecha ?? '')) === anio)
  if (opts.mes) items = items.filter((item) => parseMonthFromDate(String(item.fecha ?? '')) === opts.mes)
  return items
}

/** Genera el contenido del libro RG 90 (Marangatú) en formato pipe-delimited. */
export function buildMarangatuTxt(items: FiscalItem[]): string {
  let content = ''
  items.forEach((item) => {
    const { base: rucBase, dv } = splitRuc(String(item.ruc || ''))
    const tipoComprobante = '1'
    const razonSocial = String(item.proveedor || item.cliente || '').trim()
    const nroComprobante = String(item.factura || '')
    content += `1|${rucBase}|${dv}|${razonSocial}|${tipoComprobante}|${formatFecha(item.fecha)}|${nroComprobante}|${Math.round(
      n(item.gravado_10)
    )}|${Math.round(n(item.gravado_5))}|${Math.round(n(item.exentas))}|${Math.round(n(item.total))}\r\n`
  })
  return content
}

export const HECHAUKA_HEADER = [
  'Tipo',
  'RUC',
  'DV',
  'Razon Social',
  'Timbrado',
  'Comprobante',
  'Fecha',
  'Gravado 10',
  'IVA 10',
  'Gravado 5',
  'IVA 5',
  'Exento',
  'Total',
]

/** Genera el contenido del libro Hechauka (Versión 3.x) separado por tabulaciones. */
export function buildHechaukaTxt(items: FiscalItem[]): string {
  let content = HECHAUKA_HEADER.join('\t') + '\r\n'
  items.forEach((item) => {
    const { base: rucBase, dv } = splitRuc(String(item.ruc || ''))
    const razonSocial = String(item.proveedor || item.cliente || '').trim()
    const row = [
      '1',
      rucBase,
      dv,
      razonSocial,
      String(item.timbrado || ''),
      String(item.factura || ''),
      formatFecha(item.fecha),
      Math.round(n(item.gravado_10)),
      Math.round(n(item.iva10)),
      Math.round(n(item.gravado_5)),
      Math.round(n(item.iva5)),
      Math.round(n(item.exentas)),
      Math.round(n(item.total)),
    ]
    content += row.join('\t') + '\r\n'
  })
  return content
}

export interface CdcParsed {
  ruc: string
  factura: string
  fecha: string
}

/** Extrae RUC del emisor, número de factura y fecha desde un CDC de 44 dígitos. */
export function parseCdc(cdc: string): CdcParsed | null {
  const raw = String(cdc ?? '').trim()
  if (!/^\d{44}$/.test(raw)) return null
  try {
    const rucSinDv = raw.slice(2, 10)
    const rucDv = raw.slice(10, 11)
    const ruc = `${rucSinDv}-${rucDv}`
    const est = raw.slice(11, 14)
    const pe = raw.slice(14, 17)
    const num = raw.slice(17, 24)
    const factura = `${est}-${pe}-${num}`
    const anio = raw.slice(25, 29)
    const mes = raw.slice(29, 31)
    const dia = raw.slice(31, 33)
    const fecha = `${anio}-${mes}-${dia}`
    return { ruc, factura, fecha }
  } catch {
    return null
  }
}

const round2 = (v: number) => Math.round(v * 100) / 100

export interface AsientoAutomaticoResultado {
  creado: boolean
  asiento_id?: string
  motivo?: string
}

/**
 * Crea el asiento contable automático de una compra o venta usando el plan de cuentas
 * estándar (Caja 1.1.1.01, IVA Crédito/Débito, Compras 5.1.1 / Ventas 4.1.1).
 * No lanza excepciones: devuelve { creado: false, motivo } si faltan cuentas o datos.
 */
export async function crearAsientoAutomatico(
  supabase: AnySupabase,
  tipo: 'compras' | 'ventas',
  doc: any,
  userId?: string | null
): Promise<AsientoAutomaticoResultado> {
  try {
    const contribuyente_id = doc?.contribuyente_id
    const total = round2(n(doc?.total))
    const iva10 = round2(n(doc?.iva10))
    const iva5 = round2(n(doc?.iva5))
    if (!contribuyente_id) return { creado: false, motivo: 'Falta contribuyente_id' }
    if (total <= 0) return { creado: false, motivo: 'El comprobante no tiene monto total' }
    const fecha = doc?.fecha || new Date().toISOString().slice(0, 10)

    const { data: cuentas, error: cuentasError } = await supabase
      .from('cuentas')
      .select('id, codigo')
      .eq('contribuyente_id', contribuyente_id)
    if (cuentasError) return { creado: false, motivo: cuentasError.message }

    const findId = (code: string) => (cuentas ?? []).find((c: any) => c.codigo === code)?.id as string | undefined
    const cajaId = findId('1.1.1.01')
    const iva10CredId = findId('1.1.3.01')
    const iva5CredId = findId('1.1.3.02')
    const iva10DebId = findId('2.1.3.01')
    const iva5DebId = findId('2.1.3.02')
    const ventasId = findId('4.1.1')
    const comprasId = findId('5.1.1')

    if (!cajaId) {
      return { creado: false, motivo: "No se encontró la cuenta 'Caja' (1.1.1.01) en el plan de cuentas." }
    }

    const faltantes: string[] = []
    if (tipo === 'ventas') {
      if (!ventasId) faltantes.push('Ventas (4.1.1)')
      if (iva10 > 0 && !iva10DebId) faltantes.push('IVA Débito 10% (2.1.3.01)')
      if (iva5 > 0 && !iva5DebId) faltantes.push('IVA Débito 5% (2.1.3.02)')
    } else {
      if (!comprasId) faltantes.push('Compras (5.1.1)')
      if (iva10 > 0 && !iva10CredId) faltantes.push('IVA Crédito 10% (1.1.3.01)')
      if (iva5 > 0 && !iva5CredId) faltantes.push('IVA Crédito 5% (1.1.3.02)')
    }
    if (faltantes.length > 0) {
      return { creado: false, motivo: `Faltan cuentas contables: ${faltantes.join(', ')}` }
    }

    const neto = round2(total - iva10 - iva5)
    const lineas: { cuenta_id: string; debe: number; haber: number }[] = []

    if (tipo === 'ventas') {
      lineas.push({ cuenta_id: cajaId, debe: total, haber: 0 })
      if (neto > 0) lineas.push({ cuenta_id: ventasId!, debe: 0, haber: neto })
      if (iva10 > 0) lineas.push({ cuenta_id: iva10DebId!, debe: 0, haber: iva10 })
      if (iva5 > 0) lineas.push({ cuenta_id: iva5DebId!, debe: 0, haber: iva5 })
    } else {
      if (neto > 0) lineas.push({ cuenta_id: comprasId!, debe: neto, haber: 0 })
      if (iva10 > 0) lineas.push({ cuenta_id: iva10CredId!, debe: iva10, haber: 0 })
      if (iva5 > 0) lineas.push({ cuenta_id: iva5CredId!, debe: iva5, haber: 0 })
      lineas.push({ cuenta_id: cajaId, debe: 0, haber: total })
    }

    // Buscar el ejercicio del año del comprobante
    const anio = parseYearFromDate(fecha) ?? new Date().getFullYear()
    const { data: ejercicio } = await supabase
      .from('ejercicios')
      .select('id')
      .eq('contribuyente_id', contribuyente_id)
      .eq('anio', anio)
      .limit(1)
      .maybeSingle()

    const { data: ultimo } = await supabase
      .from('asientos')
      .select('numero')
      .eq('contribuyente_id', contribuyente_id)
      .order('numero', { ascending: false })
      .limit(1)
    const numero = Number(ultimo?.[0]?.numero ?? 0) + 1

    const numeroDoc = doc?.factura || doc?.numero_documento || ''
    const contraparte = tipo === 'ventas' ? doc?.cliente : doc?.proveedor
    const descripcion =
      tipo === 'ventas'
        ? `Venta s/ Factura N° ${numeroDoc} - ${contraparte ?? ''}`.trim()
        : `Compra s/ Factura N° ${numeroDoc} - ${contraparte ?? ''}`.trim()

    const { data: asiento, error: asientoError } = await supabase
      .from('asientos')
      .insert({
        contribuyente_id,
        ejercicio_id: ejercicio?.id ?? null,
        numero,
        fecha,
        descripcion,
        created_by: userId ?? doc?.created_by ?? null,
      })
      .select('id')
      .single()
    if (asientoError) return { creado: false, motivo: asientoError.message }

    const { error: detError } = await supabase.from('asiento_detalles').insert(
      lineas.map((l) => ({
        asiento_id: asiento.id,
        cuenta_id: l.cuenta_id,
        debe: l.debe,
        haber: l.haber,
      }))
    )
    if (detError) {
      await supabase.from('asientos').delete().eq('id', asiento.id)
      return { creado: false, motivo: detError.message }
    }

    return { creado: true, asiento_id: asiento.id }
  } catch (e: any) {
    return { creado: false, motivo: e?.message ?? 'Error al crear el asiento automático' }
  }
}
