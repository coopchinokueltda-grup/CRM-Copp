'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, Building2, UserRound, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { formatLabel } from '@/lib/utils'
import type { Config, Profile, RolUsuario } from '@/types'

const ROLES: { value: RolUsuario; label: string }[] = [
  { value: 'admin', label: 'Administrador' },
  { value: 'presidente', label: 'Presidente' },
  { value: 'gerente', label: 'Gerente' },
  { value: 'tecnico', label: 'Técnico' },
  { value: 'encargado_deposito', label: 'Encargado de depósito' },
  { value: 'tesoreria', label: 'Tesorería' },
  { value: 'operador', label: 'Operador' },
  { value: 'consulta', label: 'Consulta' },
]

export function ConfiguracionPanel({
  config,
  profiles,
  currentUserId,
  currentEmail,
}: {
  config: Config | null
  profiles: Profile[]
  currentUserId: string
  currentEmail: string
}) {
  const router = useRouter()
  const current = profiles.find((p) => p.id === currentUserId)
  const [savingConfig, setSavingConfig] = useState(false)
  const [savingPerfil, setSavingPerfil] = useState(false)
  const [savingRolId, setSavingRolId] = useState<string | null>(null)
  const [roles, setRoles] = useState<Record<string, RolUsuario>>(() =>
    Object.fromEntries(profiles.map((p) => [p.id, p.rol]))
  )
  const [perfilNombre, setPerfilNombre] = useState(current?.nombre ?? '')
  const [form, setForm] = useState({
    nombre_cooperativa: config?.nombre_cooperativa ?? 'Cooperativa',
    ruc: config?.ruc ?? '',
    timbrado: config?.timbrado ?? '',
    establecimiento: config?.establecimiento ?? '001',
    punto_expedicion: config?.punto_expedicion ?? '001',
    nro_factura_inicio: String(config?.nro_factura_inicio ?? 1),
    direccion: config?.direccion ?? '',
    telefono: config?.telefono ?? '',
    email: config?.email ?? '',
    cuota_mensual: String(config?.cuota_mensual ?? 10000),
    cuota_solidaridad: String(config?.cuota_solidaridad ?? 5000),
    logo_url: config?.logo_url ?? '',
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function guardarConfig(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nombre_cooperativa.trim()) {
      toast.error('El nombre de la cooperativa es obligatorio')
      return
    }
    setSavingConfig(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('config')
      .upsert({
        id: 1,
        nombre_cooperativa: form.nombre_cooperativa.trim(),
        ruc: form.ruc.trim() || null,
        timbrado: form.timbrado.trim() || null,
        establecimiento: form.establecimiento.trim() || '001',
        punto_expedicion: form.punto_expedicion.trim() || '001',
        nro_factura_inicio: Number(form.nro_factura_inicio) || 1,
        direccion: form.direccion.trim() || null,
        telefono: form.telefono.trim() || null,
        email: form.email.trim() || null,
        cuota_mensual: Number(form.cuota_mensual) || 10000,
        cuota_solidaridad: Number(form.cuota_solidaridad) || 5000,
        logo_url: form.logo_url.trim() || null,
        actualizado_en: new Date().toISOString(),
      })
    setSavingConfig(false)
    if (error) {
      toast.error(`No se pudo guardar: ${error.message}`)
      return
    }
    toast.success('Configuración actualizada')
    registrarActividad('Actualizó configuración de la cooperativa', 'config')
    router.refresh()
  }

  async function guardarPerfil(e: React.FormEvent) {
    e.preventDefault()
    if (!perfilNombre.trim()) {
      toast.error('Ingresa tu nombre')
      return
    }
    setSavingPerfil(true)
    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({ nombre: perfilNombre.trim() })
      .eq('id', currentUserId)
    setSavingPerfil(false)
    if (error) {
      toast.error(`No se pudo actualizar el perfil: ${error.message}`)
      return
    }
    toast.success('Perfil actualizado')
    router.refresh()
  }

  async function guardarRol(profile: Profile) {
    const nuevo = roles[profile.id]
    if (!nuevo || nuevo === profile.rol) return
    setSavingRolId(profile.id)
    const supabase = createClient()
    const { error } = await supabase.from('profiles').update({ rol: nuevo }).eq('id', profile.id)
    setSavingRolId(null)
    if (error) {
      toast.error(`No se pudo cambiar el rol: ${error.message}`)
      setRoles((prev) => ({ ...prev, [profile.id]: profile.rol }))
      return
    }
    toast.success(`Rol de ${profile.nombre || profile.email} actualizado`)
    registrarActividad('Cambió rol de usuario', 'profiles', `${profile.nombre || profile.email} → ${nuevo}`)
    router.refresh()
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-accent" strokeWidth={1.5} />
          <CardTitle>Datos de la cooperativa</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={guardarConfig} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nombre de la cooperativa" required className="sm:col-span-2">
              <Input
                value={form.nombre_cooperativa}
                onChange={(e) => set('nombre_cooperativa', e.target.value)}
                required
              />
            </Field>
            <Field label="RUC">
              <Input value={form.ruc} onChange={(e) => set('ruc', e.target.value)} placeholder="80012345-6" />
            </Field>
            <Field label="Timbrado">
              <Input value={form.timbrado} onChange={(e) => set('timbrado', e.target.value)} placeholder="12345678" />
            </Field>
            <Field label="Establecimiento">
              <Input value={form.establecimiento} onChange={(e) => set('establecimiento', e.target.value)} placeholder="001" />
            </Field>
            <Field label="Punto de expedición">
              <Input value={form.punto_expedicion} onChange={(e) => set('punto_expedicion', e.target.value)} placeholder="001" />
            </Field>
            <Field label="Número inicial de factura" hint="Se usa para la secuencia de comprobantes SIFEN.">
              <Input
                type="number"
                min="1"
                step="1"
                value={form.nro_factura_inicio}
                onChange={(e) => set('nro_factura_inicio', e.target.value)}
              />
            </Field>
            <Field label="Teléfono">
              <Input value={form.telefono} onChange={(e) => set('telefono', e.target.value)} type="tel" />
            </Field>
            <Field label="Correo electrónico">
              <Input value={form.email} onChange={(e) => set('email', e.target.value)} type="email" />
            </Field>
            <Field label="Dirección" className="sm:col-span-2">
              <Input value={form.direccion} onChange={(e) => set('direccion', e.target.value)} />
            </Field>
            <Field label="Cuota social mensual (Gs.)" hint="Se usa para calcular deudas en la baja de socios.">
              <Input
                type="number"
                min="0"
                step="1"
                value={form.cuota_mensual}
                onChange={(e) => set('cuota_mensual', e.target.value)}
              />
            </Field>
            <Field label="Cuota de solidaridad mensual (Gs.)">
              <Input
                type="number"
                min="0"
                step="1"
                value={form.cuota_solidaridad}
                onChange={(e) => set('cuota_solidaridad', e.target.value)}
              />
            </Field>
            <Field label="URL del logo" hint="Opcional. Se muestra en la constancia de liquidación." className="sm:col-span-2">
              <Input
                value={form.logo_url}
                onChange={(e) => set('logo_url', e.target.value)}
                placeholder="https://…"
              />
            </Field>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={savingConfig}>
                <Save className="h-4 w-4" strokeWidth={1.5} />
                {savingConfig ? 'Guardando…' : 'Guardar configuración'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-accent" strokeWidth={1.5} />
          <CardTitle>Mi perfil</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={guardarPerfil} className="space-y-4">
            <Field label="Correo electrónico">
              <Input value={currentEmail} readOnly disabled />
            </Field>
            <Field label="Nombre para mostrar" required>
              <Input value={perfilNombre} onChange={(e) => setPerfilNombre(e.target.value)} required />
            </Field>
            <Field label="Rol actual">
              <div className="pt-1">
                <Badge variant="default">{formatLabel(current?.rol ?? 'operador')}</Badge>
              </div>
            </Field>
            <Button type="submit" variant="outline" disabled={savingPerfil} className="w-full">
              <Save className="h-4 w-4" strokeWidth={1.5} />
              {savingPerfil ? 'Guardando…' : 'Actualizar perfil'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-accent" strokeWidth={1.5} />
          <CardTitle>Roles del equipo</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {profiles.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">No hay usuarios registrados.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Correo</th>
                    <th>Rol</th>
                    <th className="w-32 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {profiles.map((p) => {
                    const changed = (roles[p.id] ?? p.rol) !== p.rol
                    return (
                      <tr key={p.id}>
                        <td>
                          <span className="font-medium">{p.nombre || 'Sin nombre'}</span>
                          {p.id === currentUserId && (
                            <span className="ml-2 text-[11px] text-ink-muted">(tú)</span>
                          )}
                        </td>
                        <td className="text-ink-secondary">{p.email ?? '—'}</td>
                        <td>
                          <Select
                            value={roles[p.id] ?? p.rol}
                            onChange={(e) =>
                              setRoles((prev) => ({ ...prev, [p.id]: e.target.value as RolUsuario }))
                            }
                            className="h-8 w-auto py-1 text-xs"
                            aria-label={`Rol de ${p.nombre || p.email}`}
                          >
                            {ROLES.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="text-right">
                          <Button
                            size="sm"
                            variant={changed ? 'primary' : 'ghost'}
                            disabled={!changed || savingRolId === p.id}
                            onClick={() => guardarRol(p)}
                          >
                            {savingRolId === p.id ? 'Guardando…' : 'Aplicar'}
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
