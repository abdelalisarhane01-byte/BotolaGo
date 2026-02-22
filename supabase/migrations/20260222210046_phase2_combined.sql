-- =====================================================================
-- BOTOLA GO — Combined Phase 2 Migration
-- Run this in Supabase Dashboard > SQL Editor
-- Generated: 2026-02-22
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. FANTASY_TEAMS: Add missing columns
-- =====================================================================
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS manager_name TEXT;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS gw_points INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS current_gameweek INTEGER DEFAULT 1;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS wildcard_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS free_hit_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS bench_boost_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS triple_captain_used INTEGER DEFAULT 0;
ALTER TABLE fantasy_teams ADD COLUMN IF NOT EXISTS active_chip TEXT;

-- =====================================================================
-- 2. FANTASY_TRANSFERS: Add missing columns
-- =====================================================================
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS player_out_name TEXT;
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS player_in_name TEXT;
ALTER TABLE fantasy_transfers ADD COLUMN IF NOT EXISTS cost INTEGER DEFAULT 0;

-- =====================================================================
-- 3. FANTASY_CHIPS: Add power_captain chip type
-- =====================================================================
ALTER TABLE fantasy_chips DROP CONSTRAINT IF EXISTS valid_chip_type;
ALTER TABLE fantasy_chips ADD CONSTRAINT valid_chip_type
  CHECK (chip_type IN ('wildcard', 'free_hit', 'bench_boost', 'triple_captain', 'power_captain'));

-- =====================================================================
-- 4. FIX LEADERBOARD RLS: Replace conflicting SELECT policies
-- =====================================================================
DROP POLICY IF EXISTS "Users can view own fantasy team" ON fantasy_teams;
DROP POLICY IF EXISTS "Fantasy teams readable for leaderboard" ON fantasy_teams;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Fantasy teams readable' AND tablename = 'fantasy_teams') THEN
    CREATE POLICY "Fantasy teams readable" ON fantasy_teams FOR SELECT USING (true);
  END IF;
END $$;

-- =====================================================================
-- 5. QUIZ_QUESTIONS: New table
-- =====================================================================
CREATE TABLE IF NOT EXISTS quiz_questions (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  options TEXT[] NOT NULL,
  correct_index INTEGER NOT NULL,
  category TEXT DEFAULT 'general',
  difficulty TEXT DEFAULT 'medium',
  season_id INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Quiz questions publicly readable' AND tablename = 'quiz_questions') THEN
    CREATE POLICY "Quiz questions publicly readable" ON quiz_questions FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Quiz questions insertable' AND tablename = 'quiz_questions') THEN
    CREATE POLICY "Quiz questions insertable" ON quiz_questions FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- =====================================================================
-- 6. SET_PIECE_TAKERS: New table
-- =====================================================================
CREATE TABLE IF NOT EXISTS set_piece_takers (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id),
  team_name TEXT NOT NULL,
  penalties TEXT,
  free_kicks TEXT,
  corners_left TEXT,
  corners_right TEXT,
  season_id INTEGER DEFAULT 26027,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(team_id, season_id)
);

ALTER TABLE set_piece_takers ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Set piece takers publicly readable' AND tablename = 'set_piece_takers') THEN
    CREATE POLICY "Set piece takers publicly readable" ON set_piece_takers FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Set piece takers insertable' AND tablename = 'set_piece_takers') THEN
    CREATE POLICY "Set piece takers insertable" ON set_piece_takers FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Set piece takers updatable' AND tablename = 'set_piece_takers') THEN
    CREATE POLICY "Set piece takers updatable" ON set_piece_takers FOR UPDATE USING (true);
  END IF;
END $$;

-- =====================================================================
-- 7. PROFILES: Add push notification columns
-- =====================================================================
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS push_token TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS push_token_updated_at TIMESTAMPTZ;

-- =====================================================================
-- 8. SEED QUIZ QUESTIONS
-- =====================================================================
INSERT INTO quiz_questions (question, options, correct_index, category, difficulty) VALUES
('Which team has won the most Botola Pro titles?', ARRAY['Wydad AC', 'Raja CA', 'FAR Rabat', 'RS Berkane'], 0, 'history', 'medium'),
('How many teams compete in Botola Pro?', ARRAY['14', '16', '18', '20'], 1, 'general', 'easy'),
('What city are both Wydad and Raja based in?', ARRAY['Rabat', 'Fes', 'Casablanca', 'Tangier'], 2, 'general', 'easy'),
('Which stadium is the largest in Morocco?', ARRAY['Stade Mohammed V', 'Complexe Moulay Abdallah', 'Stade de Marrakech', 'Grand Stade de Tanger'], 1, 'general', 'medium'),
('In what year was the Botola Pro first established?', ARRAY['1956', '1960', '1970', '1916'], 1, 'history', 'hard'),
('Which team is known as "The Eagles"?', ARRAY['FUS Rabat', 'FAR Rabat', 'Raja CA', 'RS Berkane'], 1, 'general', 'medium'),
('What color kit does Wydad AC primarily wear?', ARRAY['Green', 'Blue', 'Red & White', 'Yellow'], 2, 'general', 'easy'),
('Which city is HUSA based in?', ARRAY['Agadir', 'Oujda', 'Kenitra', 'Meknes'], 0, 'general', 'easy'),
('What is the derby between Wydad and Raja called?', ARRAY['El Clasico', 'The Casablanca Derby', 'Le Grand Derby', 'The Royal Derby'], 1, 'general', 'medium'),
('How many points for a win in Botola Pro?', ARRAY['1', '2', '3', '4'], 2, 'general', 'easy')
ON CONFLICT DO NOTHING;

COMMIT;

-- =====================================================================
-- Done! All Phase 2 migrations applied.
-- =====================================================================
