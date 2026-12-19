'use client'

import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function ConstanciaActions({ socioId }: { socioId: string }) {
  return (
    <div className="mx-auto flex w-full max-w-[210mm] items-center justify-between gap-2 px-4 pt-6 print:hidden">
      <Link
        href={`/socios/${socioId}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line-strong bg-paper-raised px-3 text-[13px] font-medium text-ink transition-colors hover:bg-paper-sunken"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver al expediente
      </Link>
      <Button onClick={() => window.print()}>
        <Printer className="h-4 w-4" strokeWidth={1.5} /> Imprimir liquidación
      </Button>
    </div>
  )
}
