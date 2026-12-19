import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { Badge } from '@/components/ui/badge'
import { formatDateTime, todayISO } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; entidad?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  let query = supabase
    .from('actividad')
    .select('*')
    .order('creado_en', { ascending: false })
    .limit(300)
  if (sp.entidad) query = query.eq('entidad', sp.entidad)

  const [actRes, entidadesRes, totalRes] = await Promise.all([
    query,
    supabase.from('actividad').select('entidad'),
    supabase.from('actividad').select('*', { count: 'exact', head: true }),
  ])

  const entidades = Array.from(
    new Set((entidadesRes.data ?? []).map((a) => a.entidad).filter(Boolean))
  ).sort() as string[]

  const q = (sp.q ?? '').trim().toLowerCase()
  const actividad = (actRes.data ?? []).filter((a) => {
    if (!q) return true
    return [a.user_nombre, a.accion, a.detalles, a.entidad]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  })

  const hoy = todayISO()
  const deHoy = actividad.filter((a) => String(a.creado_en).slice(0, 10) === hoy).length
  const usuarios = new Set(actividad.map((a) => a.user_nombre).filter(Boolean)).size

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Auditoría"
        subtitle="Registro cronológico de las acciones realizadas por el equipo sobre socios, finanzas, contabilidad e inventario."
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Registros totales" value={totalRes.count ?? 0} />
        <StatCard label="En pantalla" value={actividad.length} detail="Últimos 300" />
        <StatCard label="Acciones de hoy" value={deHoy} />
        <StatCard label="Usuarios activos" value={usuarios} />
      </section>

      <div className="card-base overflow-hidden">
        <form
          method="GET"
          className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center"
        >
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ''}
            placeholder="Buscar por usuario, acción o detalle…"
            className="field-input h-9 flex-1 sm:max-w-xs"
          />
          <select
            name="entidad"
            defaultValue={sp.entidad ?? ''}
            className="field-select h-9 w-auto text-[13px]"
            aria-label="Filtrar por entidad"
          >
            <option value="">Todas las entidades</option>
            {entidades.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="h-9 rounded-control border border-line-strong bg-paper-raised px-4 text-sm font-medium text-ink transition-colors hover:bg-paper-sunken"
          >
            Filtrar
          </button>
        </form>

        {actividad.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-muted">
            {q || sp.entidad ? 'No hay registros que coincidan con el filtro.' : 'Todavía no hay actividad registrada.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Detalles</th>
                </tr>
              </thead>
              <tbody>
                {actividad.map((a) => (
                  <tr key={a.id}>
                    <td className="num whitespace-nowrap text-xs text-ink-secondary">
                      {formatDateTime(a.creado_en)}
                    </td>
                    <td className="whitespace-nowrap font-medium">{a.user_nombre ?? 'Sistema'}</td>
                    <td>{a.accion}</td>
                    <td>
                      <Badge variant="neutral">{a.entidad}</Badge>
                    </td>
                    <td className="max-w-sm text-xs text-ink-secondary">{a.detalles ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-line px-4 py-2.5 text-xs text-ink-muted">
          {actividad.length} {actividad.length === 1 ? 'registro' : 'registros'}
        </div>
      </div>
    </div>
  )
}
