import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { EntregaForm } from '@/components/entregas/entrega-form'

export const dynamic = 'force-dynamic'

export default async function NuevaEntregaPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const year = new Date().getFullYear()

  const [sociosRes, contratosRes, productosRes, almacenesRes, tecnicosRes, pagCountRes] =
    await Promise.all([
      supabase
        .from('socios')
        .select('id, nro_socio, nombre_completo')
        .eq('activo', true)
        .order('nombre_completo'),
      supabase
        .from('contratos')
        .select('id, numero, socio_id')
        .in('estado', ['firmado', 'activo'])
        .order('numero', { ascending: false }),
      supabase
        .from('productos')
        .select('id, codigo, nombre, unidad, stock_actual, costo_unitario')
        .order('nombre'),
      supabase.from('almacenes').select('id, nombre').eq('activo', true).order('nombre'),
      supabase.from('profiles').select('id, nombre').order('nombre'),
      supabase.from('pagares').select('*', { count: 'exact', head: true }),
    ])

  const sugeridoPagare = `PAG-${year}-${String((pagCountRes.count ?? 0) + 1).padStart(4, '0')}`

  return (
    <div className="animate-fade-rise">
      <PageHeader
        title="Nueva entrega de insumos"
        subtitle="Los ítems descuentan stock del depósito. Las entregas a crédito o mixtas generan automáticamente el financiamiento y el pagaré del socio."
        actions={
          <Link
            href="/entregas"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a entregas
          </Link>
        }
      />
      <div className="mt-6">
        <EntregaForm
          socios={sociosRes.data ?? []}
          contratos={contratosRes.data ?? []}
          productos={productosRes.data ?? []}
          almacenes={almacenesRes.data ?? []}
          tecnicos={tecnicosRes.data ?? []}
          usuarioId={user?.id ?? null}
          sugeridoPagare={sugeridoPagare}
        />
      </div>
    </div>
  )
}
