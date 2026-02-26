-- =====================================================================
-- BOTOLA GO — Initial Schema (Migration 0)
-- Consolidated from supabase_setup.sql
-- Generated: 2026-02-20
-- =====================================================================

-- Users table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT UNIQUE,
  favourite_team_id TEXT,
  followed_team_ids TEXT[] DEFAULT '{}',
  notification_prefs JSONB DEFAULT '{}',
  email_prefs JSONB DEFAULT '{}',
  onboarding_complete BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Cached teams
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  logo_url TEXT,
  venue_name TEXT,
  venue_city TEXT,
  founded INTEGER,
  primary_color TEXT DEFAULT '#003399',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cached players
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  firstname TEXT,
  lastname TEXT,
  age INTEGER,
  nationality TEXT,
  photo_url TEXT,
  team_id INTEGER REFERENCES teams(id),
  position TEXT,
  number INTEGER,
  rating REAL DEFAULT 0,
  rating_updated_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Player ratings history
CREATE TABLE IF NOT EXISTS player_ratings (
  id SERIAL PRIMARY KEY,
  player_id INTEGER REFERENCES players(id),
  match_id INTEGER,
  rating REAL NOT NULL,
  components JSONB,
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT unique_player_match UNIQUE (player_id, match_id)
);

-- Articles/news
CREATE TABLE IF NOT EXISTS articles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  content TEXT,
  category TEXT,
  image_url TEXT,
  image_color TEXT DEFAULT '#003399',
  team_id INTEGER REFERENCES teams(id),
  published_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============ FANTASY SYSTEM (Phase 3) ============

-- Fantasy teams — stores each user's fantasy team with team name
CREATE TABLE IF NOT EXISTS fantasy_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) UNIQUE,
  team_name TEXT NOT NULL DEFAULT 'My Team',
  player_ids INTEGER[] NOT NULL DEFAULT '{}',
  formation TEXT DEFAULT '2-5-5-3',
  captain_id INTEGER,
  vice_captain_id INTEGER,
  total_points INTEGER DEFAULT 0,
  gameweek_points INTEGER DEFAULT 0,
  overall_rank INTEGER,
  season_id INTEGER NOT NULL DEFAULT 26027,
  bank REAL DEFAULT 100.0,
  free_transfers INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Fantasy chips — tracks chip usage (each chip usable twice per season)
CREATE TABLE IF NOT EXISTS fantasy_chips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  chip_type TEXT NOT NULL, -- 'wildcard', 'free_hit', 'bench_boost', 'triple_captain'
  gameweek INTEGER NOT NULL,
  activated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  season_id INTEGER NOT NULL DEFAULT 26027,
  CONSTRAINT valid_chip_type CHECK (chip_type IN ('wildcard', 'free_hit', 'bench_boost', 'triple_captain'))
);

-- Fantasy transfers — logs all player transfers
CREATE TABLE IF NOT EXISTS fantasy_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  player_in_id INTEGER NOT NULL,
  player_out_id INTEGER NOT NULL,
  gameweek INTEGER NOT NULL,
  is_free BOOLEAN DEFAULT true,
  transferred_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  season_id INTEGER NOT NULL DEFAULT 26027
);

-- Fantasy gameweek history — stores per-gameweek snapshots
CREATE TABLE IF NOT EXISTS fantasy_gameweek_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  gameweek INTEGER NOT NULL,
  points INTEGER DEFAULT 0,
  player_ids INTEGER[] DEFAULT '{}',
  captain_id INTEGER,
  chip_used TEXT,
  season_id INTEGER NOT NULL DEFAULT 26027,
  UNIQUE(user_id, gameweek, season_id)
);

-- Quiz scores
CREATE TABLE IF NOT EXISTS quiz_scores (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id),
  quiz_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- API response cache
