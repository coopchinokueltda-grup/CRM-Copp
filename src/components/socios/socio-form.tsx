'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Save, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { registrarActividad } from '@/lib/auditoria'
import { todayISO } from '@/lib/utils'
import type { Socio } from '@/types'

export function SocioForm({ socio }: { socio?: Socio }) {
  const router = useRouter()
  const editing = Boolean(socio)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    nombre_completo: socio?.nombre_completo ?? '',
    ci: socio?.ci ?? '',
    fecha_nacimiento: socio?.fecha_nacimiento?.slice(0, 10) ?? '',
    telefono: socio?.telefono ?? '',
    email: socio?.email ?? '',
    direccion: socio?.direccion ?? '',
    comunidad: socio?.comunidad ?? '',
    latitud: socio?.latitud != null ? String(socio.latitud) : '',
    longitud: socio?.longitud != null ? String(socio.longitud) : '',
    fotografia_url: socio?.fotografia_url ?? '',
    fecha_ingreso: socio?.fecha_ingreso?.slice(0, 10) ?? todayISO(),
    estado_socio: socio?.estado_socio ?? 'activo',
    activo: socio?.activo ?? true,
  })

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nombre_completo.trim()) {
      toast.error('El nombre completo es obligatorio')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const payload: Record<string, any> = {
      nombre_completo: form.nombre_completo.trim(),
      ci: form.ci.trim() || null,
      fecha_nacimiento: form.fecha_nacimiento || null,
      telefono: form.telefono.trim() || null,
      email: form.email.trim() || null,
      direccion: form.direccion.trim() || null,
      comunidad: form.comunidad.trim() || null,
      latitud: form.latitud === '' ? null : Number(form.latitud),
      longitud: form.longitud === '' ? null : Number(form.longitud),
      fotografia_url: form.fotografia_url.trim() || null,
      fecha_ingreso: form.fecha_ingreso,
      estado_socio: form.estado_socio,
      activo: form.estado_socio === 'activo' ? form.activo : false,
    }

    const result = editing
      ? await supabase.from('socios').update(payload).eq('id', socio!.id).select('id').single()
      : await supabase.from('socios').insert(payload).select('id').single()

    setSaving(false)
    if (result.error) {
      const msg = result.error.code === '23505' && result.error.message.includes('ci')
        ? 'Ya existe un socio registrado con esa cédula.'
        : result.error.message
      toast.error(`No se pudo guardar el socio: ${msg}`)
      return
    }
    toast.success(editing ? 'Socio actualizado' : 'Socio registrado')
    registrarActividad(editing ? 'Actualizó socio' : 'Creó socio', 'socios', form.nombre_completo)
    router.push(`/socios/${result.data.id}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <section className="card-base">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Datos personales</h2>
        </header>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Nombre completo" required className="sm:col-span-2">
            <Input
              value={form.nombre_completo}
              onChange={(e) => set('nombre_completo', e.target.value)}
              placeholder="Nombre y apellido"
              required
            />
          </Field>
          <Field label="Cédula de identidad">
            <Input value={form.ci} onChange={(e) => set('ci', e.target.value)} placeholder="1234567" />
          </Field>
          <Field label="Fecha de nacimiento">
            <Input
              type="date"
              value={form.fecha_nacimiento}
              onChange={(e) => set('fecha_nacimiento', e.target.value)}
            />
          </Field>
          <Field label="Teléfono">
            <Input
              type="tel"
              value={form.telefono}
              onChange={(e) => set('telefono', e.target.value)}
              placeholder="0981 000 000"
            />
          </Field>
          <Field label="Correo electrónico">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="socio@correo.com"
            />
          </Field>
          <Field label="Dirección" className="sm:col-span-2 lg:col-span-3">
            <Input value={form.direccion} onChange={(e) => set('direccion', e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="card-base">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Ubicación y contacto</h2>
        </header>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Comunidad">
            <Input value={form.comunidad} onChange={(e) => set('comunidad', e.target.value)} />
          </Field>
          <Field label="Latitud" hint="Coordenada decimal, ej. -25.5163">
            <Input
              type="number"
              step="0.0000001"
              value={form.latitud}
              onChange={(e) => set('latitud', e.target.value)}
            />
          </Field>
          <Field label="Longitud" hint="Coordenada decimal, ej. -54.6114">
            <Input
              type="number"
              step="0.0000001"
              value={form.longitud}
              onChange={(e) => set('longitud', e.target.value)}
            />
          </Field>
          <Field label="URL de fotografía">
            <Input
              type="url"
              value={form.fotografia_url}
              onChange={(e) => set('fotografia_url', e.target.value)}
              placeholder="https://…"
            />
          </Field>
        </div>
      </section>

      <section className="card-base">
        <header className="border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-medium">Membresía</h2>
        </header>
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <Field label="Fecha de ingreso" required>
            <Input
              type="date"
              value={form.fecha_ingreso}
              onChange={(e) => set('fecha_ingreso', e.target.value)}
              required
            />
          </Field>
          <Field label="Estado del socio" required>
            <Select
              value={form.estado_socio}
              onChange={(e) => set('estado_socio', e.target.value as typeof form.estado_socio)}
            >
              <option value="activo">Activo</option>
              <option value="suspendido">Suspendido</option>
              <option value="renunciado">Renunciado</option>
              <option value="expulsado">Expulsado</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2.5 self-end pb-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.activo}
              onChange={(e) => set('activo', e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Habilitado para operar
          </label>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <Link href={editing ? `/socios/${socio!.id}` : '/socios'}>
          <Button variant="ghost" type="button">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Cancelar
          </Button>
        </Link>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Registrar socio'}
        </Button>
      </div>
    </form>
  )
}
