-- ============================================================
-- RLS HARDENING: Restrict public write access to reference tables
-- ============================================================

-- teams: should only be writable by service role (synced from SportMonks)
DROP POLICY IF EXISTS "Teams are publicly writable" ON teams;
CREATE POLICY "Teams service-role writable" ON teams
  FOR ALL USING (auth.role() = 'service_role');

-- players: should only be writable by service role
DROP POLICY IF EXISTS "Players are publicly writable" ON players;
CREATE POLICY "Players service-role writable" ON players
  FOR ALL USING (auth.role() = 'service_role');

-- articles: insert only by service role (scraper edge function)
DROP POLICY IF EXISTS "Articles are publicly insertable" ON articles;
CREATE POLICY "Articles service-role insertable" ON articles
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

-- scoring_rules: already has "service writable" but double-check
DROP POLICY IF EXISTS "Scoring rules service writable" ON scoring_rules;
CREATE POLICY "Scoring rules service-role writable" ON scoring_rules
  FOR ALL USING (auth.role() = 'service_role');

-- score_calculation_log: restrict to service role
DROP POLICY IF EXISTS "Score logs service writable" ON score_calculation_log;
CREATE POLICY "Score logs service-role writable" ON score_calculation_log
  FOR ALL USING (auth.role() = 'service_role');

-- player_gameweek_points: restrict to service role
DROP POLICY IF EXISTS "Player GW points service writable" ON player_gameweek_points;
CREATE POLICY "Player GW points service-role writable" ON player_gameweek_points
  FOR ALL USING (auth.role() = 'service_role');

-- quiz_questions: insert only by service role
DROP POLICY IF EXISTS "Quiz questions insertable" ON quiz_questions;
CREATE POLICY "Quiz questions service-role insertable" ON quiz_questions
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

-- set_piece_takers: writable only by service role
DROP POLICY IF EXISTS "Set piece takers insertable" ON set_piece_takers;
DROP POLICY IF EXISTS "Set piece takers updatable" ON set_piece_takers;
CREATE POLICY "Set piece takers service-role writable" ON set_piece_takers
  FOR ALL USING (auth.role() = 'service_role');

-- cached_fixtures: writable only by service role
DROP POLICY IF EXISTS "Cached fixtures insertable" ON cached_fixtures;
DROP POLICY IF EXISTS "Cached fixtures updatable" ON cached_fixtures;
CREATE POLICY "Cached fixtures service-role writable" ON cached_fixtures
  FOR ALL USING (auth.role() = 'service_role');

-- cache: writable only by service role
DROP POLICY IF EXISTS "Cache is publicly writable" ON cache;
DROP POLICY IF EXISTS "Cache is publicly updatable" ON cache;
CREATE POLICY "Cache service-role writable" ON cache
  FOR INSERT WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Cache service-role updatable" ON cache
  FOR UPDATE USING (auth.role() = 'service_role');

-- ============================================================
-- Add is_admin flag to profiles for future admin operations
-- ============================================================
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;
