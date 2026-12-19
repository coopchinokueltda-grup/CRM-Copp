-- ============================================================
-- CoopCRM · Trigger de stock y secuencia de comprobantes
-- ============================================================

-- Ajusta productos.stock_actual al registrar/eliminar movimientos.
-- entrada: suma cantidad
-- salida: resta cantidad (falla si no alcanza el stock)
-- ajuste: suma cantidad (usar valores negativos para restar)
-- transferencia: no modifica stock
CREATE OR REPLACE FUNCTION aplicar_movimiento_inventario()
RETURNS TRIGGER AS $$
DECLARE
  v_stock DECIMAL(12,2);
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.tipo_movimiento = 'entrada' THEN
      UPDATE productos SET stock_actual = stock_actual + NEW.cantidad WHERE id = NEW.producto_id;
    ELSIF NEW.tipo_movimiento = 'salida' THEN
      SELECT stock_actual INTO v_stock FROM productos WHERE id = NEW.producto_id FOR UPDATE;
      IF v_stock < NEW.cantidad THEN
        RAISE EXCEPTION 'Stock insuficiente para el producto % (disponible: %, solicitado: %)', NEW.producto_id, v_stock, NEW.cantidad;
      END IF;
      UPDATE productos SET stock_actual = stock_actual - NEW.cantidad WHERE id = NEW.producto_id;
    ELSIF NEW.tipo_movimiento = 'ajuste' THEN
      UPDATE productos SET stock_actual = GREATEST(0, stock_actual + NEW.cantidad) WHERE id = NEW.producto_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.tipo_movimiento = 'entrada' THEN
      UPDATE productos SET stock_actual = GREATEST(0, stock_actual - OLD.cantidad) WHERE id = OLD.producto_id;
    ELSIF OLD.tipo_movimiento = 'salida' THEN
      UPDATE productos SET stock_actual = stock_actual + OLD.cantidad WHERE id = OLD.producto_id;
    ELSIF OLD.tipo_movimiento = 'ajuste' THEN
      UPDATE productos SET stock_actual = GREATEST(0, stock_actual - OLD.cantidad) WHERE id = OLD.producto_id;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_movimientos_stock
  AFTER INSERT OR DELETE ON movimientos_inventario
  FOR EACH ROW EXECUTE FUNCTION aplicar_movimiento_inventario();

-- Índices de apoyo para reportes y listados
CREATE INDEX IF NOT EXISTS idx_financiamientos_socio_estado ON financiamientos(socio_id, estado);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_socio ON liquidaciones(socio_id);
CREATE INDEX IF NOT EXISTS idx_cosechas_socio ON cosechas(socio_id);
CREATE INDEX IF NOT EXISTS idx_entregas_socio ON entregas_insumos(socio_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_producto ON movimientos_inventario(producto_id);
CREATE INDEX IF NOT EXISTS idx_asientos_contrib_fecha ON asientos(contribuyente_id, fecha);
CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha);
CREATE INDEX IF NOT EXISTS idx_compras_fecha ON compras(fecha);
