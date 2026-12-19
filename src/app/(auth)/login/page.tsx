'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sprout } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { traducirErrorSupabase } from '@/lib/supabase/errors'
import { Button } from '@/components/ui/button'
import { Input, Field } from '@/components/ui/input'
import { toast } from 'sonner'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombre, setNombre] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        router.push('/dashboard')
        router.refresh()
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { nombre } },
        })
        if (error) throw error
        toast.success('Cuenta creada. Revisa tu correo si se requiere confirmación.')
        setMode('login')
      }
    } catch (err: any) {
      toast.error(traducirErrorSupabase(err, 'No se pudo iniciar sesión'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Declaración del producto */}
      <div className="hidden flex-col justify-between border-r border-line bg-paper-sunken p-10 lg:flex">
        <div className="flex items-center gap-2">
          <Sprout className="h-5 w-5 text-accent" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight">CoopCRM</span>
        </div>

        <div className="max-w-md">
          <p className="text-[13px] font-medium text-accent">Sistema de gestión cooperativa</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-ink">
            Socios, personal, contabilidad e inventario en un solo registro.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
            Un único libro para la cooperativa: cuotas y pagos con comprobante, asistencia del
            personal, asientos contables, F120, stock de insumos, financiamiento y liquidaciones
            de cosecha.
          </p>
        </div>

        <p className="num text-xs text-ink-muted">
          Período abierto · {new Date().toLocaleDateString('es-PY', { month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* Formulario */}
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <Sprout className="h-5 w-5 text-accent" strokeWidth={1.5} />
            <span className="text-sm font-semibold">CoopCRM</span>
          </div>

          <h2 className="text-xl font-semibold tracking-tight">
            {mode === 'login' ? 'Ingresar' : 'Crear cuenta'}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === 'login'
              ? 'Accede con tu cuenta de la cooperativa.'
              : 'Registra tu cuenta para operar el sistema.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <Field label="Nombre completo" required>
                <Input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Nombre y apellido"
                  required
                  autoComplete="name"
                />
              </Field>
            )}
            <Field label="Correo electrónico" required>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@cooperativa.org"
                required
                autoComplete="email"
              />
            </Field>
            <Field label="Contraseña" required>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </Field>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Procesando…' : mode === 'login' ? 'Ingresar' : 'Crear cuenta'}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-ink-secondary">
            {mode === 'login' ? '¿Sin cuenta?' : '¿Ya tienes cuenta?'}{' '}
            <button
              type="button"
              className="font-medium text-accent hover:underline"
              onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
            >
              {mode === 'login' ? 'Crear una' : 'Ingresar'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
