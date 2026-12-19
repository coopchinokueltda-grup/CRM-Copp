-- ============================================================
-- CoopCRM · Funciones de negocio
-- ============================================================

-- ── Registrar pago con validación de duplicados y comprobante ──
CREATE OR REPLACE FUNCTION registrar_pago(
  p_socio_id UUID,
  p_tipo_pago tipo_pago,
  p_monto DECIMAL(12,2),
  p_fecha_pago DATE,
  p_periodo VARCHAR(7),
  p_registrado_por UUID DEFAULT NULL,
  p_nro_comprobante TEXT DEFAULT NULL
) RETURNS pagos AS $$
DECLARE
  v_pago pagos;
  v_existe INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_existe FROM pagos
  WHERE socio_id = p_socio_id AND tipo_pago = p_tipo_pago AND periodo = p_periodo;

  IF v_existe > 0 THEN
    RAISE EXCEPTION 'Ya existe un pago de tipo % para el período % de este socio', p_tipo_pago, p_periodo;
  END IF;

  INSERT INTO pagos (socio_id, tipo_pago, monto, fecha_pago, periodo, registrado_por, nro_comprobante)
  VALUES (p_socio_id, p_tipo_pago, p_monto, p_fecha_pago, p_periodo, p_registrado_por, p_nro_comprobante)
  RETURNING * INTO v_pago;

  RETURN v_pago;
END;
$$ LANGUAGE plpgsql;

-- ── Descontar stock con validación ──
CREATE OR REPLACE FUNCTION descontar_stock(p_producto_id UUID, p_cantidad DECIMAL)
RETURNS VOID AS $$
BEGIN
  UPDATE productos SET stock_actual = stock_actual - p_cantidad
  WHERE id = p_producto_id AND stock_actual >= p_cantidad;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock insuficiente para el producto %', p_producto_id;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ── Cálculo de liquidación con amortización de deuda ──
CREATE OR REPLACE FUNCTION calcular_liquidacion(
  p_socio_id UUID,
  p_cosecha_id UUID,
  p_descuento_porcentaje DECIMAL(5,2),
  p_porcentaje_amortizacion DECIMAL(5,2)
) RETURNS TABLE (
  total_bruto DECIMAL(12,2),
  descuento_importe DECIMAL(12,2),
  produccion_neta DECIMAL(12,2),
  deuda_anterior DECIMAL(12,2),
  importe_amortizado DECIMAL(12,2),
  importe_recibido DECIMAL(12,2),
  deuda_restante DECIMAL(12,2)
) AS $$
DECLARE
  v_total_bruto DECIMAL(12,2);
  v_deuda_anterior DECIMAL(12,2);
  v_descuento_importe DECIMAL(12,2);
  v_produccion_neta DECIMAL(12,2);
  v_importe_amortizado DECIMAL(12,2);
  v_importe_recibido DECIMAL(12,2);
  v_deuda_restante DECIMAL(12,2);
BEGIN
  SELECT c.total_bruto INTO v_total_bruto FROM cosechas c WHERE c.id = p_cosecha_id;

  IF v_total_bruto IS NULL THEN
    RAISE EXCEPTION 'La cosecha % no existe', p_cosecha_id;
  END IF;

  SELECT COALESCE(SUM(f.saldo_pendiente), 0) INTO v_deuda_anterior
  FROM financiamientos f
  WHERE f.socio_id = p_socio_id AND f.estado IN ('pendiente', 'vencida');

  v_descuento_importe := v_total_bruto * p_descuento_porcentaje / 100;
  v_produccion_neta := v_total_bruto - v_descuento_importe;
  v_importe_amortizado := LEAST(v_produccion_neta * p_porcentaje_amortizacion / 100, v_deuda_anterior);
  v_importe_recibido := v_produccion_neta - v_importe_amortizado;
  v_deuda_restante := v_deuda_anterior - v_importe_amortizado;

  RETURN QUERY SELECT
    v_total_bruto, v_descuento_importe, v_produccion_neta,
    v_deuda_anterior, v_importe_amortizado, v_importe_recibido, v_deuda_restante;
END;
$$ LANGUAGE plpgsql;

-- ── Registrar liquidación completa y amortizar deuda ──
CREATE OR REPLACE FUNCTION registrar_liquidacion(
  p_socio_id UUID,
  p_cosecha_id UUID,
  p_descuento_porcentaje DECIMAL(5,2),
  p_porcentaje_amortizacion DECIMAL(5,2)
) RETURNS UUID AS $$
DECLARE
  v_liquidacion_id UUID;
  v_resultado RECORD;
  v_total_bruto DECIMAL(12,2);
  v_fin RECORD;
  v_restante DECIMAL(12,2);
