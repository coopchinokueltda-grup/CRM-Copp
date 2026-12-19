'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export function InformeComplementarioButton() {
  const [loading, setLoading] = useState(false)

  async function descargar() {
    setLoading(true)
    try {
      const res = await fetch('/api/reportes/complementario')
      if (!res.ok) {
        let msg = 'No se pudo generar el informe'
        try {
          const json = await res.json()
          if (json?.error) msg = json.error
        } catch {
          // respuesta no JSON
        }
        toast.error(msg)
        return
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') ?? ''
      const match = disposition.match(/filename="?([^";]+)"?/i)
      const filename = match?.[1] ?? 'Informe_Complementario.xlsm'
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Informe complementario descargado')
    } catch (e: any) {
      toast.error(`Error de conexión: ${e?.message ?? 'intenta nuevamente'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button onClick={descargar} disabled={loading}>
      <Download className="h-4 w-4" strokeWidth={1.5} />
      {loading ? 'Generando informe…' : 'Descargar informe (.xlsm)'}
    </Button>
  )
}
