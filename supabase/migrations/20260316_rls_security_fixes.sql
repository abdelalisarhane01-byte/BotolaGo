-- Migration: RLS Security Fixes
-- Adds missing RLS to player_ratings and quiz_scores tables
-- Restricts process-gameweek Edge Function to admin/service-role only

-- ─── Enable RLS on player_ratings ───────────────────────────────────────────
ALTER TABLE player_ratings ENABLE ROW LEVEL SECURITY;

-- Public read (reference data)
CREATE POLICY "Player ratings publicly readable"
  ON player_ratings FOR SELECT USING (true);

-- Only service role can write (populated by backend pipelines)
CREATE POLICY "Service role can manage player ratings"
  ON player_ratings FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ─── Enable RLS on quiz_scores ──────────────────────────────────────────────
ALTER TABLE quiz_scores ENABLE ROW LEVEL SECURITY;

-- Users can read their own quiz scores
CREATE POLICY "Users can view own quiz scores"
  ON quiz_scores FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own quiz scores
CREATE POLICY "Users can insert own quiz scores"
  ON quiz_scores FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Service role has full access (for admin operations)
CREATE POLICY "Service role can manage quiz scores"
  ON quiz_scores FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
