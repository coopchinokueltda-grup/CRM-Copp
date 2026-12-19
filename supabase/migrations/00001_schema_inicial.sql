-- ============================================================
-- CoopCRM · Esquema unificado
-- Fusiona: Arandu (contabilidad/fiscal/OCR), Coop-Empleados (RRHH),
-- CoopGest (socios/pagos/SIFEN), Twencoop (agrícola/inventario/liquidaciones)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Enums ──────────────────────────────────────────────────
CREATE TYPE estado_socio AS ENUM ('activo', 'renunciado', 'expulsado', 'suspendido');
CREATE TYPE tipo_persona AS ENUM ('JURIDICA', 'FISICA');
CREATE TYPE tipo_pago AS ENUM ('capital_integrado', 'cuota_social', 'solidaridad', 'aporte');
CREATE TYPE estado_asistencia AS ENUM ('Presente', 'Tardanza', 'Permiso', 'Ausente');
CREATE TYPE estado_cultivo AS ENUM ('siembra', 'crecimiento', 'floracion', 'fructificacion', 'cosecha', 'finalizado');
CREATE TYPE estado_contrato AS ENUM ('borrador', 'firmado', 'activo', 'finalizado', 'cancelado');
CREATE TYPE estado_deuda AS ENUM ('pendiente', 'pagada', 'vencida', 'refinanciada');
CREATE TYPE tipo_insumo AS ENUM ('semillas', 'fertilizantes', 'herbicidas', 'insecticidas', 'fungicidas', 'herramientas', 'equipos', 'combustible', 'repuestos', 'otros');
CREATE TYPE tipo_financiamiento AS ENUM ('contado', 'credito', 'subsidio', 'mixto');
CREATE TYPE rol_usuario AS ENUM ('admin', 'presidente', 'gerente', 'tecnico', 'encargado_deposito', 'tesoreria', 'operador', 'consulta');

-- ============================================================
-- 1. PERFILES Y CONFIGURACIÓN
-- ============================================================
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  nombre TEXT NOT NULL DEFAULT '',
  rol rol_usuario DEFAULT 'operador',
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nombre_cooperativa TEXT NOT NULL DEFAULT 'Cooperativa',
  ruc TEXT,
  timbrado TEXT,
  establecimiento TEXT DEFAULT '001',
  punto_expedicion TEXT DEFAULT '001',
  nro_factura_inicio INTEGER DEFAULT 1,
  direccion TEXT,
  telefono TEXT,
  email TEXT,
  actualizado_en TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO config (id) VALUES (1) ON CONFLICT DO NOTHING;

-- ============================================================
-- 2. SOCIOS (CoopGest + Twencoop)
-- ============================================================
CREATE TABLE socios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nro_socio SERIAL UNIQUE,
  nombre_completo TEXT NOT NULL,
  ci TEXT UNIQUE,
  fecha_nacimiento DATE,
  telefono TEXT,
  email TEXT,
  direccion TEXT,
  comunidad TEXT,
  latitud DECIMAL(10,7),
  longitud DECIMAL(10,7),
  fotografia_url TEXT,
  fecha_ingreso DATE NOT NULL DEFAULT CURRENT_DATE,
  estado_socio estado_socio NOT NULL DEFAULT 'activo',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_socios_ci ON socios(ci);
CREATE INDEX idx_socios_comunidad ON socios(comunidad);
CREATE INDEX idx_socios_gps ON socios(latitud, longitud);

-- ============================================================
-- 3. PAGOS Y SIFEN (CoopGest)
-- ============================================================
CREATE TABLE pagos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  tipo_pago tipo_pago NOT NULL,
  monto DECIMAL(12,2) NOT NULL CHECK (monto > 0),
  fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
  periodo VARCHAR(7) NOT NULL, -- YYYY-MM
  nro_comprobante TEXT,
  registrado_por UUID REFERENCES profiles(id),
  comprobante_url TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (socio_id, tipo_pago, periodo) -- evita duplicados por período
);
CREATE INDEX idx_pagos_socio ON pagos(socio_id);
CREATE INDEX idx_pagos_fecha ON pagos(fecha_pago);

