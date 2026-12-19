'use client'

import { useState } from 'react'
import { FileDown, FileSpreadsheet } from 'lucide-react'
import { Button } from '@/components/ui/button'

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
  const [busy, setBusy] = useState<'pdf' | 'excel' | null>(null)

  async function exportPDF() {
    setBusy('pdf')
    try {
      const { generateReportPDF } = await import('@/lib/utils/pdf')
      generateReportPDF({
        title,
        subtitle,
        head,
        rows: rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c))),
        fileName: `${fileName}.pdf`,
      })
    } finally {
      setBusy(null)
    }
  }

  async function exportExcel() {
    setBusy('excel')
    try {
      const XLSX = await import('xlsx')
      const data = rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c)))
      const ws = XLSX.utils.aoa_to_sheet([head, ...data])
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Reporte')
      XLSX.writeFile(wb, `${fileName}.xlsx`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={exportPDF} disabled={busy !== null}>
        <FileDown className="h-4 w-4" strokeWidth={1.5} /> {busy === 'pdf' ? 'Generando…' : 'PDF'}
      </Button>
      <Button variant="outline" size="sm" onClick={exportExcel} disabled={busy !== null}>
        <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} /> {busy === 'excel' ? 'Generando…' : 'Excel'}
      </Button>
    </div>
  )
}
