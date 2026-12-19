import { getAuth, ok, unauth } from '@/lib/api-helpers'

export const runtime = 'nodejs'

export async function GET() {
  const { user } = await getAuth()
  if (!user) return unauth()

  return ok({
    tipos: [
      { value: 'cuota_social', label: 'Cuota social', descripcion: 'Aporte periódico mensual del socio' },
      { value: 'capital_integrado', label: 'Capital integrado', descripcion: 'Aportes al capital cooperativo' },
      { value: 'aporte', label: 'Aporte', descripcion: 'Aportes extraordinarios o voluntarios' },
      { value: 'solidaridad', label: 'Fondo de solidaridad', descripcion: 'Contribución al fondo de solidaridad' },
    ],
  })
}
