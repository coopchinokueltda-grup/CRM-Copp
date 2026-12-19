import { getPagosDeSocio } from '@/lib/pagos-server'

export const runtime = 'nodejs'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ socioId: string }> }
) {
  const { socioId } = await params
  return getPagosDeSocio(req, socioId)
}
