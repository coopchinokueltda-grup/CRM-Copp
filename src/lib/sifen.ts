import type { Config, Pago } from '@/types'

export function descripcionPago(tipo: string): string {
  switch (tipo) {
    case 'aporte':
      return 'Aporte Social'
    case 'cuota_social':
      return 'Cuota Social'
    case 'capital_integrado':
      return 'Capital Integrado'
    case 'solidaridad':
      return 'Fondo Solidaridad'
    default:
      return 'Otro Pago'
  }
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export interface SifenXMLParams {
  config: Pick<
    Config,
    'nombre_cooperativa' | 'ruc' | 'timbrado' | 'establecimiento' | 'punto_expedicion' | 'direccion'
  >
  socio: { nombre_completo?: string | null; ci?: string | null; direccion?: string | null }
  pagos: Pick<Pago, 'tipo_pago' | 'monto'>[]
  nroComprobante: string
  fechaEmision: string
}

/** Genera el XML SIFEN (versión básica, estructura rDE v150) — portado de CoopGest. */
export function generateSifenXML(params: SifenXMLParams): string {
  const { config, socio, pagos, nroComprobante, fechaEmision } = params
  const totalExentas = pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0)

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<rDE xmlns="http://ekuatia.set.gov.py/sifen/xsd">
  <dVerFor>150</dVerFor>
  <DE>
    <dDVId>1</dDVId>
    <dFecFirma>${new Date().toISOString()}</dFecFirma>
    <gTimb>
      <iTiDE>1</iTiDE>
      <dDesTiDE>Factura electronica</dDesTiDE>
      <dNumTim>${esc(config.timbrado || '12345678')}</dNumTim>
      <dEst>${esc(config.establecimiento || '001')}</dEst>
      <dPunExp>${esc(config.punto_expedicion || '001')}</dPunExp>
      <dNumDoc>${esc(nroComprobante)}</dNumDoc>
    </gTimb>
    <gDatGralOpe>
      <dFeEmiDE>${esc(fechaEmision)}</dFeEmiDE>
      <gOpeCom>
        <iTipTra>1</iTipTra>
        <dDesTipTra>Venta de mercaderia</dDesTipTra>
        <iTImp>1</iTImp>
        <dDesTImp>IVA</dDesTImp>
        <cMoneOpe>PYG</cMoneOpe>
        <dDesMoneOpe>Guarani</dDesMoneOpe>
      </gOpeCom>
      <gEmis>
        <dRucEm>${esc(config.ruc || '00000001')}</dRucEm>
        <dNomEmi>${esc(config.nombre_cooperativa || 'COOPERATIVA')}</dNomEmi>
        <dDirEmi>${esc(config.direccion || 'N/A')}</dDirEmi>
      </gEmis>
      <gDatRec>
        <dRucRec>${esc(socio?.ci || '00000002')}</dRucRec>
        <dNomRec>${esc(socio?.nombre_completo || 'RECEPTOR')}</dNomRec>
        <dDirRec>${esc(socio?.direccion || config.direccion || 'N/A')}</dDirRec>
      </gDatRec>
    </gDatGralOpe>
    <gDtipDE>
      <gCamFE>
        <iIndPres>1</iIndPres>
        <dDesIndPres>Operacion presencial</dDesIndPres>
      </gCamFE>`

  pagos.forEach((pago) => {
    const descripcion = descripcionPago(pago.tipo_pago)
    xml += `
      <gCamItem>
        <dDesProSer>${esc(descripcion)}</dDesProSer>
        <dCantProSer>1</dCantProSer>
        <dPUniProSer>${Number(pago.monto || 0)}</dPUniProSer>
        <dTotBruOpeItem>${Number(pago.monto || 0)}</dTotBruOpeItem>
      </gCamItem>`
  })

  xml += `
    </gDtipDE>
    <gTotSub>
      <dSubExe>${totalExentas}</dSubExe>
      <dTotGralOpe>${totalExentas}</dTotGralOpe>
    </gTotSub>
  </DE>
</rDE>`

  return xml
}
