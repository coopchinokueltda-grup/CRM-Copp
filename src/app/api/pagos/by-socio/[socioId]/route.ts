import { getPagosDeSocio } from '@/lib/pagos-server'

export const runtime = 'nodejs'

/** Alias de /api/pagos/socio/:socioId (compatibilidad con el plan original). */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  return getPagosDeSocio(req, socioId)
}
