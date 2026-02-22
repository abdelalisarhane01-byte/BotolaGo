-- Fantasy System Migration: Add missing columns needed by the app
-- Run this in Supabase Dashboard > SQL Editor

-- ============ FANTASY_TEAMS: Add missing columns ============
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS manager_name TEXT;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS gw_points INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS current_gameweek INTEGER DEFAULT 1;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS wildcard_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS free_hit_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS bench_boost_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS triple_captain_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS active_chip TEXT;

-- ============ FANTASY_TRANSFERS: Add missing columns ============
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS player_out_name TEXT;
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS player_in_name TEXT;
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS cost INTEGER DEFAULT 0;
