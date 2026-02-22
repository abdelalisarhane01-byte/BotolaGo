-- Add power_captain chip type to fantasy_chips constraint
-- Run this in Supabase Dashboard > SQL Editor

-- Drop old constraint and re-add with power_captain
ALTER TABLE fantasy_chips DROP CONSTRAINT IF EXISTS valid_chip_type;
ALTER TABLE fantasy_chips ADD CONSTRAINT valid_chip_type
  CHECK (chip_type IN ('wildcard', 'free_hit', 'bench_boost', 'triple_captain', 'power_captain'));
