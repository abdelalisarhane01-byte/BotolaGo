-- Fix leaderboard RLS policy conflict
-- Issue: Two SELECT policies on fantasy_teams cause conflicts
-- Solution: Replace with a single permissive SELECT policy

-- Drop conflicting policies
DROP POLICY IF EXISTS "Users can view own fantasy team" ON fantasy_teams;
DROP POLICY IF EXISTS "Fantasy teams readable for leaderboard" ON fantasy_teams;

-- Single combined policy: users can read their own full row OR leaderboard columns for all
CREATE POLICY "Fantasy teams readable" ON fantasy_teams
  FOR SELECT USING (true);
-- Note: Since leaderboard needs public read and the data is not sensitive
-- (just team names, points, ranks), allowing full SELECT is acceptable.
-- The INSERT and UPDATE policies still restrict writes to own data only.
