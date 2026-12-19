import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const COOP_NAME = 'Cooperativa'

export function generateReportPDF(opts: {
  title: string
  subtitle?: string
  head: string[]
  rows: (string | number)[][]
  fileName: string
}) {
  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(opts.title, 14, 18)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(110)
  doc.text(COOP_NAME, 14, 24)
  if (opts.subtitle) doc.text(opts.subtitle, 14, 29)
  doc.text(`Generado: ${new Date().toLocaleString('es-PY')}`, pageWidth - 14, 24, { align: 'right' })

  autoTable(doc, {
    startY: 34,
    head: [opts.head],
    body: opts.rows.map((row) =>
      row.map((cell) => String(cell ?? ''))
    ),
    theme: 'grid',
    headStyles: { fillColor: [31, 92, 61], textColor: 255, fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2.5, textColor: 30 },
    alternateRowStyles: { fillColor: [249, 248, 245] },
  })

  doc.save(opts.fileName)
}

export function generateContratoPDF(data: {
  numero: string
  socioNombre: string
  socioCI: string
  proyecto: string
  hectareas: number
  plantas: number
  campania: string
  fecha: string
}) {
  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFontSize(15)
  doc.setFont('helvetica', 'bold')
  doc.text('CONTRATO DE PRODUCCIÓN Y COMERCIALIZACIÓN', pageWidth / 2, 20, { align: 'center' })
  doc.setFontSize(13)
  doc.text('COOPERATIVA MULTIACTIVA', pageWidth / 2, 28, { align: 'center' })

  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  const info = [
    ['N° Contrato:', data.numero],
    ['Fecha:', data.fecha],
    ['Campaña:', data.campania],
    ['Socio:', data.socioNombre],
    ['C.I.:', data.socioCI],
    ['Proyecto:', data.proyecto],
    ['Hectáreas:', `${data.hectareas} Ha`],
    ['Plantas:', `${data.plantas} unidades`],
  ]
  let y = 40
  info.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold')
    doc.text(label, 20, y)
    doc.setFont('helvetica', 'normal')
    doc.text(String(value), 60, y)
    y += 8
  })

  y += 10
  doc.setFont('helvetica', 'bold')
  doc.text('CLÁUSULAS', 20, y)
  y += 8
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  const clauses = [
    'PRIMERA - OBJETO: El presente contrato regula las responsabilidades de la Cooperativa y del Socio en la producción y comercialización.',
    'SEGUNDA - OBLIGACIONES DE LA COOPERATIVA: Brindar asistencia técnica, realizar visitas técnicas, facilitar insumos, otorgar financiamiento, gestionar mercados y realizar el pago según precio pactado.',
    'TERCERA - OBLIGACIONES DEL SOCIO: Destinar superficie para el cultivo, seguir recomendaciones técnicas, utilizar correctamente los insumos, permitir acceso de técnicos, cumplir cronogramas y entregar el 100% de la producción.',
    'CUARTA - COMERCIALIZACIÓN: La producción será comercializada a través de LA COOPERATIVA.',
    'QUINTA - INCUMPLIMIENTO: Faculta a LA COOPERATIVA a suspender asistencia, exigir devolución de insumos y aplicar medidas del Estatuto.',
    'SEXTA - VIGENCIA: Desde la firma hasta la finalización de la campaña agrícola.',
  ]
  clauses.forEach((clause) => {
    const lines = doc.splitTextToSize(clause, 170)
    doc.text(lines, 20, y)
    y += lines.length * 5 + 3
  })

  y = Math.max(y + 20, 240)
  doc.setFontSize(10)
  doc.line(30, y, 80, y)
  doc.line(130, y, 180, y)
  y += 5
  doc.text('POR LA COOPERATIVA', 35, y, { align: 'center' })
  doc.text('EL SOCIO', 155, y, { align: 'center' })

  doc.save(`contrato_${data.numero}.pdf`)
}

export function generatePagarePDF(data: {
  numero: string
  socioNombre: string
  socioCI: string
  monto: number
  fecha: string
  vencimiento: string
}) {
  const doc = new jsPDF()
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.text('PAGARÉ A LA ORDEN', 105, 20, { align: 'center' })
  doc.setFontSize(12)
  doc.text(`Gs. ${data.monto.toLocaleString('es-PY')}`, 105, 30, { align: 'center' })

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  const text = [
    `Por este pagaré, yo, ${data.socioNombre}, portador de la Cédula de Identidad N° ${data.socioCI},`,
    `socio de la Cooperativa, prometo pagar en forma incondicional a la orden de la Cooperativa`,
    `la suma de Gs. ${data.monto.toLocaleString('es-PY')}, correspondiente al valor de insumos recibidos.`,
    ``,
    `El vencimiento de esta obligación será el día ${data.vencimiento}.`,
    `En caso de incumplimiento, me obligo a pagar los intereses moratorios.`,
    `Autorizo a descontar de cualquier liquidación de cosecha los montos adeudados.`,
  ]
  let y = 50
  text.forEach((line) => {
    doc.text(line, 20, y)
    y += 8
  })

  y += 20
  doc.line(30, y, 90, y)
  doc.line(120, y, 180, y)
  y += 5
  doc.text('FIRMA DEL DEUDOR', 60, y, { align: 'center' })

  doc.save(`pagare_${data.numero}.pdf`)
}

export function generateReciboPDF(data: {
  nroComprobante: string
  fecha: string
  socio: string
  socioNro: number
  items: { descripcion: string; monto: number }[]
  total: number
}) {
  const doc = new jsPDF()
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('RECIBO DE PAGO', 14, 20)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(`Comprobante N° ${data.nroComprobante}`, pageWidth - 14, 20, { align: 'right' })
  doc.text(`Fecha: ${data.fecha}`, pageWidth - 14, 26, { align: 'right' })
  doc.text(`Socio: ${data.socio} (N° ${data.socioNro})`, 14, 30)

  autoTable(doc, {
    startY: 40,
    head: [['Concepto', 'Monto']],
    body: data.items.map((i) => [i.descripcion, `Gs. ${i.monto.toLocaleString('es-PY')}`]),
    theme: 'grid',
    headStyles: { fillColor: [31, 92, 61], textColor: 255, fontSize: 9 },
    styles: { fontSize: 9 },
  })

  const finalY = (doc as any).lastAutoTable?.finalY ?? 60
  doc.setFont('helvetica', 'bold')
  doc.text(`TOTAL: Gs. ${data.total.toLocaleString('es-PY')}`, pageWidth - 14, finalY + 10, { align: 'right' })

  doc.save(`recibo_${data.nroComprobante}.pdf`)
}
