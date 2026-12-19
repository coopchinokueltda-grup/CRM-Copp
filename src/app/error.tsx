'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="card-base flex w-full max-w-md flex-col items-center gap-4 px-6 py-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            No se pudo cargar esta sección
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Ocurrió un error inesperado al consultar los datos. Puedes reintentar o volver al panel.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} /> Reintentar
          </Button>
          <Link href="/dashboard">
            <Button variant="outline">Ir al panel</Button>
          </Link>
        </div>
        {error.digest && (
          <p className="num text-xs text-ink-muted">Ref.: {error.digest}</p>
        )}
      </div>
    </div>
  )
}
