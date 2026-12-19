import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <div className="card-base flex w-full max-w-md flex-col items-center gap-4 px-6 py-8">
        <p className="num text-3xl font-semibold tracking-tight text-accent">404</p>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">Página no encontrada</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            La dirección que abriste no existe o fue movida.
          </p>
        </div>
        <Link href="/dashboard">
          <Button>Volver al panel</Button>
        </Link>
      </div>
    </div>
  )
}
