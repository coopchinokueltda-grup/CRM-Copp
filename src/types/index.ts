export type RolUsuario =
  | 'admin' | 'presidente' | 'gerente' | 'tecnico'
  | 'encargado_deposito' | 'tesoreria' | 'operador' | 'consulta'

export interface Profile {
  id: string
  email: string | null
  nombre: string
  rol: RolUsuario
  creado_en: string
}

export interface Config {
  id: number
  nombre_cooperativa: string
  ruc: string | null
  timbrado: string | null
  establecimiento: string
  punto_expedicion: string
  nro_factura_inicio: number
  direccion: string | null
  telefono: string | null
  email: string | null
  cuota_mensual: number
  cuota_solidaridad: number
  logo_url: string | null
}

export type EstadoSocio = 'activo' | 'renunciado' | 'expulsado' | 'suspendido'

export interface Socio {
  id: string
  nro_socio: number
  nombre_completo: string
  ci: string | null
  fecha_nacimiento: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  comunidad: string | null
  latitud: number | null
  longitud: number | null
  fotografia_url: string | null
  fecha_ingreso: string
  estado_socio: EstadoSocio
  activo: boolean
  creado_en: string
}

export type TipoPago = 'capital_integrado' | 'cuota_social' | 'solidaridad' | 'aporte'

export interface Pago {
  id: string
  socio_id: string
  tipo_pago: TipoPago
  monto: number
  fecha_pago: string
  periodo: string
  nro_comprobante: string | null
  registrado_por: string | null
  creado_en: string
  socios?: Pick<Socio, 'nombre_completo' | 'nro_socio'>
}

export interface Empleado {
  id: string
  socio_id: string | null
  codigo: string
  ci: string | null
  nombre: string
  email: string | null
  telefono: string | null
  departamento: string
  rol: string
  turno_id: string | null
  estado: 'Activo' | 'Inactivo'
  fecha_ingreso: string
  avatar_url: string | null
}

export type EstadoAsistencia = 'Presente' | 'Tardanza' | 'Permiso' | 'Ausente'

export interface Asistencia {
  id: string
  empleado_id: string
  fecha: string
  check_in: string | null
  check_out: string | null
  estado: EstadoAsistencia
  metodo: 'Manual' | 'QR Móvil' | 'Sistema'
  audit_note: string | null
  late_minutes: number | null
}

export interface Turno {
  id: string
  nombre: string
  inicio: string
  fin: string
  tolerancia_minutos: number
  dias_semana: string
  sede: string
  activo: boolean
}

export interface Contribuyente {
  id: string
  ruc: string
  razon_social: string
  nombre_fantasia: string | null
  tipo_persona: 'JURIDICA' | 'FISICA'
  telefono: string | null
  email: string | null
  actividad: string
  direccion: string | null
  ejercicio_fiscal: number | null
  saldo_favor_inicial: number
  estado: string
}

export interface Cuenta {
  id: string
  contribuyente_id: string
  codigo: string
  nombre: string
  tipo: 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'EGRESO'
  nivel: number
  imputable: boolean
}

export interface Asiento {
  id: string
  contribuyente_id: string
  ejercicio_id: string | null
  numero: number
  fecha: string
  descripcion: string | null
  asiento_detalles?: AsientoDetalle[]
}

export interface AsientoDetalle {
  id: string
  asiento_id: string
  cuenta_id: string
  debe: number
  haber: number
  cuentas?: Pick<Cuenta, 'codigo' | 'nombre'>
}

export interface Proyecto {
  id: string
  nombre: string
  descripcion: string | null
  activo: boolean
}

export type EstadoCultivo = 'siembra' | 'crecimiento' | 'floracion' | 'fructificacion' | 'cosecha' | 'finalizado'

export interface Contrato {
  id: string
  numero: string
  socio_id: string
  proyecto_id: string
  fecha: string
  campania: string | null
  estado: 'borrador' | 'firmado' | 'activo' | 'finalizado' | 'cancelado'
  fecha_vencimiento: string | null
  socios?: Pick<Socio, 'nombre_completo' | 'ci'>
  proyectos?: Pick<Proyecto, 'nombre'>
}

export interface Producto {
  id: string
  codigo: string
  nombre: string
  marca: string | null
  categoria_id: string | null
  unidad: string
  lote: string | null
  fecha_vencimiento: string | null
  costo_unitario: number
  proveedor_id: string | null
  stock_actual: number
  stock_minimo: number
  ubicacion: string | null
  proveedores?: { nombre: string }
}

export interface Financiamiento {
  id: string
  socio_id: string
  monto_total: number
  interes: number
  saldo_pendiente: number
  fecha_vencimiento: string | null
  estado: 'pendiente' | 'pagada' | 'vencida' | 'refinanciada'
  creado_en: string
  socios?: Pick<Socio, 'nombre_completo' | 'nro_socio'>
}

export interface Cosecha {
  id: string
  socio_id: string
  contrato_id: string | null
  fecha: string
  kg_entregados: number
  calidad: string | null
  humedad: number | null
  precio_kg: number
  total_bruto: number
  observaciones: string | null
  socios?: Pick<Socio, 'nombre_completo'>
}

export interface Liquidacion {
  id: string
  socio_id: string
  cosecha_id: string | null
  total_produccion: number
  total_deuda: number
  total_pagar: number
  descuento_porcentaje: number
  descuento_importe: number
  produccion_neta: number
  deuda_anterior: number
  porcentaje_amortizacion: number
  importe_amortizado: number
  importe_recibido: number
  pagada: boolean
  fecha_pago: string | null
  creado_en: string
  socios?: Pick<Socio, 'nombre_completo' | 'nro_socio'>
}

export interface MovimientoCaja {
  id: string
  tipo: 'ingreso' | 'egreso' | 'transferencia'
  monto: number
  concepto: string | null
  creado_en: string
}

export interface Actividad {
  id: string
  user_id: string | null
  user_nombre: string | null
  accion: string
  detalles: string | null
  entidad: string
  creado_en: string
}

export interface DashboardMetrics {
  sociosActivos: number
  sociosTotal: number
  pagosMes: number
  ingresosMes: number
  deudaPendiente: number
  empleadosActivos: number
  presentesHoy: number
  stockBajo: number
  ingresosMensuales: { mes: string; monto: number }[]
  actividadReciente: Actividad[]
}
