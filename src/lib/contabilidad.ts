type AnySupabase = any

const n = (v: any) => Number(v ?? 0)

export interface BalanceFila {
  contribuyente_id: string
  contribuyente: string
  ruc: string
  cuenta_id: string
  codigo: string
  nombre: string
  tipo: string
  debe: number
  haber: number
  saldo_deudor: number
  saldo_acreedor: number
}

export interface BalanceResultado {
  filas: BalanceFila[]
  totales: {
    debe: number
    haber: number
    saldo_deudor: number
    saldo_acreedor: number
  }
}

/** Balance de comprobación (sumas y saldos) por cuenta contable. */
export async function calcularBalanceComprobacion(
  supabase: AnySupabase,
  opts: { contribuyente_id?: string | null; desde?: string | null; hasta?: string | null } = {}
): Promise<BalanceResultado> {
  let query = supabase
    .from('cuentas')
    .select(
      'id, contribuyente_id, codigo, nombre, tipo, contribuyentes(razon_social, ruc), asiento_detalles(debe, haber, asientos(fecha, contribuyente_id))'
    )
    .order('codigo', { ascending: true })

  if (opts.contribuyente_id) query = query.eq('contribuyente_id', opts.contribuyente_id)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const filas: BalanceFila[] = []
  let totalDebe = 0
  let totalHaber = 0

  for (const c of data ?? []) {
    let debe = 0
    let haber = 0
    for (const d of c.asiento_detalles ?? []) {
      const a = d.asientos
      if (!a) continue
      if (opts.contribuyente_id && a.contribuyente_id && a.contribuyente_id !== opts.contribuyente_id) continue
      if (opts.desde && a.fecha < opts.desde) continue
      if (opts.hasta && a.fecha > opts.hasta) continue
      debe += n(d.debe)
      haber += n(d.haber)
    }
    if (debe === 0 && haber === 0) continue

    totalDebe += debe
    totalHaber += haber
    const saldo = debe - haber

    filas.push({
      contribuyente_id: c.contribuyente_id,
      contribuyente: c.contribuyentes?.razon_social ?? '—',
      ruc: c.contribuyentes?.ruc ?? '—',
      cuenta_id: c.id,
      codigo: c.codigo,
      nombre: c.nombre,
      tipo: c.tipo,
      debe,
      haber,
      saldo_deudor: saldo > 0 ? saldo : 0,
      saldo_acreedor: saldo < 0 ? -saldo : 0,
    })
  }

  return {
    filas,
    totales: {
      debe: totalDebe,
      haber: totalHaber,
      saldo_deudor: Math.max(0, totalDebe - totalHaber),
      saldo_acreedor: Math.max(0, totalHaber - totalDebe),
    },
  }
}