CREATE TABLE IF NOT EXISTS cache (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  cached_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============ ROW LEVEL SECURITY ============

-- Cache: public read/write
ALTER TABLE cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Cache is publicly readable" ON cache FOR SELECT USING (true);
CREATE POLICY "Cache is publicly writable" ON cache FOR INSERT WITH CHECK (true);
CREATE POLICY "Cache is publicly updatable" ON cache FOR UPDATE USING (true);

-- Teams & Players: public read
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teams are publicly readable" ON teams FOR SELECT USING (true);
CREATE POLICY "Teams are publicly writable" ON teams FOR ALL USING (true);

ALTER TABLE players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players are publicly readable" ON players FOR SELECT USING (true);
CREATE POLICY "Players are publicly writable" ON players FOR ALL USING (true);

ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Articles are publicly readable" ON articles FOR SELECT USING (true);

-- Fantasy tables: user can only access own data
ALTER TABLE fantasy_teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own fantasy team" ON fantasy_teams FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own fantasy team" ON fantasy_teams FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own fantasy team" ON fantasy_teams FOR UPDATE USING (auth.uid() = user_id);
-- Allow reading all teams for leaderboard
CREATE POLICY "Fantasy teams readable for leaderboard" ON fantasy_teams FOR SELECT USING (true);

ALTER TABLE fantasy_chips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own chips" ON fantasy_chips FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own chips" ON fantasy_chips FOR INSERT WITH CHECK (auth.uid() = user_id);

ALTER TABLE fantasy_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own transfers" ON fantasy_transfers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transfers" ON fantasy_transfers FOR INSERT WITH CHECK (auth.uid() = user_id);

ALTER TABLE fantasy_gameweek_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own gw history" ON fantasy_gameweek_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own gw history" ON fantasy_gameweek_history FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============ INDEXES ============

CREATE INDEX IF NOT EXISTS idx_fantasy_teams_user ON fantasy_teams(user_id);
CREATE INDEX IF NOT EXISTS idx_fantasy_chips_user ON fantasy_chips(user_id, season_id);
CREATE INDEX IF NOT EXISTS idx_fantasy_transfers_user ON fantasy_transfers(user_id, season_id);
CREATE INDEX IF NOT EXISTS idx_fantasy_gw_history_user ON fantasy_gameweek_history(user_id, season_id);
CREATE INDEX IF NOT EXISTS idx_fantasy_teams_rank ON fantasy_teams(total_points DESC);

-- ============ FANTASY LEAGUES & CUPS (Phase 4) ============

CREATE TABLE IF NOT EXISTS fantasy_leagues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  league_type TEXT NOT NULL DEFAULT 'private',
  created_by UUID REFERENCES auth.users(id),
  season_id INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fantasy_league_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID REFERENCES fantasy_leagues(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(league_id, user_id)
);

ALTER TABLE fantasy_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE fantasy_league_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view leagues they belong to" ON fantasy_leagues
  FOR SELECT USING (true);
CREATE POLICY "Users can create leagues" ON fantasy_leagues
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can view league members" ON fantasy_league_members
  FOR SELECT USING (true);
CREATE POLICY "Users can join leagues" ON fantasy_league_members
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can leave leagues" ON fantasy_league_members
  FOR DELETE USING (auth.uid() = user_id);

-- Indexes for league queries
CREATE INDEX IF NOT EXISTS idx_fantasy_leagues_code ON fantasy_leagues(code);
CREATE INDEX IF NOT EXISTS idx_fantasy_league_members_user ON fantasy_league_members(user_id);
CREATE INDEX IF NOT EXISTS idx_fantasy_league_members_league ON fantasy_league_members(league_id);

-- ============ ENHANCED ARTICLES (Phase 4) ============
-- Add new columns to existing articles table for scraping support
-- Run these after the initial articles table is created

ALTER TABLE articles ADD COLUMN IF NOT EXISTS source_name TEXT;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS source_url TEXT UNIQUE;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en';
ALTER TABLE articles ADD COLUMN IF NOT EXISTS teams_mentioned TEXT[];
ALTER TABLE articles ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS scraped_at TIMESTAMPTZ;

-- Indexes for article queries
CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_language ON articles(language);
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category);
CREATE INDEX IF NOT EXISTS idx_articles_teams ON articles USING GIN(teams_mentioned);

-- Allow insert for edge functions (service role)
CREATE POLICY "Articles are publicly insertable" ON articles FOR INSERT WITH CHECK (true);
