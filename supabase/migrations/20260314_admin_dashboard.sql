-- ============================================================
-- ADMIN DASHBOARD: Schema additions + RLS policies
-- ============================================================

-- Helper function: check if current user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_admin = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ─── New columns on existing tables ─────────────────────────

-- Articles: moderation status
ALTER TABLE articles
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published'
    CHECK (status IN ('draft', 'published', 'rejected')),
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

-- Profiles: block support + email cache for admin search
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS blocked BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email TEXT;

-- Cached fixtures: match status control + transfer lock
ALTER TABLE cached_fixtures
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'scheduled',
  ADD COLUMN IF NOT EXISTS transfer_locked BOOLEAN DEFAULT false;

-- ─── New tables ─────────────────────────────────────────────

-- Admin audit log: tracks all admin write actions
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES auth.users(id),
  action TEXT NOT NULL,
  target_table TEXT,
  target_id TEXT,
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_admin ON admin_audit_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON admin_audit_log(action);

ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Score corrections: manual point overrides with audit trail
CREATE TABLE IF NOT EXISTS score_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id INTEGER NOT NULL REFERENCES players(id),
  gameweek INTEGER NOT NULL,
  season_id INTEGER NOT NULL DEFAULT 26027,
  fixture_id INTEGER,
  original_points INTEGER,
  corrected_points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  corrected_by UUID NOT NULL REFERENCES auth.users(id),
  applied BOOLEAN DEFAULT false,
  applied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_score_corrections_gw ON score_corrections(gameweek, season_id);
CREATE INDEX IF NOT EXISTS idx_score_corrections_player ON score_corrections(player_id);

ALTER TABLE score_corrections ENABLE ROW LEVEL SECURITY;

-- ─── Admin RLS policies ─────────────────────────────────────

-- Full CRUD for admins on reference/config tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'players', 'teams', 'articles', 'scoring_rules',
    'cached_fixtures', 'quiz_questions', 'set_piece_takers',
    'admin_audit_log', 'score_corrections'
  ]) LOOP
    EXECUTE format(
      'CREATE POLICY "Admins full access" ON %I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin())',
      t
    );
  END LOOP;
END $$;

-- Admin read access on user/fantasy tables
CREATE POLICY "Admins can read all profiles" ON profiles
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can update profiles" ON profiles
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Admins can read fantasy teams" ON fantasy_teams
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can read fantasy transfers" ON fantasy_transfers
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can read fantasy history" ON fantasy_gameweek_history
  FOR SELECT USING (public.is_admin());

-- Admin read on scoring logs
CREATE POLICY "Admins can read score logs" ON score_calculation_log
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can read player gw points" ON player_gameweek_points
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can update player gw points" ON player_gameweek_points
  FOR UPDATE USING (public.is_admin());
