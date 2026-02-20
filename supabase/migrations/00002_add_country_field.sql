-- ============================================
-- ADD COUNTRY FIELD TO OPPORTUNITIES
-- ============================================

-- Add country column
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS country VARCHAR(2) DEFAULT 'US';

-- Create index for country filtering
CREATE INDEX IF NOT EXISTS idx_opportunities_country ON opportunities(country);

-- Update the source check constraint to include Chile sources
ALTER TABLE opportunities DROP CONSTRAINT IF EXISTS opportunities_source_check;
ALTER TABLE opportunities ADD CONSTRAINT opportunities_source_check
  CHECK (source IN ('sam_gov', 'grants_gov', 'usaspending', 'sba_subnet', 'mercadopublico_cl'));

-- Update the place_of_performance_state to allow longer codes (for international)
ALTER TABLE opportunities ALTER COLUMN place_of_performance_state TYPE VARCHAR(10);
