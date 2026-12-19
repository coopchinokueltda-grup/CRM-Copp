import { getAuth, ok, unauth } from '@/lib/api-helpers'

export const runtime = 'nodejs'

function pick(item: Record<string, any>, keys: string[]): any {
  for (const key of keys) {
    if (item[key] !== undefined && item[key] !== null && item[key] !== '') return item[key]
  }
  return undefined
}

function normalizeFecha(v: any): string {
  const raw = String(v ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const m = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return ''
}

/**
 * POST /api/fiscal/tesaka
 * Body: { contribuyente_id, retenciones: [...] } (o un arreglo directo de retenciones con contribuyente_id).
 * Importa retenciones emitidas desde Tesakã. Acepta alias comunes de columnas.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  let body: any = {}
  try {
    body = await req.json()
  } catch {
    body = {}
  }

  const isArray = Array.isArray(body)
  const items: Record<string, any>[] = isArray ? body : Array.isArray(body?.retenciones) ? body.retenciones : []
  const contribuyenteGlobal = isArray ? undefined : body?.contribuyente_id

  if (!contribuyenteGlobal && !items.some((it) => it?.contribuyente_id)) {
    return ok({ error: 'contribuyente_id es obligatorio' }, 400)
  }
  if (items.length === 0) {
    return ok({ error: 'El archivo JSON debe contener una lista de retenciones.' }, 400)
  }
  if (items.length > 1000) {
    return ok({ error: 'Máximo 1000 retenciones por solicitud' }, 400)
  }

  const resultados: any[] = []
  let importados = 0
  let fallidos = 0

  for (let i = 0; i < items.length; i++) {
    const raw = items[i] ?? {}
    const contribuyente_id = String(raw.contribuyente_id ?? contribuyenteGlobal ?? '').trim()
    const numero = String(
      pick(raw, ['numero', 'nro', 'nro_retencion', 'numero_retencion', 'nro_comprobante']) ?? ''
    ).trim()
    const fecha = normalizeFecha(pick(raw, ['fecha', 'fecha_emision', 'fecha_retencion']))
    const tipo = String(pick(raw, ['tipo', 'tipo_retencion', 'concepto']) ?? '').trim()
    const proveedor_cliente = String(
      pick(raw, ['proveedor_cliente', 'proveedor', 'cliente', 'nombre', 'razon_social', 'nombre_completo']) ?? ''
    ).trim()
    const ruc = String(pick(raw, ['ruc', 'ruc_proveedor', 'ruc_cliente', 'documento']) ?? '').trim()
    const porcentajeRaw = pick(raw, ['porcentaje', 'tasa', 'alicuota'])
    const baseRaw = pick(raw, ['base_imponible', 'base', 'base_gravada', 'gravada'])
    const montoRaw = pick(raw, ['monto_retenido', 'monto', 'importe', 'importe_retenido', 'total'])

    const fail = (error: string) => {
      fallidos += 1
      resultados.push({ indice: i, ok: false, numero, error })
    }

    if (!contribuyente_id) {
      fail('Falta contribuyente_id')
      continue
    }
    if (!numero) {
      fail('Falta el número de retención')
      continue
    }
    if (!fecha) {
      fail('Fecha inválida o faltante')
      continue
    }
    if (!tipo) {
      fail('Falta el tipo de retención')
      continue
    }
    if (!proveedor_cliente) {
      fail('Falta el proveedor/cliente')
      continue
    }
    if (!ruc) {
      fail('Falta el RUC')
      continue
    }

    const porcentaje = porcentajeRaw !== undefined ? Number(porcentajeRaw) : null
    const base_imponible = baseRaw !== undefined ? Number(baseRaw) : null
    const monto_retenido = montoRaw !== undefined ? Number(montoRaw) : null
    let invalido: string | null = null
    for (const [k, v] of Object.entries({ porcentaje, base_imponible, monto_retenido })) {
      if (v !== null && !Number.isFinite(v)) {
        invalido = `${k} inválido`
        break
      }
    }
    if (invalido) {
      fail(invalido)
      continue
    }

    const { error } = await supabase.from('retenciones').insert({
      contribuyente_id,
      numero,
      fecha,
      tipo,
      proveedor_cliente,
      ruc,
      porcentaje,
      base_imponible,
      monto_retenido,
    })
    if (error) {
      fail(error.message)
      continue
    }

    importados += 1
    resultados.push({ indice: i, ok: true, numero, fecha, proveedor_cliente })
  }

  return ok(
    { total: items.length, importados, fallidos, resultados },
    importados > 0 ? 201 : 400
  )
}
