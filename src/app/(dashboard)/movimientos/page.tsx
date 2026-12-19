import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { MovimientosInventario } from '@/components/inventario/movimientos-inventario'
import { todayISO, monthRange } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function MovimientosPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [movRes, productosRes, almacenesRes] = await Promise.all([
    supabase
      .from('movimientos_inventario')
      .select('*, productos(nombre, codigo, unidad), almacenes(nombre)')
      .order('creado_en', { ascending: false })
      .limit(300),
    supabase
      .from('productos')
      .select('id, codigo, nombre, unidad, stock_actual, costo_unitario')
      .order('nombre'),
    supabase.from('almacenes').select('id, nombre').eq('activo', true).order('nombre'),
  ])

  const movimientos = movRes.data ?? []
  const now = new Date()
  const { start, end } = monthRange(now.getFullYear(), now.getMonth() + 1)
  const delMes = movimientos.filter((m) => String(m.creado_en).slice(0, 10) >= start && String(m.creado_en).slice(0, 10) <= end)
  const entradas = movimientos.filter((m) => m.tipo_movimiento === 'entrada').length
  const salidas = movimientos.filter((m) => m.tipo_movimiento === 'salida').length

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Movimientos de inventario"
        subtitle="Kardex de entradas, salidas y ajustes. Cada movimiento actualiza el stock del producto automáticamente."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Movimientos" value={movimientos.length} detail="Últimos 300" />
        <StatCard label="Del mes" value={delMes.length} detail={todayISO()} />
        <StatCard label="Entradas" value={entradas} />
        <StatCard label="Salidas" value={salidas} />
      </section>

      <MovimientosInventario
        movimientos={movimientos}
        productos={productosRes.data ?? []}
        almacenes={almacenesRes.data ?? []}
        usuarioId={user?.id ?? null}
      />
    </div>
  )
}
