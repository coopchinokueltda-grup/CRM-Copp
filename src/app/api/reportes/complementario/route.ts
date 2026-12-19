import { getAuth, ok, unauth } from '@/lib/api-helpers'
import { generarInformeComplementario } from '@/lib/informe-complementario'

export const runtime = 'nodejs'

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  try {
    const buffer = await generarInformeComplementario(supabase)
    const now = new Date()
    const filename = `Informes_Complementarios_${now.getFullYear()}_${String(now.getMonth() + 1).padStart(2, '0')}.xlsm`
    const bytes = new Uint8Array(buffer)

    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.ms-excel.sheet.macroEnabled.12',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'no-store',
      },
    })
  } catch (e: any) {
    console.error('Error generando informe complementario:', e)
    return ok({ error: e?.message ?? 'Error al generar el informe' }, 500)
  }
}
