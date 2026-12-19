import fs from 'fs'
import path from 'path'
import AdmZip from 'adm-zip'

type AnySupabase = any

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Setiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const TEMPLATE_RELATIVE = path.join('src', 'assets', 'Informes-complementariosCooperativas.xlsm')

function templatePath(): string {
  const candidates = [
    path.join(process.cwd(), TEMPLATE_RELATIVE),
    path.join(process.cwd(), 'Informes-complementariosCooperativas.xlsm'),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return candidates[0]
}

export interface InformeComplementarioDatos {
  nombre_cooperativa: string
  periodo: string
  socios_total: number
  socios_activos: number
  socios_renunciados: number
  socios_expulsados: number
}

export async function obtenerDatosInforme(supabase: AnySupabase): Promise<InformeComplementarioDatos> {
  const { data: config } = await supabase.from('config').select('*').eq('id', 1).maybeSingle()

  const [activosRes, renunciadosRes, expulsadosRes, totalRes] = await Promise.all([
    supabase.from('socios').select('id', { count: 'exact', head: true }).eq('activo', true).eq('estado_socio', 'activo'),
    supabase.from('socios').select('id', { count: 'exact', head: true }).eq('estado_socio', 'renunciado'),
    supabase.from('socios').select('id', { count: 'exact', head: true }).eq('estado_socio', 'expulsado'),
    supabase.from('socios').select('id', { count: 'exact', head: true }),
  ])

  const now = new Date()
  return {
    nombre_cooperativa: config?.nombre_cooperativa || 'COOPERATIVA',
    periodo: `${MONTHS[now.getMonth()]} / ${now.getFullYear()}`,
    socios_total: totalRes.count ?? 0,
    socios_activos: activosRes.count ?? 0,
    socios_renunciados: renunciadosRes.count ?? 0,
    socios_expulsados: expulsadosRes.count ?? 0,
  }
}

export async function generarInformeComplementario(supabase: AnySupabase): Promise<Buffer> {
  const tpl = templatePath()
  if (!fs.existsSync(tpl)) {
    throw new Error('Plantilla XLSM no encontrada.')
  }

  const datos = await obtenerDatosInforme(supabase)
  const zip = new AdmZip(tpl)

  // 1. Agregar shared string para INICIO con "Cooperativa - Mes / Año"
  const textoInicio = `${datos.nombre_cooperativa} - ${datos.periodo}`
  let ssXml = zip.readAsText('xl/sharedStrings.xml')
  const currentCount = (ssXml.match(/<si>/g) || []).length
  const newSsIndex = currentCount

  const escaped = textoInicio
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  ssXml = ssXml.replace('</sst>', `  <si><t>${escaped}</t></si>\n</sst>`)
  ssXml = ssXml.replace(/count="\d+"/, `count="${currentCount + 1}"`)
  ssXml = ssXml.replace(/uniqueCount="\d+"/, `uniqueCount="${currentCount + 1}"`)
  zip.updateFile('xl/sharedStrings.xml', Buffer.from(ssXml, 'utf-8'))

  // 2. Modificar INICIO (sheet1) celda B2
  let sheet1Xml = zip.readAsText('xl/worksheets/sheet1.xml')
  sheet1Xml = replaceSelfClosingCell(sheet1Xml, 'B2', 't="s"', `<v>${newSsIndex}</v>`)
  zip.updateFile('xl/worksheets/sheet1.xml', Buffer.from(sheet1Xml, 'utf-8'))

  // 3. Modificar SOCIOS (sheet29)
  let sheet29Xml = zip.readAsText('xl/worksheets/sheet29.xml')
  const sociosChanges = [
    { ref: 'C5', val: String(datos.socios_total) },
    { ref: 'C6', val: String(datos.socios_activos) },
    { ref: 'C7', val: '0' },
    { ref: 'C8', val: String(datos.socios_expulsados) },
    { ref: 'C9', val: '0' },
    { ref: 'C10', val: String(datos.socios_renunciados) },
    { ref: 'D5', val: String(datos.socios_activos) },
    { ref: 'D6', val: '0' },
    { ref: 'D7', val: '0' },
    { ref: 'D8', val: String(datos.socios_expulsados) },
    { ref: 'D9', val: '0' },
    { ref: 'D10', val: String(datos.socios_renunciados) },
  ]
  for (const { ref, val } of sociosChanges) {
    sheet29Xml = replaceNumericCell(sheet29Xml, ref, val)
  }
  zip.updateFile('xl/worksheets/sheet29.xml', Buffer.from(sheet29Xml, 'utf-8'))

  return Buffer.from(zip.toBuffer())
}

function replaceSelfClosingCell(xml: string, cellRef: string, extraAttr: string, innerContent: string): string {
  const selfCloseRegex = new RegExp(`<c\\s+r="${cellRef}"([^>]*)\\/>`, 'g')
  if (selfCloseRegex.test(xml)) {
    return xml.replace(
      selfCloseRegex,
      (_match: string, attrs: string) => `<c r="${cellRef}"${attrs} ${extraAttr}>${innerContent}</c>`
    )
  }
  return xml
}

function replaceNumericCell(xml: string, cellRef: string, newValue: string): string {
  const regex = new RegExp(`(<c\\s+r="${cellRef}"[^>]*>)(.*?)(</c>)`, 's')
  const match = xml.match(regex)
  if (!match) return xml

  const inner = match[2]
  if (/<f>/.test(inner)) return xml // no sobrescribir fórmulas

  const before = xml.slice(0, match.index)
  const after = xml.slice((match.index ?? 0) + match[0].length)
  return before + match[1] + `<v>${newValue}</v>` + match[3] + after
}
