import { getAuth, ok, unauth } from '@/lib/api-helpers'
import { buildHechaukaTxt, buildMarangatuTxt, fetchFiscalItems } from '@/lib/fiscal'

export const runtime = 'nodejs'

const TIPOS = ['ventas', 'compras']
const FORMATOS = ['marangatu', 'hechauka']

/**
 * GET /api/fiscal/libros
 * Query: tipo=ventas|compras, formato=marangatu|hechauka, contribuyente_id, ejercicio_id?, mes?,
 *        sin_movimiento=1 (fuerza la descarga del archivo vacío/cabecera).
 * Si no hay registros y no se pasó sin_movimiento, responde JSON { sin_movimiento: true } para que
 * la UI pida confirmación antes de generar un archivo "SIN MOVIMIENTO".
 */
export async function GET(req: Request) {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const url = new URL(req.url)
  const tipo = url.searchParams.get('tipo') ?? ''
  const formato = url.searchParams.get('formato') ?? ''
  const contribuyente_id = url.searchParams.get('contribuyente_id') ?? ''
  const ejercicio_id = url.searchParams.get('ejercicio_id')
  const mesParam = url.searchParams.get('mes')
  const sinMovimiento = url.searchParams.get('sin_movimiento') === '1'

  if (!TIPOS.includes(tipo)) {
    return ok({ error: 'tipo debe ser "ventas" o "compras"' }, 400)
  }
  if (!FORMATOS.includes(formato)) {
    return ok({ error: 'formato debe ser "marangatu" o "hechauka"' }, 400)
  }
  if (!contribuyente_id) {
    return ok({ error: 'contribuyente_id es obligatorio' }, 400)
  }
  let mes: number | null = null
  if (mesParam) {
    const parsed = Number(mesParam)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
      return ok({ error: 'mes debe ser un número entre 1 y 12' }, 400)
    }
    mes = parsed
  }

  let items
  try {
    items = await fetchFiscalItems(supabase, {
      contribuyente_id,
      ejercicio_id: ejercicio_id || null,
      tipo: tipo as 'ventas' | 'compras',
      mes,
    })
  } catch (e: any) {
    return ok({ error: e?.message ?? 'No se pudieron obtener los registros fiscales' }, 400)
  }

  if (items.length === 0 && !sinMovimiento) {
    return ok({
      sin_movimiento: true,
      total: 0,
      tipo,
      formato,
      mes,
      mensaje: `No se encontraron registros de ${tipo.toUpperCase()}${
        mes ? ` para el mes ${String(mes).padStart(2, '0')}` : ''
      }.`,
    })
  }

  const content = formato === 'hechauka' ? buildHechaukaTxt(items) : buildMarangatuTxt(items)
  const mesStr = mes ? `_MES_${String(mes).padStart(2, '0')}` : '_ANUAL'
  const prefijo = formato === 'hechauka' ? 'HECHAUKA' : 'RG90'
  const sufijo = items.length === 0 ? '_SIN_MOVIMIENTO' : ''
  const filename = `${prefijo}_${tipo.toUpperCase()}${mesStr}${sufijo}_${Date.now()}.txt`

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Registros': String(items.length),
      'Cache-Control': 'no-store',
    },
  })
}
