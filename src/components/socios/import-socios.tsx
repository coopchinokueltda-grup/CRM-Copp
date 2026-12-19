'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { todayISO } from '@/lib/utils'

function pick(row: Record<string, any>, keys: string[]): any {
  const normalized: Record<string, any> = {}
  for (const [k, v] of Object.entries(row)) {
    normalized[String(k).trim().toLowerCase().replace(/\s+/g, '_')] = v
  }
  for (const key of keys) {
    if (normalized[key] !== undefined && normalized[key] !== '') return normalized[key]
  }
  return undefined
}

export function ImportSociosButton() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function handleFile(file: File) {
    setBusy(true)
    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const raw = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' })

      const rows = raw
        .map((r) => {
          const nombre = pick(r, ['nombre_completo', 'nombre', 'socio', 'nombre_y_apellido'])
          if (!nombre) return null
          const estado = String(pick(r, ['estado_socio', 'estado']) ?? 'activo').toLowerCase()
          return {
            nombre_completo: String(nombre).trim(),
            ci: pick(r, ['ci', 'cedula', 'documento']) ? String(pick(r, ['ci', 'cedula', 'documento'])).trim() : null,
            telefono: pick(r, ['telefono', 'celular']) ? String(pick(r, ['telefono', 'celular'])).trim() : null,
            email: pick(r, ['email', 'correo']) ? String(pick(r, ['email', 'correo'])).trim() : null,
            direccion: pick(r, ['direccion']) ? String(pick(r, ['direccion'])).trim() : null,
            comunidad: pick(r, ['comunidad']) ? String(pick(r, ['comunidad'])).trim() : null,
            fecha_ingreso: pick(r, ['fecha_ingreso', 'fecha_alta'])
              ? String(pick(r, ['fecha_ingreso', 'fecha_alta'])).slice(0, 10)
              : todayISO(),
            estado_socio: ['activo', 'suspendido', 'renunciado', 'expulsado'].includes(estado) ? estado : 'activo',
            activo: estado === 'activo',
          }
        })
        .filter(Boolean) as Record<string, any>[]

      if (rows.length === 0) {
        toast.error('No se encontraron filas con la columna "nombre_completo" o "nombre".')
        return
      }

      const supabase = createClient()
      let insertados = 0
      const errores: string[] = []
      for (let i = 0; i < rows.length; i += 100) {
        const chunk = rows.slice(i, i + 100)
        const { error } = await supabase.from('socios').insert(chunk)
        if (error) errores.push(error.message)
        else insertados += chunk.length
      }

      if (insertados > 0) {
        toast.success(`${insertados} socios importados`)
        registrarActividad('Importó socios', 'socios', `${insertados} registros`)
        router.refresh()
      }
      if (errores.length > 0) {
        toast.error(`Algunas filas no se importaron: ${errores[0]}`)
      }
    } catch (err: any) {
      toast.error(`No se pudo leer el archivo: ${err?.message ?? 'formato inválido'}`)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) handleFile(file)
        }}
      />
      <Button variant="outline" size="md" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Upload className="h-4 w-4" strokeWidth={1.5} />
        {busy ? 'Importando…' : 'Importar'}
      </Button>
    </>
  )
}
