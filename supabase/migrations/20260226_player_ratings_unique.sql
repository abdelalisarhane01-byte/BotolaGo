-- =====================================================================
-- BOTOLA GO — Add UNIQUE constraint on player_ratings(player_id, match_id)
-- Required for ratingPipeline.ts upsert with onConflict: 'player_id,match_id'
-- Generated: 2026-02-26
-- =====================================================================

BEGIN;

-- Remove duplicate rows first (keep the one with the highest rating)
DELETE FROM player_ratings a
USING player_ratings b
WHERE a.player_id = b.player_id
  AND a.match_id = b.match_id
  AND a.id < b.id;

-- Now add the unique constraint
ALTER TABLE player_ratings
  ADD CONSTRAINT unique_player_match UNIQUE (player_id, match_id);

-- Index for fast lookups by player (used by useFantasyPlayers, PlayerProfileScreen)
CREATE INDEX IF NOT EXISTS idx_player_ratings_player ON player_ratings(player_id);

COMMIT;