CREATE TABLE sifen_comprobantes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pago_id UUID REFERENCES pagos(id) ON DELETE SET NULL,
  nro_comprobante TEXT NOT NULL,
  fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
  xml_data TEXT NOT NULL,
  estado TEXT DEFAULT 'generado',
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 4. RRHH / ASISTENCIA (Coop-Empleados)
-- ============================================================
CREATE TABLE turnos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  inicio TIME NOT NULL DEFAULT '08:00',
  fin TIME NOT NULL DEFAULT '17:00',
  tolerancia_minutos INTEGER NOT NULL DEFAULT 10,
  dias_semana TEXT NOT NULL DEFAULT 'Lunes a Viernes',
  sede TEXT NOT NULL DEFAULT 'Sede Central',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE empleados (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID REFERENCES socios(id) ON DELETE SET NULL,
  codigo TEXT UNIQUE NOT NULL,
  ci TEXT,
  nombre TEXT NOT NULL,
  email TEXT,
  telefono TEXT,
  departamento TEXT NOT NULL DEFAULT 'Operaciones',
  rol TEXT NOT NULL DEFAULT 'Colaborador',
  turno_id UUID REFERENCES turnos(id) ON DELETE SET NULL,
  estado TEXT NOT NULL DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Inactivo')),
  fecha_ingreso DATE NOT NULL DEFAULT CURRENT_DATE,
  avatar_url TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE asistencia (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empleado_id UUID NOT NULL REFERENCES empleados(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  check_in TIME,
  check_out TIME,
  estado estado_asistencia NOT NULL DEFAULT 'Presente',
  metodo TEXT NOT NULL DEFAULT 'Manual' CHECK (metodo IN ('Manual', 'QR Móvil', 'Sistema')),
  audit_note TEXT,
  late_minutes INTEGER,
  actualizado_en TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (empleado_id, fecha)
);
CREATE INDEX idx_asistencia_fecha ON asistencia(fecha);

CREATE TABLE solicitudes_permiso (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empleado_id UUID NOT NULL REFERENCES empleados(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  motivo TEXT,
  estado TEXT NOT NULL DEFAULT 'Pendiente' CHECK (estado IN ('Pendiente', 'Aprobada', 'Rechazada')),
  revisado_por TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE qr_terminales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  ubicacion TEXT,
  token TEXT UNIQUE NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  geofence_metros INTEGER DEFAULT 80,
  server_validation BOOLEAN DEFAULT TRUE,
  last_rotated_at TIMESTAMPTZ DEFAULT NOW(),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 5. CONTABILIDAD FISCAL (Arandu)
-- ============================================================
CREATE TABLE contribuyentes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ruc TEXT NOT NULL,
  razon_social TEXT NOT NULL,
  nombre_fantasia TEXT,
  tipo_persona tipo_persona DEFAULT 'JURIDICA',
  telefono TEXT,
  email TEXT,
  actividad TEXT NOT NULL,
  direccion TEXT,
  ejercicio_fiscal INTEGER DEFAULT EXTRACT(YEAR FROM NOW()),
  sucursal_principal TEXT,
  saldo_favor_inicial DECIMAL(14,2) DEFAULT 0,
  estado TEXT DEFAULT 'Activo',
  created_by UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (ruc, razon_social)
);

CREATE TABLE sucursales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  nombre TEXT,
  direccion TEXT,
  telefono TEXT,
  es_principal BOOLEAN DEFAULT FALSE,
  estado TEXT DEFAULT 'Activo'
);

CREATE TABLE ejercicios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  anio INTEGER NOT NULL,
  fecha_apertura DATE NOT NULL,
  fecha_cierre DATE NOT NULL,
  cerrado BOOLEAN DEFAULT FALSE
);

CREATE TABLE timbrados (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  tipo_documento TEXT,
  fecha_vigencia DATE NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  numero_inicio TEXT,
  numero_fin TEXT,
  estado TEXT DEFAULT 'Activo'
);

CREATE TABLE compras (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  factura TEXT NOT NULL,
  serie TEXT,
  timbrado TEXT,
  cdc TEXT,
  vencimiento DATE,
  proveedor TEXT NOT NULL,
  ruc TEXT NOT NULL,
  condicion TEXT,
  moneda TEXT DEFAULT 'GS',
  tipo_cambio DECIMAL(12,4),
  gravado_10 DECIMAL(14,2) DEFAULT 0,
  gravado_5 DECIMAL(14,2) DEFAULT 0,
  exentas DECIMAL(14,2) DEFAULT 0,
  iva10 DECIMAL(14,2) DEFAULT 0,
  iva5 DECIMAL(14,2) DEFAULT 0,
  total DECIMAL(14,2) DEFAULT 0,
  observacion TEXT,
  created_by UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_compras_contrib_fecha ON compras(contribuyente_id, fecha);

CREATE TABLE ventas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  factura TEXT NOT NULL,
  serie TEXT,
  timbrado TEXT,
  cdc TEXT,
  vencimiento DATE,
  cliente TEXT NOT NULL,
  ruc TEXT NOT NULL,
  condicion TEXT,
  moneda TEXT DEFAULT 'GS',
  tipo_cambio DECIMAL(12,4),
  gravado_10 DECIMAL(14,2) DEFAULT 0,
  gravado_5 DECIMAL(14,2) DEFAULT 0,
  exentas DECIMAL(14,2) DEFAULT 0,
  iva10 DECIMAL(14,2) DEFAULT 0,
  iva5 DECIMAL(14,2) DEFAULT 0,
  retencion_iva DECIMAL(14,2) DEFAULT 0,
  total DECIMAL(14,2) DEFAULT 0,
  f145_aplica BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_ventas_contrib_fecha ON ventas(contribuyente_id, fecha);

CREATE TABLE cuentas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'EGRESO')),
  nivel INTEGER DEFAULT 1,
  imputable BOOLEAN DEFAULT TRUE
);

