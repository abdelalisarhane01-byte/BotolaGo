ALTER TABLE players ADD COLUMN IF NOT EXISTS fantasy_price REAL;
CREATE INDEX IF NOT EXISTS idx_players_fantasy_price ON players(fantasy_price);
