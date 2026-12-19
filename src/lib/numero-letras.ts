const UNIDADES = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE']
const ESPECIALES = [
  'DIEZ',
  'ONCE',
  'DOCE',
  'TRECE',
  'CATORCE',
  'QUINCE',
  'DIECISÉIS',
  'DIECISIETE',
  'DIECIOCHO',
  'DIECINUEVE',
  'VEINTE',
  'VEINTIUNO',
  'VEINTIDÓS',
  'VEINTITRÉS',
  'VEINTICUATRO',
  'VEINTICINCO',
  'VEINTISÉIS',
  'VEINTISIETE',
  'VEINTIOCHO',
  'VEINTINUEVE',
]
const DECENAS = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA']
const CIENTOS = [
  '',
  'CIENTO',
  'DOSCIENTOS',
  'TRESCIENTOS',
  'CUATROCIENTOS',
  'QUINIENTOS',
  'SEISCIENTOS',
  'SETECIENTOS',
  'OCHOCIENTOS',
  'NOVECIENTOS',
]

function tresDigitos(n: number): string {
  const c = Math.floor(n / 100)
  const r = n % 100
  const partes: string[] = []
  if (c === 1 && r === 0) return 'CIEN'
  if (c > 0) partes.push(CIENTOS[c])
  if (r >= 10 && r <= 29) {
    partes.push(ESPECIALES[r - 10])
  } else if (r >= 30) {
    const d = Math.floor(r / 10)
    const u = r % 10
    partes.push(u > 0 ? `${DECENAS[d]} Y ${UNIDADES[u]}` : DECENAS[d])
  } else if (r > 0) {
    partes.push(UNIDADES[r])
  }
  return partes.join(' ')
}

function seccion(n: number, singular: string, plural: string): string {
  if (n === 0) return ''
  if (n === 1) return singular
  return `${tresDigitos(n)} ${plural}`
}

/** Convierte un entero positivo a letras en español (escala larga). */
export function numeroALetras(n: number): string {
  if (n === 0) return 'CERO'
  const billones = Math.floor(n / 1_000_000_000_000)
  const millones = Math.floor((n % 1_000_000_000_000) / 1_000_000)
  const miles = Math.floor((n % 1_000_000) / 1000)
  const resto = n % 1000
  const partes: string[] = []
  if (billones > 0) partes.push(seccion(billones, 'UN BILLÓN', 'BILLONES'))
  if (millones > 0) partes.push(seccion(millones, 'UN MILLÓN', 'MILLONES'))
  if (miles > 0) partes.push(miles === 1 ? 'MIL' : `${tresDigitos(miles)} MIL`)
  if (resto > 0) partes.push(tresDigitos(resto))
  return partes.join(' ').replace(/\s+/g, ' ').trim()
}

/** Expresa un monto en guaraníes en letras, por ejemplo: "CIENTO CINCUENTA MIL GUARANÍES". */
export function montoEnLetrasGs(monto: number): string {
  const valor = Math.round(Number(monto) || 0)
  if (valor === 0) return 'CERO GUARANÍES'
  const absoluto = Math.abs(valor)
  let letras = numeroALetras(absoluto)
  // Apócope antes del sustantivo ("un guaraní", "veintiún guaraníes", "treinta y un guaraníes").
  if (/VEINTIUNO$/.test(letras)) letras = letras.replace(/VEINTIUNO$/, 'VEINTIÚN')
  else if (/UNO$/.test(letras)) letras = letras.replace(/UNO$/, 'UN')
  const terminaEnMillon = /(MILLÓN|MILLONES|BILLÓN|BILLONES)$/.test(letras)
  let moneda = terminaEnMillon ? 'DE GUARANÍES' : absoluto === 1 ? 'GUARANÍ' : 'GUARANÍES'
  if (valor < 0) moneda += ' (SALDO NEGATIVO)'
  return `${letras} ${moneda}`
}
