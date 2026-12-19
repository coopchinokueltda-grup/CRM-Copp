-- ============================================================
-- CoopCRM · Políticas RLS
-- Acceso autenticado para operación interna de la cooperativa
-- ============================================================

DO $$
DECLARE
  t TEXT;
  tablas TEXT[] := ARRAY[
    'profiles','config','socios','pagos','sifen_comprobantes','turnos','empleados',
    'asistencia','solicitudes_permiso','qr_terminales','contribuyentes','sucursales',
    'ejercicios','timbrados','compras','ventas','cuentas','asientos','asiento_detalles',
    'retenciones','recibos','activos_fijos','calendario_eventos','f120_saldos',
    'proyectos','socios_proyectos','contratos','proveedores','categorias_producto',
    'productos','almacenes','movimientos_inventario','entregas_insumos','entrega_detalles',
    'financiamientos','pagares','visitas_tecnicas','cosechas','liquidaciones',
    'amortizaciones','movimientos_caja','ordenes_compra','orden_compra_detalles',
    'actividad','ocr_documentos'
  ];
BEGIN
  FOREACH t IN ARRAY tablas LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY "acceso_autenticado_select" ON %I FOR SELECT TO authenticated USING (true)', t
    );
    EXECUTE format(
      'CREATE POLICY "acceso_autenticado_insert" ON %I FOR INSERT TO authenticated WITH CHECK (true)', t
    );
    EXECUTE format(
      'CREATE POLICY "acceso_autenticado_update" ON %I FOR UPDATE TO authenticated USING (true) WITH CHECK (true)', t
    );
    EXECUTE format(
      'CREATE POLICY "acceso_autenticado_delete" ON %I FOR DELETE TO authenticated USING (true)', t
    );
  END LOOP;
END $$;
