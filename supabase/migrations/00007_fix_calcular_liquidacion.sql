-- ============================================================
-- CoopCRM · Corrige ambigüedad en calcular_liquidacion
-- Error: column reference "total_bruto" is ambiguous
-- Causa: el parámetro OUT total_bruto de RETURNS TABLE choca con cosechas.total_bruto
-- ============================================================

CREATE OR REPLACE FUNCTION public.calcular_liquidacion(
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
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_total_bruto DECIMAL(12,2);
  v_deuda_anterior DECIMAL(12,2);
  v_descuento_importe DECIMAL(12,2);
  v_produccion_neta DECIMAL(12,2);
  v_importe_amortizado DECIMAL(12,2);
  v_importe_recibido DECIMAL(12,2);
  v_deuda_restante DECIMAL(12,2);
BEGIN
  SELECT c.total_bruto
  INTO v_total_bruto
  FROM public.cosechas c
  WHERE c.id = p_cosecha_id;

  IF v_total_bruto IS NULL THEN
    RAISE EXCEPTION 'La cosecha % no existe', p_cosecha_id;
  END IF;

  SELECT COALESCE(SUM(f.saldo_pendiente), 0)
  INTO v_deuda_anterior
  FROM public.financiamientos f
  WHERE f.socio_id = p_socio_id
    AND f.estado IN ('pendiente', 'vencida');

  v_descuento_importe := v_total_bruto * p_descuento_porcentaje / 100;
  v_produccion_neta := v_total_bruto - v_descuento_importe;
  v_importe_amortizado := LEAST(v_produccion_neta * p_porcentaje_amortizacion / 100, v_deuda_anterior);
  v_importe_recibido := v_produccion_neta - v_importe_amortizado;
  v_deuda_restante := v_deuda_anterior - v_importe_amortizado;

  RETURN QUERY SELECT
    v_total_bruto,
    v_descuento_importe,
    v_produccion_neta,
    v_deuda_anterior,
    v_importe_amortizado,
    v_importe_recibido,
    v_deuda_restante;
END;
$$;

GRANT EXECUTE ON FUNCTION public.calcular_liquidacion(UUID, UUID, DECIMAL, DECIMAL) TO authenticated, service_role;
