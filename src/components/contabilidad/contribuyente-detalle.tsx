'use client'

import { useState } from 'react'
import { CrudManager } from '@/components/shared/crud-manager'
import { todayISO } from '@/lib/utils'

type TabKey =
  | 'sucursales'
  | 'ejercicios'
  | 'timbrados'
  | 'retenciones'
  | 'recibos'
  | 'activos'
  | 'calendario'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'sucursales', label: 'Sucursales' },
  { key: 'ejercicios', label: 'Ejercicios' },
  { key: 'timbrados', label: 'Timbrados' },
  { key: 'retenciones', label: 'Retenciones' },
  { key: 'recibos', label: 'Recibos' },
  { key: 'activos', label: 'Activos fijos' },
  { key: 'calendario', label: 'Calendario' },
]

export function ContribuyenteDetalle({
  contribuyenteId,
  sucursales,
  ejercicios,
  timbrados,
  retenciones,
  recibos,
  activos,
  calendario,
}: {
  contribuyenteId: string
  sucursales: any[]
  ejercicios: any[]
  timbrados: any[]
  retenciones: any[]
  recibos: any[]
  activos: any[]
  calendario: any[]
}) {
  const [tab, setTab] = useState<TabKey>('sucursales')
  const year = new Date().getFullYear()
  const hoy = todayISO()
  const fixed = { contribuyente_id: contribuyenteId }

  const counts: Record<TabKey, number> = {
    sucursales: sucursales.length,
    ejercicios: ejercicios.length,
    timbrados: timbrados.length,
    retenciones: retenciones.length,
    recibos: recibos.length,
    activos: activos.length,
    calendario: calendario.length,
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium transition-colors ${
              tab === t.key
                ? 'border-accent text-accent'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            {t.label}
            <span className="num ml-1.5 text-[11px] text-ink-muted">{counts[t.key]}</span>
          </button>
        ))}
      </div>

      {tab === 'sucursales' && (
        <CrudManager
          table="sucursales"
          title="Sucursales"
          singular="Sucursal"
          rows={sucursales}
          fixedValues={fixed}
          searchKeys={['numero', 'descripcion', 'direccion']}
          defaults={{ es_principal: false }}
          fields={[
            { name: 'numero', label: 'Número', required: true, placeholder: '001' },
            { name: 'descripcion', label: 'Descripción', required: true, placeholder: 'Casa central' },
            { name: 'nombre', label: 'Nombre' },
            { name: 'direccion', label: 'Dirección' },
            { name: 'telefono', label: 'Teléfono', type: 'tel' },
            { name: 'es_principal', label: 'Es sucursal principal', type: 'checkbox' },
          ]}
          columns={[
            { key: 'numero', label: 'N°', format: 'mono' },
            { key: 'descripcion', label: 'Descripción' },
            { key: 'direccion', label: 'Dirección', emptyText: '—' },
            { key: 'telefono', label: 'Teléfono', emptyText: '—' },
            { key: 'es_principal', label: 'Principal', format: 'boolean' },
          ]}
        />
      )}

      {tab === 'ejercicios' && (
        <CrudManager
          table="ejercicios"
          title="Ejercicios fiscales"
          singular="Ejercicio"
          rows={ejercicios}
          fixedValues={fixed}
          searchKeys={['anio']}
          defaults={{
            anio: year,
            fecha_apertura: `${year}-01-01`,
            fecha_cierre: `${year}-12-31`,
            cerrado: false,
          }}
          fields={[
            { name: 'anio', label: 'Año', type: 'number', step: '1', required: true, defaultValue: year },
            { name: 'fecha_apertura', label: 'Fecha de apertura', type: 'date', required: true, defaultValue: `${year}-01-01` },
            { name: 'fecha_cierre', label: 'Fecha de cierre', type: 'date', required: true, defaultValue: `${year}-12-31` },
            { name: 'cerrado', label: 'Ejercicio cerrado', type: 'checkbox' },
          ]}
          columns={[
            { key: 'anio', label: 'Año', format: 'number' },
            { key: 'fecha_apertura', label: 'Apertura', format: 'date' },
            { key: 'fecha_cierre', label: 'Cierre', format: 'date' },
            { key: 'cerrado', label: 'Cerrado', format: 'boolean' },
          ]}
        />
      )}

      {tab === 'timbrados' && (
        <CrudManager
          table="timbrados"
          title="Timbrados"
          singular="Timbrado"
          rows={timbrados}
          fixedValues={fixed}
          searchKeys={['numero', 'tipo_documento']}
          defaults={{ estado: 'Activo', tipo_documento: 'Factura electrónica' }}
          fields={[
            { name: 'numero', label: 'Número de timbrado', required: true, placeholder: '12345678' },
            { name: 'tipo_documento', label: 'Tipo de documento', defaultValue: 'Factura electrónica' },
            { name: 'fecha_vigencia', label: 'Fecha de vigencia', type: 'date' },
            { name: 'fecha_vencimiento', label: 'Fecha de vencimiento', type: 'date' },
            { name: 'numero_inicio', label: 'Número inicial' },
            { name: 'numero_fin', label: 'Número final' },
            {
              name: 'estado',
              label: 'Estado',
              type: 'select',
              options: [
                { value: 'Activo', label: 'Activo' },
                { value: 'Vencido', label: 'Vencido' },
                { value: 'Inactivo', label: 'Inactivo' },
              ],
            },
          ]}
          columns={[
            { key: 'numero', label: 'Timbrado', format: 'mono' },
            { key: 'tipo_documento', label: 'Documento' },
            { key: 'fecha_vencimiento', label: 'Vence', format: 'date' },
            { key: 'numero_inicio', label: 'Desde', format: 'mono' },
            { key: 'numero_fin', label: 'Hasta', format: 'mono' },
            { key: 'estado', label: 'Estado', format: 'badge', badgeMap: { Activo: 'success', Inactivo: 'neutral', Vencido: 'danger' } },
          ]}
        />
      )}

      {tab === 'retenciones' && (
        <CrudManager
          table="retenciones"
          title="Retenciones"
          singular="Retención"
          rows={retenciones}
          fixedValues={fixed}
          searchKeys={['numero', 'proveedor_cliente', 'ruc', 'tipo']}
          defaults={{ fecha: hoy, tipo: 'IVA', porcentaje: 0 }}
          fields={[
            { name: 'numero', label: 'Número de retención', required: true },
            { name: 'fecha', label: 'Fecha', type: 'date', required: true, defaultValue: hoy },
            {
              name: 'tipo',
              label: 'Tipo',
              type: 'select',
              allowEmpty: false,
              options: [
                { value: 'IVA', label: 'IVA' },
                { value: 'Renta', label: 'Renta' },
                { value: 'Otras', label: 'Otras' },
              ],
              defaultValue: 'IVA',
            },
            { name: 'proveedor_cliente', label: 'Proveedor / cliente', required: true, colSpan: 2 },
            { name: 'ruc', label: 'RUC', required: true },
            { name: 'porcentaje', label: 'Porcentaje (%)', type: 'number', step: '0.01' },
            { name: 'base_imponible', label: 'Base imponible (Gs.)', type: 'number', step: '1' },
            { name: 'monto_retenido', label: 'Monto retenido (Gs.)', type: 'number', step: '1' },
          ]}
          columns={[
            { key: 'fecha', label: 'Fecha', format: 'date' },
            { key: 'numero', label: 'Número', format: 'mono' },
            { key: 'tipo', label: 'Tipo', format: 'badge' },
            { key: 'proveedor_cliente', label: 'Proveedor / cliente' },
            { key: 'ruc', label: 'RUC', format: 'mono' },
            { key: 'base_imponible', label: 'Base', format: 'money', align: 'right' },
            { key: 'monto_retenido', label: 'Retenido', format: 'money', align: 'right' },
          ]}
        />
      )}

      {tab === 'recibos' && (
        <CrudManager
          table="recibos"
          title="Recibos"
          singular="Recibo"
          rows={recibos}
          fixedValues={fixed}
          searchKeys={['numero', 'cliente_proveedor', 'ruc']}
          defaults={{ fecha: hoy, tipo: 'INGRESO', monto_total: 0 }}
          fields={[
            { name: 'numero', label: 'Número de recibo', required: true },
            { name: 'fecha', label: 'Fecha', type: 'date', required: true, defaultValue: hoy },
            {
              name: 'tipo',
              label: 'Tipo',
              type: 'select',
              allowEmpty: false,
              options: [
                { value: 'INGRESO', label: 'Ingreso' },
                { value: 'EGRESO', label: 'Egreso' },
              ],
              defaultValue: 'INGRESO',
            },
            { name: 'cliente_proveedor', label: 'Cliente / proveedor', required: true },
            { name: 'ruc', label: 'RUC', required: true },
            { name: 'monto_total', label: 'Monto (Gs.)', type: 'number', step: '1' },
            { name: 'condicion', label: 'Condición', placeholder: 'Contado / Crédito' },
            { name: 'observacion', label: 'Observación', type: 'textarea', colSpan: 2 },
          ]}
          columns={[
            { key: 'fecha', label: 'Fecha', format: 'date' },
            { key: 'numero', label: 'Número', format: 'mono' },
            { key: 'tipo', label: 'Tipo', format: 'badge', badgeMap: { INGRESO: 'success', EGRESO: 'danger' } },
            { key: 'cliente_proveedor', label: 'Cliente / proveedor' },
            { key: 'monto_total', label: 'Monto', format: 'money', align: 'right' },
          ]}
        />
      )}

      {tab === 'activos' && (
        <CrudManager
          table="activos_fijos"
          title="Activos fijos"
          singular="Activo fijo"
          rows={activos}
          fixedValues={fixed}
          searchKeys={['codigo', 'descripcion']}
          defaults={{ vida_util_anios: 5, valor_costo: 0, valor_residual: 0 }}
          fields={[
            { name: 'codigo', label: 'Código', required: true },
            { name: 'descripcion', label: 'Descripción', required: true },
            { name: 'fecha_adquisicion', label: 'Fecha de adquisición', type: 'date', required: true },
            { name: 'valor_costo', label: 'Valor de costo (Gs.)', type: 'number', step: '1' },
            { name: 'vida_util_anios', label: 'Vida útil (años)', type: 'number', step: '1', defaultValue: 5 },
            { name: 'porcentaje_anual', label: 'Depreciación anual (%)', type: 'number', step: '0.01' },
            { name: 'valor_residual', label: 'Valor residual (Gs.)', type: 'number', step: '1' },
          ]}
          columns={[
            { key: 'codigo', label: 'Código', format: 'mono' },
            { key: 'descripcion', label: 'Descripción' },
            { key: 'fecha_adquisicion', label: 'Adquisición', format: 'date' },
            { key: 'valor_costo', label: 'Costo', format: 'money', align: 'right' },
            { key: 'vida_util_anios', label: 'Vida útil', format: 'number', align: 'right' },
            { key: 'valor_residual', label: 'Residual', format: 'money', align: 'right' },
          ]}
        />
      )}

      {tab === 'calendario' && (
        <CrudManager
          table="calendario_eventos"
          title="Calendario fiscal"
          singular="Evento"
          rows={calendario}
          fixedValues={fixed}
          searchKeys={['titulo', 'tipo', 'descripcion']}
          defaults={{ fecha: hoy, tipo: 'IVA', notificar_dias_antes: 3 }}
          fields={[
            { name: 'titulo', label: 'Título', required: true, placeholder: 'Vencimiento IVA' },
            { name: 'fecha', label: 'Fecha', type: 'date', required: true, defaultValue: hoy },
            {
              name: 'tipo',
              label: 'Tipo',
              type: 'select',
              allowEmpty: false,
              options: [
                { value: 'IVA', label: 'IVA' },
                { value: 'Renta', label: 'Renta' },
                { value: 'Patronal', label: 'Patronal' },
                { value: 'Otro', label: 'Otro' },
              ],
              defaultValue: 'IVA',
            },
            { name: 'notificar_dias_antes', label: 'Avisar días antes', type: 'number', step: '1', defaultValue: 3 },
            { name: 'descripcion', label: 'Descripción', type: 'textarea', colSpan: 2 },
          ]}
          columns={[
            { key: 'fecha', label: 'Fecha', format: 'date' },
            { key: 'titulo', label: 'Título' },
            { key: 'tipo', label: 'Tipo', format: 'badge' },
            { key: 'notificar_dias_antes', label: 'Aviso', format: 'number', align: 'right' },
          ]}
        />
      )}
    </div>
  )
}