CREATE TABLE asientos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  ejercicio_id UUID REFERENCES ejercicios(id) ON DELETE SET NULL,
  numero INTEGER NOT NULL,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  descripcion TEXT,
  created_by UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE asiento_detalles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  asiento_id UUID NOT NULL REFERENCES asientos(id) ON DELETE CASCADE,
  cuenta_id UUID NOT NULL REFERENCES cuentas(id) ON DELETE RESTRICT,
  debe DECIMAL(14,2) DEFAULT 0,
  haber DECIMAL(14,2) DEFAULT 0
);

CREATE TABLE retenciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL,
  proveedor_cliente TEXT NOT NULL,
  ruc TEXT NOT NULL,
  porcentaje DECIMAL(5,2),
  base_imponible DECIMAL(14,2),
  monto_retenido DECIMAL(14,2)
);

CREATE TABLE recibos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('INGRESO', 'EGRESO')),
  cliente_proveedor TEXT NOT NULL,
  ruc TEXT NOT NULL,
  monto_total DECIMAL(14,2) DEFAULT 0,
  condicion TEXT,
  observacion TEXT
);

CREATE TABLE activos_fijos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  fecha_adquisicion DATE NOT NULL,
  valor_costo DECIMAL(14,2) DEFAULT 0,
  vida_util_anios INTEGER DEFAULT 5,
  porcentaje_anual DECIMAL(5,2),
  valor_residual DECIMAL(14,2) DEFAULT 0
);

CREATE TABLE calendario_eventos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  fecha DATE NOT NULL,
  tipo TEXT NOT NULL,
  notificar_dias_antes INTEGER DEFAULT 3
);

CREATE TABLE f120_saldos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contribuyente_id UUID NOT NULL REFERENCES contribuyentes(id) ON DELETE CASCADE,
  anio INTEGER NOT NULL,
  mes INTEGER NOT NULL CHECK (mes BETWEEN 1 AND 12),
  c47 DECIMAL(14,2) DEFAULT 0,
  c54 DECIMAL(14,2) DEFAULT 0,
  saldo_favor_inicial DECIMAL(14,2) DEFAULT 0,
  data JSONB,
  created_by UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (contribuyente_id, anio, mes)
);

