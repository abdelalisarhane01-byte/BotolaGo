-- =====================================================================
-- BOTOLA GO — Fix Stats Schema
-- Adds missing columns to player_ratings and creates cached_fixtures
-- Generated: 2026-02-23
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. PLAYER_RATINGS: Add missing columns for gameweek/season filtering
-- =====================================================================
ALTER TABLE player_ratings ADD COLUMN IF NOT EXISTS gameweek INTEGER;
ALTER TABLE player_ratings ADD COLUMN IF NOT EXISTS season_id INTEGER;
ALTER TABLE player_ratings ADD COLUMN IF NOT EXISTS fixture_id INTEGER;

-- Index for efficient per-gameweek queries (Ratings & TOTW screens)
CREATE INDEX IF NOT EXISTS idx_player_ratings_gameweek ON player_ratings(gameweek);
CREATE INDEX IF NOT EXISTS idx_player_ratings_season ON player_ratings(season_id);
CREATE INDEX IF NOT EXISTS idx_player_ratings_fixture ON player_ratings(fixture_id);

-- Update existing rows: copy match_id to fixture_id where null
UPDATE player_ratings SET fixture_id = match_id WHERE fixture_id IS NULL AND match_id IS NOT NULL;

-- =====================================================================
-- 2. CACHED_FIXTURES: Store fixture context for MOTM screen
-- =====================================================================
CREATE TABLE IF NOT EXISTS cached_fixtures (
  fixture_id INTEGER PRIMARY KEY,
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  home_score INTEGER DEFAULT 0,
  away_score INTEGER DEFAULT 0,
  round INTEGER,
  season_id INTEGER,
  starting_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE cached_fixtures ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Cached fixtures publicly readable' AND tablename = 'cached_fixtures') THEN
    CREATE POLICY "Cached fixtures publicly readable" ON cached_fixtures FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Cached fixtures insertable' AND tablename = 'cached_fixtures') THEN
    CREATE POLICY "Cached fixtures insertable" ON cached_fixtures FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Cached fixtures updatable' AND tablename = 'cached_fixtures') THEN
    CREATE POLICY "Cached fixtures updatable" ON cached_fixtures FOR UPDATE USING (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cached_fixtures_round ON cached_fixtures(round);
CREATE INDEX IF NOT EXISTS idx_cached_fixtures_season ON cached_fixtures(season_id);

COMMIT;
