-- =====================================================================
-- BOTOLA GO — Fix profiles team ID types
-- Aligns SQL types with TypeScript (string-based team IDs)
-- Generated: 2026-02-26
-- =====================================================================

BEGIN;

-- favourite_team_id: INTEGER → TEXT
-- TypeScript Profile interface uses string; team IDs are strings throughout the codebase
ALTER TABLE profiles ALTER COLUMN favourite_team_id TYPE TEXT USING favourite_team_id::TEXT;

-- followed_team_ids: INTEGER[] → TEXT[]
-- Same reason — TypeScript uses string[]
ALTER TABLE profiles ALTER COLUMN followed_team_ids TYPE TEXT[] USING (
  CASE
    WHEN followed_team_ids IS NULL THEN NULL
    ELSE followed_team_ids::TEXT[]
  END
);

-- Update initial schema comment for future reference
COMMENT ON COLUMN profiles.favourite_team_id IS 'Team ID as TEXT — matches TypeScript string type';
COMMENT ON COLUMN profiles.followed_team_ids IS 'Array of team IDs as TEXT[] — matches TypeScript string[] type';

COMMIT;