BEGIN
  SELECT total_bruto INTO v_total_bruto FROM cosechas WHERE id = p_cosecha_id;
  IF v_total_bruto IS NULL THEN
    RAISE EXCEPTION 'La cosecha % no existe', p_cosecha_id;
  END IF;

  SELECT * INTO v_resultado
  FROM calcular_liquidacion(p_socio_id, p_cosecha_id, p_descuento_porcentaje, p_porcentaje_amortizacion);

  INSERT INTO liquidaciones (
    socio_id, cosecha_id, total_produccion, total_deuda, total_pagar,
    descuento_porcentaje, descuento_importe, produccion_neta, deuda_anterior,
    porcentaje_amortizacion, importe_amortizado, importe_recibido, pagada
  ) VALUES (
    p_socio_id, p_cosecha_id, v_total_bruto, v_resultado.deuda_anterior, v_resultado.importe_recibido,
    p_descuento_porcentaje, v_resultado.descuento_importe, v_resultado.produccion_neta, v_resultado.deuda_anterior,
    p_porcentaje_amortizacion, v_resultado.importe_amortizado, v_resultado.importe_recibido, FALSE
  ) RETURNING id INTO v_liquidacion_id;

  INSERT INTO amortizaciones (
    socio_id, liquidacion_id, kg_entregados, precio_kg, produccion_bruta,
    descuento_porcentaje, descuento_importe, produccion_neta, deuda_anterior,
    porcentaje_amortizacion, importe_amortizado, importe_recibido, deuda_restante
  ) VALUES (
    p_socio_id, v_liquidacion_id,
    (SELECT kg_entregados FROM cosechas WHERE id = p_cosecha_id),
    (SELECT precio_kg FROM cosechas WHERE id = p_cosecha_id),
    v_total_bruto, p_descuento_porcentaje, v_resultado.descuento_importe,
    v_resultado.produccion_neta, v_resultado.deuda_anterior, p_porcentaje_amortizacion,
    v_resultado.importe_amortizado, v_resultado.importe_recibido, v_resultado.deuda_restante
  );

  -- Amortizar financiamientos pendientes en orden de antigüedad,
  -- distribuyendo el importe amortizado entre todas las deudas abiertas.
  v_restante := v_resultado.importe_amortizado;
  FOR v_fin IN
    SELECT id, saldo_pendiente FROM financiamientos
    WHERE socio_id = p_socio_id AND estado IN ('pendiente', 'vencida')
    ORDER BY creado_en ASC
    FOR UPDATE
  LOOP
    EXIT WHEN v_restante <= 0;
    IF v_fin.saldo_pendiente <= v_restante THEN
      UPDATE financiamientos
      SET saldo_pendiente = 0, estado = 'pagada'
      WHERE id = v_fin.id;
      v_restante := v_restante - v_fin.saldo_pendiente;
    ELSE
      UPDATE financiamientos
      SET saldo_pendiente = saldo_pendiente - v_restante,
          estado = CASE WHEN estado = 'vencida' THEN 'pendiente'::estado_deuda ELSE estado END
      WHERE id = v_fin.id;
      v_restante := 0;
    END IF;
  END LOOP;

  RETURN v_liquidacion_id;
END;
$$ LANGUAGE plpgsql;

-- ── Historial de amortizaciones por socio ──
CREATE OR REPLACE FUNCTION historial_amortizaciones_socio(p_socio_id UUID)
RETURNS TABLE (
  id UUID, fecha_liquidacion TIMESTAMPTZ, kg_entregados DECIMAL, precio_kg DECIMAL,
  produccion_bruta DECIMAL, descuento_porcentaje DECIMAL, descuento_importe DECIMAL,
  produccion_neta DECIMAL, deuda_anterior DECIMAL, porcentaje_amortizacion DECIMAL,
  importe_amortizado DECIMAL, importe_recibido DECIMAL, deuda_restante DECIMAL,
  socio_nombre TEXT, liquidacion_pagada BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT a.id, l.creado_en, a.kg_entregados, a.precio_kg, a.produccion_bruta,
    a.descuento_porcentaje, a.descuento_importe, a.produccion_neta, a.deuda_anterior,
    a.porcentaje_amortizacion, a.importe_amortizado, a.importe_recibido, a.deuda_restante,
    s.nombre_completo, l.pagada
  FROM amortizaciones a
  JOIN liquidaciones l ON a.liquidacion_id = l.id
  JOIN socios s ON a.socio_id = s.id
  WHERE a.socio_id = p_socio_id
  ORDER BY l.creado_en DESC;
END;
$$ LANGUAGE plpgsql;
