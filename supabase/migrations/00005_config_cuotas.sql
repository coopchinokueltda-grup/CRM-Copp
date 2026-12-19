-- ============================================================
-- CoopCRM · Configuración de cuotas y logo (CoopGest)
-- ============================================================

ALTER TABLE config ADD COLUMN IF NOT EXISTS cuota_mensual DECIMAL(12,2) NOT NULL DEFAULT 10000;
ALTER TABLE config ADD COLUMN IF NOT EXISTS cuota_solidaridad DECIMAL(12,2) NOT NULL DEFAULT 5000;
ALTER TABLE config ADD COLUMN IF NOT EXISTS logo_url TEXT;