-- ============================================================
-- 6. PROYECTOS AGRÍCOLAS / INVENTARIO (Twencoop)
-- ============================================================
CREATE TABLE proyectos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  descripcion TEXT,
  activo BOOLEAN DEFAULT TRUE,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE socios_proyectos (
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE CASCADE,
  proyecto_id UUID NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  hectareas DECIMAL(10,2),
  plantas_entregadas INTEGER,
  fecha_estimada_cosecha DATE,
  tecnico_asignado UUID REFERENCES profiles(id),
  estado_cultivo estado_cultivo DEFAULT 'siembra',
  PRIMARY KEY (socio_id, proyecto_id)
);

CREATE TABLE contratos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  numero TEXT UNIQUE NOT NULL,
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  proyecto_id UUID NOT NULL REFERENCES proyectos(id) ON DELETE RESTRICT,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  campania TEXT,
  estado estado_contrato DEFAULT 'borrador',
  pdf_url TEXT,
  fecha_firma TIMESTAMPTZ,
  fecha_vencimiento DATE,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE proveedores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  ruc TEXT,
  telefono TEXT,
  direccion TEXT,
  tipo_insumo tipo_insumo,
  activo BOOLEAN DEFAULT TRUE,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE categorias_producto (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  tipo tipo_insumo NOT NULL
);

CREATE TABLE productos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  marca TEXT,
  categoria_id UUID REFERENCES categorias_producto(id) ON DELETE SET NULL,
  unidad TEXT NOT NULL,
  lote TEXT,
  fecha_vencimiento DATE,
  costo_unitario DECIMAL(12,2) DEFAULT 0,
  proveedor_id UUID REFERENCES proveedores(id) ON DELETE SET NULL,
  stock_actual DECIMAL(12,2) DEFAULT 0,
  stock_minimo DECIMAL(12,2) DEFAULT 0,
  ubicacion TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE almacenes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre TEXT NOT NULL,
  ubicacion TEXT,
  activo BOOLEAN DEFAULT TRUE
);

CREATE TABLE movimientos_inventario (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  almacen_id UUID REFERENCES almacenes(id) ON DELETE SET NULL,
  tipo_movimiento TEXT NOT NULL CHECK (tipo_movimiento IN ('entrada', 'salida', 'ajuste', 'transferencia')),
  cantidad DECIMAL(12,2) NOT NULL,
  costo_unitario DECIMAL(12,2),
  referencia_tipo TEXT,
  referencia_id UUID,
  observaciones TEXT,
  usuario_id UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE entregas_insumos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  contrato_id UUID REFERENCES contratos(id) ON DELETE SET NULL,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  tipo_financiamiento tipo_financiamiento DEFAULT 'contado',
  recibo_url TEXT,
  firma_url TEXT,
  tecnico_id UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE entrega_detalles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entrega_id UUID NOT NULL REFERENCES entregas_insumos(id) ON DELETE CASCADE,
  producto_id UUID NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad DECIMAL(12,2) NOT NULL,
  costo_unitario DECIMAL(12,2),
  subtotal DECIMAL(12,2)
);

