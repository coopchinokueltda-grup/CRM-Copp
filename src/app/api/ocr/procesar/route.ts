import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'
export const maxDuration = 60

function parseJsonLoose(text: string): any {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1))
      } catch {
        return {}
      }
    }
    return {}
  }
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'No autorizado. Inicia sesión nuevamente.' }, { status: 401 })
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'Servicio de IA no configurado (falta GEMINI_API_KEY en el entorno).' },
        { status: 500 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const base64Data = typeof body.base64Data === 'string' ? body.base64Data : ''
    const mimeType = typeof body.mimeType === 'string' && body.mimeType ? body.mimeType : 'image/jpeg'
    const resourceId = body.resourceId === 'ventas' ? 'ventas' : 'compras'

    if (!base64Data) {
      return NextResponse.json({ error: 'Falta la información del documento (base64).' }, { status: 400 })
    }
    if (base64Data.length > 15 * 1024 * 1024) {
      return NextResponse.json({ error: 'El documento es demasiado grande (máximo ~10 MB).' }, { status: 413 })
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash'

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType,
            },
          },
          {
            text: `Actúa como un experto contable paraguayo. Extrae los datos de este comprobante y devuélvelos en formato JSON puro.
El documento es para el módulo de "${resourceId}".
Campos:
date (YYYY-MM-DD),
invoiceNumber (Nro de Factura),
taxId (RUC con formato 12345678-9),
providerName (Razón Social),
totalAmount (Monto Total del comprobante),
montoGravado10 (monto total gravado al 10% INCLUYENDO IVA — si no aparece, calcula como totalAmount - exentas - montoGravado5),
montoGravado5 (monto total gravado al 5% INCLUYENDO IVA),
exempt (monto exento),
timbrado (Nro de Timbrado de 8 dígitos),
providerType ("compras" o "ventas").
Si un campo no aparece en el documento devuelve null. Responde únicamente con el objeto JSON.`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
      },
    })

    const rawData = parseJsonLoose(response.text || '{}')

    const montoGravado10 = Number(rawData.montoGravado10) || 0
    const montoGravado5 = Number(rawData.montoGravado5) || 0
    const exempt = Number(rawData.exempt) || 0
    const totalAmount =
      Number(rawData.totalAmount) || montoGravado10 + montoGravado5 + exempt

    const data: Record<string, any> = {
      fecha: typeof rawData.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawData.date) ? rawData.date.slice(0, 10) : null,
      factura: rawData.invoiceNumber ? String(rawData.invoiceNumber).trim() : '',
      ruc: rawData.taxId ? String(rawData.taxId).trim() : '',
      timbrado: rawData.timbrado ? String(rawData.timbrado).trim() : '',
      total: totalAmount,
      gravado_10: montoGravado10,
      gravado_5: montoGravado5,
      exentas: exempt,
      iva10: Math.round(montoGravado10 / 11),
      iva5: Math.round(montoGravado5 / 21),
    }
    if (resourceId === 'compras') data.proveedor = rawData.providerName ? String(rawData.providerName).trim() : ''
    else data.cliente = rawData.providerName ? String(rawData.providerName).trim() : ''

    const { data: saved, error: dbError } = await supabase
      .from('ocr_documentos')
      .insert({
        tipo_documento: 'factura',
        recurso_destino: resourceId,
        datos: {
          extraido: data,
          bruto: rawData,
          provider_type: rawData.providerType ?? null,
          mime_type: mimeType,
        },
        creado_por: user.id,
      })
      .select('id')
      .single()

    if (dbError) {
      // El resultado igual se devuelve para que el usuario pueda guardarlo manualmente.
      console.error('OCR guardar historial:', dbError.message)
    }

    return NextResponse.json({ data, ocrId: saved?.id ?? null })
  } catch (error: any) {
    console.error('Gemini OCR Error:', error)
    let errorMessage: string = error?.message || 'Error interno del servidor al procesar el documento.'
    if (
      errorMessage.includes('429') ||
      errorMessage.includes('Quota exceeded') ||
      errorMessage.includes('RESOURCE_EXHAUSTED')
    ) {
      errorMessage =
        'Se excedió el límite de la API de Google Gemini (error 429). Espera unos minutos o revisa tu plan en Google AI Studio.'
    } else if (
      errorMessage.includes('API key') ||
      errorMessage.includes('API_KEY_INVALID') ||
      errorMessage.includes('PERMISSION_DENIED')
    ) {
      errorMessage = 'La clave GEMINI_API_KEY no es válida o no tiene permisos para este modelo.'
    }
    return NextResponse.json({ error: `Error de IA: ${errorMessage}` }, { status: 500 })
  }
}
