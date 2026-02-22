-- ============================================================
-- Botola Go — Supabase Table Setup & Article Seeding
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Create profiles table (for auth)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT,
  favourite_team_id TEXT,
  followed_team_ids JSONB DEFAULT '[]',
  notification_prefs JSONB DEFAULT '{}',
  email_prefs JSONB DEFAULT '{}',
  onboarding_complete BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- 2. Create cache table
CREATE TABLE IF NOT EXISTS cache (
  key TEXT PRIMARY KEY,
  data JSONB,
  cached_at TIMESTAMPTZ DEFAULT NOW()
);

-- Allow all authenticated users to use cache
ALTER TABLE cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read cache" ON cache
  FOR SELECT USING (true);

CREATE POLICY "Anyone can upsert cache" ON cache
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update cache" ON cache
  FOR UPDATE USING (true);

-- 3. Create articles table
CREATE TABLE IF NOT EXISTS articles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  content TEXT,
  category TEXT NOT NULL DEFAULT 'news',
  image_url TEXT,
  image_color TEXT DEFAULT '#003399',
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read articles" ON articles
  FOR SELECT USING (true);

-- 4. Create player_ratings table (for Task 7)
CREATE TABLE IF NOT EXISTS player_ratings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  player_id INTEGER NOT NULL,
  match_id INTEGER NOT NULL,
  rating INTEGER NOT NULL,
  components JSONB,
  calculated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(player_id, match_id)
);

ALTER TABLE player_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read player_ratings" ON player_ratings
  FOR SELECT USING (true);

CREATE POLICY "Service can insert player_ratings" ON player_ratings
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- 5. Seed Articles
-- ============================================================

INSERT INTO articles (title, subtitle, content, category, image_color, published_at) VALUES

('Botola Pro 2025-26 Season Preview',
 'Everything you need to know about the new season',
 'The new Botola Pro season kicks off with 16 teams competing for Morocco''s top football prize. Wydad AC enter as defending champions, looking to retain their crown against fierce rivals Raja CA, FAR Rabat, and RS Berkane. Key transfers have shaken up squad dynamics across the league, with several European-based Moroccan players returning home. The season promises to be the most competitive in recent memory, with at least six teams considered genuine title contenders.',
 'news', '#003399', NOW() - INTERVAL '1 day'),

('Top Transfers This Window',
 'Key signings across the league',
 'The winter transfer window has brought several exciting deals to Botola Pro. Wydad AC strengthened their midfield with a key signing from the Belgian league, while Raja CA focused on defensive reinforcements. FAR Rabat made headlines with the loan of a promising young striker from Ligue 1. RS Berkane continue their impressive recruitment strategy with two under-23 internationals joining the squad. FUS Rabat also made moves to bolster their attack ahead of the second half of the season.',
 'transfers', '#FF2882', NOW() - INTERVAL '2 days'),

('Wydad vs Raja: The Eternal Derby',
 'History of Morocco''s biggest rivalry',
 'The Casablanca derby between Wydad AC and Raja CA is one of Africa''s most passionate football rivalries. Dating back to 1949, the derby has produced countless memorable moments. The atmosphere at Stade Mohammed V during derby day is electric, with both sets of fans creating an incredible spectacle. Recent years have seen the rivalry intensify, with both clubs competing for continental honors. The next edition promises to be another classic encounter between two of Morocco''s most successful clubs.',
 'feature', '#C41E3A', NOW() - INTERVAL '3 days'),

('Fantasy Botola: Gameweek Tips',
 'Best picks for the upcoming round',
 'Looking ahead to the next gameweek of Fantasy Botola, here are our top recommendations. Captain picks: the in-form striker from FAR Rabat leads our list with 3 goals in his last 4 matches. Differential pick: a budget midfielder from Ittihad Tanger has been quietly racking up points with consistent performances. Avoid: several premium defenders face tough away fixtures this round. Transfer targets: with two free transfers available, consider bringing in players with favorable upcoming schedules.',
 'fantasy', '#FFD700', NOW() - INTERVAL '4 days'),

('Rising Stars of Botola Pro',
 'Young players making their mark',
 'Several talented youngsters are establishing themselves in Botola Pro this season. A 19-year-old forward at RS Berkane has burst onto the scene with his pace and finishing ability. Meanwhile, a technically gifted midfielder at FUS Rabat is drawing comparisons to some of Morocco''s greatest playmakers. Defensively, a young centre-back at Difaa El Jadida has been one of the standout performers of the season. These are the names to watch as Moroccan football continues to develop exciting talent for the national team.',
 'feature', '#00A651', NOW() - INTERVAL '5 days'),

('Matchweek Review: Goals Galore',
 'All the action from the latest round of fixtures',
 'What a matchweek it was in Botola Pro! A total of 24 goals were scored across 8 matches, making it the highest-scoring round of the season so far. Wydad AC cruised to a comfortable home victory, while Raja CA needed a late equalizer to salvage a point away from home. The surprise result came from Olympic Safi, who secured a stunning upset against title contenders FAR Rabat. At the bottom, the relegation battle intensified with crucial results for several teams fighting to stay up.',
 'news', '#0066FF', NOW() - INTERVAL '6 days'),

('Stadium Guide: Morocco''s Football Venues',
 'A tour of Botola Pro''s home grounds',
 'Morocco boasts some impressive football stadiums that serve as the battlegrounds for Botola Pro action. The Grand Stade de Marrakech, with its stunning architecture, is one of Africa''s finest venues. Stade Mohammed V in Casablanca remains the spiritual home of Moroccan football, hosting both Wydad and Raja. The newly renovated Stade de Fes has transformed the matchday experience for Moghreb Fes supporters. From the Atlantic coast to the Atlas Mountains, each ground has its own unique character and atmosphere.',
 'feature', '#8B4513', NOW() - INTERVAL '7 days');
