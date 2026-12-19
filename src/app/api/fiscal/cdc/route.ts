import { getAuth, ok, unauth, dbError, readJson } from '@/lib/api-helpers'
import { crearAsientoAutomatico, parseCdc } from '@/lib/fiscal'
import { todayISO } from '@/lib/utils'

export const runtime = 'nodejs'

function parseMesIva(value: any): '10' | '5' | 'exenta' {
  if (value === '5' || value === 5) return '5'
  if (value === 'exenta' || value === 'exento') return 'exenta'
  return '10'
}

/**
 * POST /api/fiscal/cdc
 * Modo 1 (manual / sincronización individual):
 *   { contribuyente_id, cdc, proveedor, monto_total, condicion?, tipo_iva?: '10'|'5'|'exenta', timbrado?, ejercicio_id? }
 * Modo 2 (carga masiva):
 *   { contribuyente_id, cdcs: string[] }
 */
export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const body = await readJson(req)
  const contribuyente_id = String(body?.contribuyente_id ?? '').trim()
  if (!contribuyente_id) return ok({ error: 'contribuyente_id es obligatorio' }, 400)

  // ── Carga masiva de CDCs ──
  if (Array.isArray(body?.cdcs)) {
    const cdcs: string[] = body.cdcs.map((c: any) => String(c ?? '').trim()).filter(Boolean)
    if (cdcs.length === 0) return ok({ error: 'El archivo no contiene CDCs.' }, 400)
    if (cdcs.length > 200) return ok({ error: 'Máximo 200 CDCs por solicitud' }, 400)

    const resultados: any[] = []
    let importados = 0
    let fallidos = 0

    for (let i = 0; i < cdcs.length; i++) {
      const cdc = cdcs[i]
      if (!/^\d{44}$/.test(cdc)) {
        fallidos += 1
        resultados.push({ indice: i, cdc, ok: false, error: 'El CDC no tiene 44 dígitos' })
        continue
      }
      const parsed = parseCdc(cdc)
      const payload = {
        contribuyente_id,
        cdc,
        fecha: parsed?.fecha || todayISO(),
        factura: parsed?.factura || 'SIN-COMPROBANTE',
        timbrado: '15000000',
        proveedor: parsed ? `Proveedor RUC ${parsed.ruc}` : 'Proveedor SIFEN (completar)',
        ruc: parsed?.ruc || '80000001-2',
        condicion: 'Contado',
        moneda: 'GS',
        tipo_cambio: 1,
        gravado_10: 0,
        gravado_5: 0,
        exentas: 0,
        iva10: 0,
        iva5: 0,
        total: 0,
        observacion: 'Importado vía CDC - Completar razón social y monto',
        created_by: user.id,
      }
      const { data, error } = await supabase.from('compras').insert(payload).select('id').single()
      if (error) {
        fallidos += 1
        resultados.push({ indice: i, cdc, ok: false, error: error.message })
      } else {
        importados += 1
        resultados.push({ indice: i, cdc, ok: true, compra_id: data.id, factura: payload.factura })
      }
    }

    return ok(
      { total: cdcs.length, importados, fallidos, resultados },
      importados > 0 ? 201 : 400
    )
  }

  // ── Sincronización individual con datos completos ──
  const cdc = String(body?.cdc ?? '').trim()
  if (!/^\d{44}$/.test(cdc)) {
    return ok({ error: 'Ingrese un código CDC de 44 dígitos válido.' }, 400)
  }
  const proveedor = String(body?.proveedor ?? '').trim()
  if (!proveedor) return ok({ error: 'El nombre del proveedor es obligatorio' }, 400)
  const monto = Number(body?.monto_total)
  if (!Number.isFinite(monto) || monto <= 0) {
    return ok({ error: 'Ingresa el monto total del comprobante (mayor a cero).' }, 400)
  }

  const parsed = parseCdc(cdc)
  const tipoIva = parseMesIva(body?.tipo_iva)
  const condicion = body?.condicion === 'Crédito' ? 'Crédito' : 'Contado'
  const timbradoRaw = String(body?.timbrado ?? '').replace(/\D/g, '').slice(0, 8)
  const timbrado = timbradoRaw || '15000000'

  let gravado_10 = 0
  let gravado_5 = 0
  let exentas = 0
  let iva10 = 0
  let iva5 = 0
  if (tipoIva === '10') {
    gravado_10 = monto
    iva10 = Math.round(monto / 11)
  } else if (tipoIva === '5') {
    gravado_5 = monto
    iva5 = Math.round(monto / 21)
  } else {
    exentas = monto
  }

  const payload = {
    contribuyente_id,
    cdc,
    fecha: parsed?.fecha && /^\d{4}-\d{2}-\d{2}$/.test(parsed.fecha) ? parsed.fecha : todayISO(),
    factura: parsed?.factura || '001-001-0000000',
    timbrado,
    proveedor,
    ruc: parsed?.ruc || '80000001-2',
    condicion,
    moneda: 'GS',
    tipo_cambio: 1,
    gravado_10,
    gravado_5,
    exentas,
    iva10,
    iva5,
    total: monto,
    observacion: 'Sincronizado vía CDC - Portal e-Kuatía',
    created_by: user.id,
  }

  const { data: compra, error } = await supabase.from('compras').insert(payload).select('*').single()
  if (error) return dbError(error)

  const asiento = await crearAsientoAutomatico(supabase, 'compras', compra, user.id)
  const aviso = asiento.creado ? null : `Factura registrada, pero no se generó el asiento: ${asiento.motivo}`

  return ok({ compra, asiento, aviso }, 201)
}
