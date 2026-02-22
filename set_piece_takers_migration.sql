-- Set piece takers table (Phase 2)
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
CREATE POLICY "Set piece takers publicly readable" ON set_piece_takers FOR SELECT USING (true);
CREATE POLICY "Set piece takers insertable" ON set_piece_takers FOR INSERT WITH CHECK (true);
CREATE POLICY "Set piece takers updatable" ON set_piece_takers FOR UPDATE USING (true);
