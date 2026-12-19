'use client'

import { FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { generateReportPDF } from '@/lib/utils/pdf'
import { formatDate, formatGs } from '@/lib/utils'

export function AsientoPdfButton({
  numero,
  fecha,
  contribuyente,
  descripcion,
  lineas,
}: {
  numero: number
  fecha: string
  contribuyente: string
  descripcion: string
  lineas: { codigo: string; nombre: string; debe: number; haber: number }[]
}) {
  function exportar() {
    const rows = lineas.map((l) => [l.codigo, l.nombre, formatGs(l.debe), formatGs(l.haber)])
    const totalDebe = lineas.reduce((s, l) => s + Number(l.debe), 0)
    const totalHaber = lineas.reduce((s, l) => s + Number(l.haber), 0)
    rows.push(['', 'TOTALES', formatGs(totalDebe), formatGs(totalHaber)])
    generateReportPDF({
      title: `Asiento contable N° ${String(numero).padStart(4, '0')}`,
      subtitle: `${contribuyente} · ${formatDate(fecha)} — ${descripcion}`,
      head: ['Código', 'Cuenta', 'Debe', 'Haber'],
      rows,
      fileName: `asiento_${String(numero).padStart(4, '0')}.pdf`,
    })
  }

  return (
    <Button variant="outline" size="md" onClick={exportar}>
      <FileText className="h-4 w-4" strokeWidth={1.5} /> Exportar PDF
    </Button>
  )
}
