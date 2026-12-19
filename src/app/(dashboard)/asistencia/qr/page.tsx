import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/shared/page-header'
import { CrudManager } from '@/components/shared/crud-manager'
import { KioskQR } from '@/components/rrhh/kiosk-qr'

export const dynamic = 'force-dynamic'

export default async function AsistenciaQRPage({
  searchParams,
}: {
  searchParams: Promise<{ qr?: string }>
}) {
  const params = await searchParams
  const initialToken = typeof params.qr === 'string' ? params.qr.trim() : ''
  const supabase = await createClient()
  const [terminalesRes, empleadosRes] = await Promise.all([
    supabase.from('qr_terminales').select('*').order('creado_en', { ascending: false }),
    supabase
      .from('empleados')
      .select('id, codigo, nombre, turnos(inicio, tolerancia_minutos)')
      .eq('estado', 'Activo')
      .order('nombre'),
  ])

  const terminales = terminalesRes.data ?? []
  const activas = terminales.filter((t) => t.activo)
  const tokenSugerido = `TRM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

  return (
    <div className="flex flex-col gap-6 animate-fade-rise">
      <PageHeader
        title="Terminal QR"
        subtitle="Punto de marcación para empleados con validación de terminal y token."
        actions={
          <Link
            href="/asistencia"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} /> Volver a asistencia
          </Link>
        }
      />

      <KioskQR
        terminales={activas}
        empleados={empleadosRes.data ?? []}
        initialToken={initialToken}
      />

      <CrudManager
        table="qr_terminales"
        title="Terminales QR"
        singular="Terminal"
        rows={terminales}
        searchKeys={['nombre', 'ubicacion', 'token']}
        defaults={{ activo: true, geofence_metros: 80, server_validation: true, token: tokenSugerido }}
        fields={[
          { name: 'nombre', label: 'Nombre de la terminal', required: true, placeholder: 'Portón principal' },
          { name: 'ubicacion', label: 'Ubicación' },
          { name: 'token', label: 'Token de validación', required: true },
          { name: 'geofence_metros', label: 'Geocerca (metros)', type: 'number', step: '1', defaultValue: 80 },
          { name: 'activo', label: 'Terminal activa', type: 'checkbox', defaultValue: true },
          { name: 'server_validation', label: 'Validación en servidor', type: 'checkbox', defaultValue: true },
        ]}
        columns={[
          { key: 'nombre', label: 'Terminal' },
          { key: 'ubicacion', label: 'Ubicación' },
          { key: 'token', label: 'Token', format: 'mono' },
          { key: 'geofence_metros', label: 'Geocerca', align: 'right', format: 'number' },
          { key: 'activo', label: 'Activa', format: 'boolean' },
        ]}
      />
    </div>
  )
}
