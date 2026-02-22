-- Quiz questions table (Phase 2)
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
CREATE POLICY "Quiz questions publicly readable" ON quiz_questions FOR SELECT USING (true);
CREATE POLICY "Quiz questions insertable" ON quiz_questions FOR INSERT WITH CHECK (true);
