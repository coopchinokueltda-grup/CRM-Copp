'use client'

import { FileDown, FileSpreadsheet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { generateReportPDF } from '@/lib/utils/pdf'
import * as XLSX from 'xlsx'

export function ExportButtons({
  fileName,
  title,
  subtitle,
  head,
  rows,
}: {
  fileName: string
  title: string
  subtitle?: string
  head: string[]
  rows: (string | number | null | undefined)[][]
}) {
  function exportPDF() {
    generateReportPDF({
      title,
      subtitle,
      head,
      rows: rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c))),
      fileName: `${fileName}.pdf`,
    })
  }

  function exportExcel() {
    const data = rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c)))
    const ws = XLSX.utils.aoa_to_sheet([head, ...data])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Reporte')
    XLSX.writeFile(wb, `${fileName}.xlsx`)
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={exportPDF}>
        <FileDown className="h-4 w-4" strokeWidth={1.5} /> PDF
      </Button>
      <Button variant="outline" size="sm" onClick={exportExcel}>
        <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} /> Excel
      </Button>
    </div>
  )
}
