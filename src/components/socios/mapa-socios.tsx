'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { MapPin, ExternalLink } from 'lucide-react'
import { formatLabel } from '@/lib/utils'

const W = 860
const H = 520
const PAD = 56

export function MapaSocios({ socios }: { socios: any[] }) {
  const conGps = useMemo(
    () => socios.filter((s) => s.latitud != null && s.longitud != null),
    [socios]
  )
  const [selectedId, setSelectedId] = useState<string | null>(conGps[0]?.id ?? null)
  const [comunidad, setComunidad] = useState('')

  const comunidades = useMemo(
    () => Array.from(new Set(conGps.map((s) => s.comunidad).filter(Boolean))).sort() as string[],
    [conGps]
  )

  const visibles = useMemo(
    () => (comunidad ? conGps.filter((s) => s.comunidad === comunidad) : conGps),
    [conGps, comunidad]
  )

  const bounds = useMemo(() => {
    const lats = visibles.map((s) => Number(s.latitud))
    const lons = visibles.map((s) => Number(s.longitud))
    if (lats.length === 0) return null
    let minLat = Math.min(...lats)
    let maxLat = Math.max(...lats)
    let minLon = Math.min(...lons)
    let maxLon = Math.max(...lons)
    const spanLat = maxLat - minLat || 0.02
    const spanLon = maxLon - minLon || 0.02
    minLat -= spanLat * 0.12
    maxLat += spanLat * 0.12
    minLon -= spanLon * 0.12
    maxLon += spanLon * 0.12
    return { minLat, maxLat, minLon, maxLon }
  }, [visibles])

  function project(s: any) {
    if (!bounds) return { x: 0, y: 0 }
    const x = PAD + ((Number(s.longitud) - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * (W - PAD * 2)
    const y = PAD + (1 - (Number(s.latitud) - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * (H - PAD * 2)
    return { x, y }
  }

  const selected = visibles.find((s) => s.id === selectedId) ?? visibles[0]

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card-base overflow-hidden lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div>
            <h3 className="text-sm font-medium">Distribución territorial de socios</h3>
            <p className="text-xs text-ink-muted">
              {visibles.length} socios con coordenadas · selecciona un punto para ver su ficha
            </p>
          </div>
          <select
            value={comunidad}
            onChange={(e) => {
              setComunidad(e.target.value)
              setSelectedId(null)
            }}
            className="field-select h-9 w-auto text-[13px]"
            aria-label="Filtrar por comunidad"
          >
            <option value="">Todas las comunidades</option>
            {comunidades.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {!bounds ? (
          <div className="flex h-[420px] items-center justify-center px-6 text-center">
            <div>
              <MapPin className="mx-auto h-6 w-6 text-ink-muted" strokeWidth={1.5} />
              <p className="mt-3 text-sm font-medium">Sin coordenadas registradas</p>
              <p className="mt-1 max-w-sm text-sm text-ink-muted">
                Agrega latitud y longitud en la ficha de cada socio para verlo en el mapa.
              </p>
            </div>
          </div>
        ) : (
          <div className="relative bg-paper-sunken">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Mapa de socios">
              <defs>
                <pattern id="grid" width="43" height="43" patternUnits="userSpaceOnUse">
                  <path d="M 43 0 L 0 0 0 43" fill="none" stroke="rgba(28,25,20,0.05)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width={W} height={H} fill="url(#grid)" />
              {[0.25, 0.5, 0.75].map((t) => (
                <g key={t}>
                  <line
                    x1={PAD}
                    x2={W - PAD}
                    y1={PAD + t * (H - PAD * 2)}
                    y2={PAD + t * (H - PAD * 2)}
                    stroke="rgba(28,25,20,0.04)"
                  />
                  <line
                    y1={PAD}
                    y2={H - PAD}
                    x1={PAD + t * (W - PAD * 2)}
                    x2={PAD + t * (W - PAD * 2)}
                    stroke="rgba(28,25,20,0.04)"
                  />
                </g>
              ))}

              {visibles.map((s) => {
                const { x, y } = project(s)
                const isSelected = selected?.id === s.id
                const sameSpot = visibles.filter(
                  (o) => Number(o.latitud) === Number(s.latitud) && Number(o.longitud) === Number(s.longitud)
                ).length
                if (sameSpot > 3 && !isSelected) return null
                return (
                  <g key={s.id} onClick={() => setSelectedId(s.id)} className="cursor-pointer">
                    {isSelected && (
                      <circle cx={x} cy={y} r={14} fill="rgba(31,92,61,0.14)" stroke="none" />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 6 : 4.5}
                      fill={isSelected ? '#1f5c3d' : '#3d7a5a'}
                      stroke="#faf9f6"
                      strokeWidth={1.5}
                    />
                    <title>
                      {s.nombre_completo}
                      {s.comunidad ? ` · ${s.comunidad}` : ''}
                    </title>
                  </g>
                )
              })}

              {selected &&
                (() => {
                  const { x, y } = project(selected)
                  const labelRight = x < W - 240
                  return (
                    <g pointerEvents="none">
                      <line
                        x1={x}
                        y1={y}
                        x2={labelRight ? x + 16 : x - 16}
                        y2={y - 26}
                        stroke="rgba(31,92,61,0.5)"
                        strokeWidth={1}
                      />
                      <rect
                        x={labelRight ? x + 16 : x - 216}
                        y={y - 52}
                        width={200}
                        height={44}
                        rx={8}
                        fill="#ffffff"
                        stroke="rgba(28,25,20,0.12)"
                      />
                      <text
                        x={(labelRight ? x + 16 : x - 216) + 12}
                        y={y - 32}
                        fontSize="12"
                        fontWeight="600"
                        fill="#1c1914"
                      >
                        {selected.nombre_completo.length > 26
                          ? selected.nombre_completo.slice(0, 25) + '…'
                          : selected.nombre_completo}
                      </text>
                      <text
                        x={(labelRight ? x + 16 : x - 216) + 12}
                        y={y - 17}
                        fontSize="11"
                        fill="#8a8478"
                      >
                        {selected.comunidad ?? 'Sin comunidad'} · N° {selected.nro_socio}
                      </text>
                    </g>
                  )
                })()}

              <text x={PAD} y={H - 20} fontSize="11" fill="#8a8478">
                Oeste ← longitud → Este
              </text>
              <text x={W - PAD} y={H - 20} fontSize="11" fill="#8a8478" textAnchor="end">
                Referencia geográfica · OSM
              </text>
            </svg>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {selected && (
          <div className="card-base">
            <div className="border-b border-line px-5 py-3.5">
              <p className="text-xs text-ink-muted">Socio seleccionado</p>
              <h3 className="mt-0.5 text-sm font-semibold">{selected.nombre_completo}</h3>
            </div>
            <div className="space-y-3 px-5 py-4 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-ink-secondary">N° de socio</span>
                <span className="num">{String(selected.nro_socio).padStart(4, '0')}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-secondary">Comunidad</span>
                <span>{selected.comunidad ?? '—'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-secondary">Estado</span>
                <span>{formatLabel(selected.estado_socio)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-secondary">Coordenadas</span>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selected.latitud}&mlon=${selected.longitud}#map=16/${selected.latitud}/${selected.longitud}`}
                  target="_blank"
                  rel="noreferrer"
                  className="num inline-flex items-center gap-1 text-accent hover:underline"
                >
                  {Number(selected.latitud).toFixed(4)}, {Number(selected.longitud).toFixed(4)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="border-t border-line pt-3">
                <Link
                  href={`/socios/${selected.id}`}
                  className="text-[13px] font-medium text-accent hover:underline"
                >
                  Ver ficha completa →
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="card-base">
          <div className="border-b border-line px-5 py-3.5">
            <h3 className="text-sm font-medium">Socios georreferenciados</h3>
          </div>
          {visibles.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">Sin socios en esta comunidad.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {visibles.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-sm transition-colors hover:bg-paper-sunken ${
                      selected?.id === s.id ? 'bg-accent-soft/60' : ''
                    }`}
                  >
                    <span className="truncate">
                      <span className="num mr-2 text-xs text-ink-muted">
                        {String(s.nro_socio).padStart(4, '0')}
                      </span>
                      {s.nombre_completo}
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">{s.comunidad ?? '—'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
