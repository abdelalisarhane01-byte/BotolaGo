-- =====================================================================
-- BOTOLA GO — Scoring Engine Tables
-- Migration: 20260312
-- Creates: scoring_rules, score_calculation_log, player_gameweek_points
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. SCORING_RULES: Configurable point values per season
-- =====================================================================
CREATE TABLE IF NOT EXISTS scoring_rules (
  id SERIAL PRIMARY KEY,
  season_id INTEGER NOT NULL,
  rule_key TEXT NOT NULL,
  position TEXT,
  points INTEGER NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(season_id, rule_key, position)
);

ALTER TABLE scoring_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Scoring rules publicly readable" ON scoring_rules
  FOR SELECT USING (true);
CREATE POLICY "Scoring rules service writable" ON scoring_rules
  FOR ALL USING (true);

-- =====================================================================
-- 2. SCORE_CALCULATION_LOG: Audit trail for every player score
-- =====================================================================
CREATE TABLE IF NOT EXISTS score_calculation_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gameweek INTEGER NOT NULL,
  season_id INTEGER NOT NULL,
  fixture_id INTEGER NOT NULL,
  player_id INTEGER NOT NULL,
  position TEXT NOT NULL,
  raw_stats JSONB NOT NULL,
  points_breakdown JSONB NOT NULL,
  total_points INTEGER NOT NULL,
  bonus_points INTEGER DEFAULT 0,
  calculated_at TIMESTAMPTZ DEFAULT NOW(),
  engine_version TEXT NOT NULL DEFAULT '2.0',
  UNIQUE(gameweek, season_id, fixture_id, player_id)
);

ALTER TABLE score_calculation_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Score logs publicly readable" ON score_calculation_log
  FOR SELECT USING (true);
CREATE POLICY "Score logs service writable" ON score_calculation_log
  FOR ALL USING (true);

CREATE INDEX idx_score_log_gw ON score_calculation_log(gameweek, season_id);
CREATE INDEX idx_score_log_player ON score_calculation_log(player_id, season_id);
CREATE INDEX idx_score_log_fixture ON score_calculation_log(fixture_id);

-- =====================================================================
-- 3. PLAYER_GAMEWEEK_POINTS: Aggregated per-player per-GW points
-- =====================================================================
CREATE TABLE IF NOT EXISTS player_gameweek_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id INTEGER NOT NULL,
  gameweek INTEGER NOT NULL,
  season_id INTEGER NOT NULL,
  fixture_id INTEGER NOT NULL,
  total_points INTEGER NOT NULL DEFAULT 0,
  bonus_points INTEGER DEFAULT 0,
  minutes_played INTEGER DEFAULT 0,
  points_breakdown JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(player_id, gameweek, season_id)
);

ALTER TABLE player_gameweek_points ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Player GW points publicly readable" ON player_gameweek_points
  FOR SELECT USING (true);
CREATE POLICY "Player GW points service writable" ON player_gameweek_points
  FOR ALL USING (true);

CREATE INDEX idx_pgp_player ON player_gameweek_points(player_id, season_id);
CREATE INDEX idx_pgp_gameweek ON player_gameweek_points(gameweek, season_id);

-- =====================================================================
-- 4. SEED SCORING RULES for season 26027 (FPL standard)
-- =====================================================================
INSERT INTO scoring_rules (season_id, rule_key, position, points, description) VALUES
  -- Appearance
  (26027, 'MINUTES_60_PLUS', NULL, 2, 'Playing 60+ minutes'),
  (26027, 'MINUTES_1_TO_59', NULL, 1, 'Playing 1-59 minutes'),
  -- Goals (position-dependent)
  (26027, 'GOAL', 'GK', 6, 'Goal scored by goalkeeper'),
  (26027, 'GOAL', 'DEF', 6, 'Goal scored by defender'),
  (26027, 'GOAL', 'MID', 5, 'Goal scored by midfielder'),
  (26027, 'GOAL', 'FWD', 4, 'Goal scored by forward'),
  -- Assists
  (26027, 'ASSIST', NULL, 3, 'Assist'),
  -- Clean sheets (position-dependent)
  (26027, 'CLEAN_SHEET', 'GK', 4, 'Clean sheet for goalkeeper'),
  (26027, 'CLEAN_SHEET', 'DEF', 4, 'Clean sheet for defender'),
  (26027, 'CLEAN_SHEET', 'MID', 1, 'Clean sheet for midfielder'),
  (26027, 'CLEAN_SHEET', 'FWD', 0, 'Clean sheet for forward'),
  -- Saves
  (26027, 'SAVES_PER_3', NULL, 1, 'Every 3 saves by goalkeeper'),
  -- Penalties
  (26027, 'PENALTY_SAVED', NULL, 5, 'Penalty saved'),
  (26027, 'PENALTY_MISSED', NULL, -2, 'Penalty missed'),
  -- Goals conceded
  (26027, 'GOALS_CONCEDED_PER_2', NULL, -1, 'Every 2 goals conceded (GK/DEF, 60+ min)'),
  -- Cards
  (26027, 'YELLOW_CARD', NULL, -1, 'Yellow card'),
  (26027, 'RED_CARD', NULL, -3, 'Red card (including yellow-red)'),
  -- Own goal
  (26027, 'OWN_GOAL', NULL, -2, 'Own goal'),
  -- Bonus (BPS-based)
  (26027, 'BONUS_1ST', NULL, 3, 'Highest BPS in match'),
  (26027, 'BONUS_2ND', NULL, 2, 'Second highest BPS in match'),
  (26027, 'BONUS_3RD', NULL, 1, 'Third highest BPS in match')
ON CONFLICT (season_id, rule_key, position) DO NOTHING;

COMMIT;
