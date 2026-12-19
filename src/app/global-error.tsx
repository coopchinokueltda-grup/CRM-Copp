'use client'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="es">
      <body className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-6 text-[#1c1914] font-sans">
        <div className="w-full max-w-md rounded-xl border border-black/10 bg-white px-6 py-8 text-center">
          <h1 className="text-lg font-semibold tracking-tight">Ocurrió un error general</h1>
          <p className="mt-2 text-sm text-[#5c574d]">
            Recarga la aplicación para continuar. Si el problema persiste, verifica la conexión con Supabase.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 inline-flex h-9 items-center justify-center rounded-lg bg-[#1f5c3d] px-4 text-sm font-medium text-white hover:bg-[#174a31]"
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  )
}