CREATE TABLE financiamientos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entrega_id UUID REFERENCES entregas_insumos(id) ON DELETE SET NULL,
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  monto_total DECIMAL(12,2) NOT NULL,
  interes DECIMAL(5,2) DEFAULT 0,
  saldo_pendiente DECIMAL(12,2) NOT NULL DEFAULT 0,
  fecha_vencimiento DATE,
  estado estado_deuda DEFAULT 'pendiente',
  creado_en TIMESTAMPTZ DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE pagares (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  numero TEXT UNIQUE NOT NULL,
  financiamiento_id UUID REFERENCES financiamientos(id) ON DELETE SET NULL,
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  monto DECIMAL(12,2) NOT NULL,
  saldo DECIMAL(12,2) NOT NULL DEFAULT 0,
  fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_vencimiento DATE,
  pdf_url TEXT,
  estado estado_deuda DEFAULT 'pendiente',
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE visitas_tecnicas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tecnico_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  estado_cultivo estado_cultivo,
  altura_planta DECIMAL(5,2),
  floracion BOOLEAN DEFAULT FALSE,
  fructificacion BOOLEAN DEFAULT FALSE,
  plagas TEXT,
  enfermedades TEXT,
  observaciones TEXT,
  recomendaciones TEXT,
  fotos_url TEXT[],
  latitud DECIMAL(10,7),
  longitud DECIMAL(10,7),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE cosechas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  contrato_id UUID REFERENCES contratos(id) ON DELETE SET NULL,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  kg_entregados DECIMAL(10,2) NOT NULL,
  calidad TEXT,
  humedad DECIMAL(5,2),
  precio_kg DECIMAL(10,2) NOT NULL DEFAULT 7500,
  total_bruto DECIMAL(12,2) NOT NULL,
  observaciones TEXT,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE liquidaciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
  cosecha_id UUID REFERENCES cosechas(id) ON DELETE SET NULL,
  total_produccion DECIMAL(12,2) NOT NULL,
  total_deuda DECIMAL(12,2) DEFAULT 0,
  total_pagar DECIMAL(12,2) NOT NULL,
  descuento_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0,
  descuento_importe DECIMAL(12,2) NOT NULL DEFAULT 0,
  produccion_neta DECIMAL(12,2) NOT NULL DEFAULT 0,
  deuda_anterior DECIMAL(12,2) NOT NULL DEFAULT 0,
  porcentaje_amortizacion DECIMAL(5,2) NOT NULL DEFAULT 0,
  importe_amortizado DECIMAL(12,2) NOT NULL DEFAULT 0,
  importe_recibido DECIMAL(12,2) NOT NULL DEFAULT 0,
  pagada BOOLEAN DEFAULT FALSE,
  fecha_pago TIMESTAMPTZ,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE amortizaciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE CASCADE,
  liquidacion_id UUID NOT NULL REFERENCES liquidaciones(id) ON DELETE CASCADE,
  kg_entregados DECIMAL(10,2) NOT NULL,
  precio_kg DECIMAL(10,2) NOT NULL,
  produccion_bruta DECIMAL(12,2) NOT NULL,
  descuento_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0,
  descuento_importe DECIMAL(12,2) NOT NULL DEFAULT 0,
  produccion_neta DECIMAL(12,2) NOT NULL,
  deuda_anterior DECIMAL(12,2) NOT NULL,
  porcentaje_amortizacion DECIMAL(5,2) NOT NULL DEFAULT 0,
  importe_amortizado DECIMAL(12,2) NOT NULL DEFAULT 0,
  importe_recibido DECIMAL(12,2) NOT NULL DEFAULT 0,
  deuda_restante DECIMAL(12,2) NOT NULL DEFAULT 0,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE movimientos_caja (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso', 'egreso', 'transferencia')),
  monto DECIMAL(12,2) NOT NULL,
  concepto TEXT,
  referencia_tipo TEXT,
  referencia_id UUID,
  usuario_id UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ordenes_compra (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  numero TEXT UNIQUE NOT NULL,
  proveedor_id UUID REFERENCES proveedores(id) ON DELETE RESTRICT,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  estado TEXT DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'recibida', 'cancelada')),
  total DECIMAL(12,2),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE orden_compra_detalles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  orden_id UUID NOT NULL REFERENCES ordenes_compra(id) ON DELETE CASCADE,
  producto_id UUID REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad DECIMAL(12,2) NOT NULL,
  costo_unitario DECIMAL(12,2),
  subtotal DECIMAL(12,2)
);

-- ============================================================
-- 7. AUDITORÍA Y OCR
-- ============================================================
CREATE TABLE actividad (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id),
  user_nombre TEXT,
  accion TEXT NOT NULL,
  detalles TEXT,
  entidad TEXT NOT NULL,
  creado_en TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_actividad_fecha ON actividad(creado_en DESC);

CREATE TABLE ocr_documentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tipo_documento TEXT,
  recurso_destino TEXT,
  datos JSONB,
  creado_por UUID REFERENCES profiles(id),
  creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 8. TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_socios_updated BEFORE UPDATE ON socios FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_empleados_updated BEFORE UPDATE ON empleados FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_financiamientos_updated BEFORE UPDATE ON financiamientos FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Crear perfil automáticamente al registrarse
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, nombre)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'nombre', SPLIT_PART(NEW.email, '@', 1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
