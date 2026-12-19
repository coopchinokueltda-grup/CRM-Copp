import { getAuth, unauth, dbError } from '@/lib/api-helpers'

export const runtime = 'nodejs'

function csvCell(value: any): string {
  const s = value === null || value === undefined ? '' : String(value)
  return `"${s.replace(/"/g, '""')}"`
}

export async function GET() {
  const { supabase, user } = await getAuth()
  if (!user) return unauth()

  const { data, error } = await supabase
    .from('socios')
    .select('nro_socio, nombre_completo, ci, telefono, email, comunidad, fecha_ingreso, estado_socio')
    .order('nro_socio', { ascending: true })
  if (error) return dbError(error)

  const header = ['nro_socio', 'nombre_completo', 'ci', 'telefono', 'email', 'comunidad', 'fecha_ingreso', 'estado_socio']
  const lines = [header.join(',')]
  for (const s of data ?? []) {
    lines.push(header.map((key) => csvCell((s as any)[key])).join(','))
  }
  const csv = '\uFEFF' + lines.join('\r\n')

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="socios_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  })
}
