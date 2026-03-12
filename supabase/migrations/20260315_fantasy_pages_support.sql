-- Migration: Fantasy Pages Support
-- Adds player_price_history table, extends fantasy_gameweek_history, and updates RLS

-- ─── New table: player_price_history ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS player_price_history (
  id SERIAL PRIMARY KEY,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  price REAL NOT NULL,
  gameweek INTEGER NOT NULL,
  season_id INTEGER NOT NULL DEFAULT 26027,
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(player_id, gameweek, season_id)
);

CREATE INDEX IF NOT EXISTS idx_player_price_history_lookup
  ON player_price_history(player_id, season_id);

ALTER TABLE player_price_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Player price history publicly readable"
  ON player_price_history FOR SELECT USING (true);

CREATE POLICY "Service role can manage price history"
  ON player_price_history FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ─── Extend fantasy_gameweek_history ─────────────────────────────────────────
ALTER TABLE fantasy_gameweek_history
  ADD COLUMN IF NOT EXISTS vice_captain_id INTEGER,
  ADD COLUMN IF NOT EXISTS formation TEXT,
  ADD COLUMN IF NOT EXISTS transfers_made INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bench_points INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overall_rank INTEGER;

-- ─── Make fantasy_gameweek_history publicly readable (for Head-to-Head) ──────
-- Drop the old restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view own gw history" ON fantasy_gameweek_history;

-- Replace with public read (team snapshots are not sensitive)
CREATE POLICY "GW history publicly readable"
  ON fantasy_gameweek_history FOR SELECT USING (true);

-- Keep the insert policy (users can only insert their own)
-- "Users can insert own gw history" already exists

-- Admin read policy from admin_dashboard migration is also kept
