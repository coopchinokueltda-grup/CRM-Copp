import { generateSifenXML } from '@/lib/sifen'

type AnySupabase = any

/**
 * Genera y guarda el comprobante SIFEN (XML) para uno o más pagos de un socio.
 * Devuelve el comprobante creado o lanza un error si no se pudo emitir.
 */
export async function emitirComprobanteSifen(
  supabase: AnySupabase,
  socioId: string,
  pagos: { tipo_pago: string; monto: number }[],
  fechaEmision: string,
  pagoId?: string | null
) {
  const [configRes, socioRes, countRes] = await Promise.all([
    supabase.from('config').select('*').eq('id', 1).maybeSingle(),
    supabase.from('socios').select('nombre_completo, ci, direccion').eq('id', socioId).maybeSingle(),
    supabase.from('sifen_comprobantes').select('id', { count: 'exact', head: true }),
  ])

  const config = configRes.data
  const socio = socioRes.data
  const est = config?.establecimiento || '001'
  const pun = config?.punto_expedicion || '001'
  const secuencia = Number(config?.nro_factura_inicio ?? 1) + Number(countRes.count ?? 0)
  const nroComprobante = `${est}-${pun}-${String(secuencia).padStart(7, '0')}`

  const xml = generateSifenXML({
    config: {
      nombre_cooperativa: config?.nombre_cooperativa ?? 'Cooperativa',
      ruc: config?.ruc ?? null,
      timbrado: config?.timbrado ?? null,
      establecimiento: est,
      punto_expedicion: pun,
      direccion: config?.direccion ?? null,
    },
    socio: {
      nombre_completo: socio?.nombre_completo ?? null,
      ci: socio?.ci ?? null,
      direccion: socio?.direccion ?? null,
    },
    pagos: pagos as any,
    nroComprobante,
    fechaEmision,
  })

  const { data: comprobante, error } = await supabase
    .from('sifen_comprobantes')
    .insert({
      pago_id: pagoId ?? null,
      nro_comprobante: nroComprobante,
      fecha_emision: fechaEmision,
      xml_data: xml,
      estado: 'generado',
    })
    .select('*')
    .single()

  if (error) throw new Error(error.message)
  return comprobante
}
