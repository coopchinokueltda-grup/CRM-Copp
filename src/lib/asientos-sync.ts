import { crearAsientoAutomatico, fetchFiscalItems } from './fiscal'

type AnySupabase = any

export interface SyncAsientosResult {
  creados: number
  yaExistian: number
  omitidos: number
  avisos: { tipo: string; factura: string; motivo: string }[]
}

function prefijoAsiento(tipo: 'compras' | 'ventas', nro: string): string {
  return `${tipo === 'ventas' ? 'Venta' : 'Compra'} s/ Factura N° ${nro}`
}

/**
 * Sincroniza compras y ventas que todavía no tienen asiento contable (portado de Arandu).
 * Omite comprobantes sin número o con total 0 (por ejemplo, compras pendientes importadas por CDC).
 */
export async function sincronizarAsientosFaltantes(
  supabase: AnySupabase,
  opts: { contribuyente_id: string; ejercicio_id?: string | null; userId?: string | null }
): Promise<SyncAsientosResult> {
  if (!opts.contribuyente_id) throw new Error('Seleccione un contribuyente.')

  const result: SyncAsientosResult = { creados: 0, yaExistian: 0, omitidos: 0, avisos: [] }

  const { data: asientos, error } = await supabase
    .from('asientos')
    .select('descripcion')
    .eq('contribuyente_id', opts.contribuyente_id)
  if (error) throw new Error(error.message)

  const existentes = new Set<string>((asientos ?? []).map((a: any) => String(a.descripcion ?? '')))
  const hasAsiento = (prefijo: string) => {
    for (const d of existentes) {
      if (d.startsWith(prefijo)) return true
    }
    return false
  }

  for (const tipo of ['compras', 'ventas'] as const) {
    const docs = await fetchFiscalItems(supabase, {
      contribuyente_id: opts.contribuyente_id,
      ejercicio_id: opts.ejercicio_id || null,
      tipo,
    })

    for (const doc of docs) {
      const nro = String(doc.factura || doc.numero_documento || '').trim()
      if (!nro) {
        result.omitidos += 1
        continue
      }
      const prefijo = prefijoAsiento(tipo, nro)
      if (hasAsiento(prefijo)) {
        result.yaExistian += 1
        continue
      }
      if (Number(doc.total ?? 0) <= 0) {
        result.omitidos += 1
        continue
      }

      const r = await crearAsientoAutomatico(supabase, tipo, doc, opts.userId)
      if (r.creado) {
        result.creados += 1
        existentes.add(prefijo)
      } else if (result.avisos.length < 20) {
        result.avisos.push({ tipo, factura: nro, motivo: r.motivo ?? 'Error desconocido' })
      }
    }
  }

  return result
}
