# BOTOLA GO — Phase 2: Claude Code Instructions

> Context: This is a React Native (Expo SDK 54) + TypeScript app with Supabase backend and SportMonks API v3.
> All UI screens (37) are built. This phase focuses on making the app **production-ready** by filling critical backend logic gaps.
> Read `PROJECT_REPORT.md` in the project root for full architecture documentation.

---

## PRIORITY 1: Fantasy Scoring Engine (CRITICAL — the app doesn't work without this)

The entire fantasy system UI is built (team creation, transfers, chips, leaderboard, leagues) but **no engine calculates points from real match results**. Everyone's score is 0. This is the #1 blocker.

### Task 1A: Create `src/services/scoringEngine.ts`

Build a fantasy points calculation engine. Use the FPL-style scoring below:

**Points System:**

| Event | Points |
|-------|--------|
| Minutes played (≥60 min) | 2 |
| Minutes played (1-59 min) | 1 |
| Goal scored (FWD) | 4 |
| Goal scored (MID) | 5 |
| Goal scored (DEF/GK) | 6 |
| Assist | 3 |
| Clean sheet (DEF/GK, ≥60 min played) | 4 |
| Clean sheet (MID, ≥60 min played) | 1 |
| Every 3 saves (GK) | 1 |
| Penalty saved (GK) | 5 |
| Penalty missed | -2 |
| Every 2 goals conceded (DEF/GK) | -1 |
| Yellow card | -1 |
| Red card | -3 |
| Own goal | -2 |

The engine must:

```typescript
// Core function signatures needed:

// 1. Calculate points for a single player in a single match
calculatePlayerMatchPoints(
  playerId: number,
  matchId: number,
  position: 'GK' | 'DEF' | 'MID' | 'FWD'
): Promise<{ total: number; breakdown: PointsBreakdown }>

// 2. Process an entire gameweek — calculate points for ALL fantasy teams
processGameweek(gameweekNumber: number): Promise<void>
// This should:
//   a. Fetch all finished matches in the gameweek
//   b. For each match, fetch match detail (lineups, events, stats) via footballService.fetchMatchDetail()
//   c. For each fantasy team, sum points for their 11 starting players (not bench, unless Bench Boost chip active)
//   d. Apply captain x2 multiplier (or x3 if Triple Captain chip active)
//   e. Update fantasy_teams.gameweek_points and fantasy_teams.total_points
//   f. Recalculate overall_rank for all teams
//   g. Insert/update fantasy_gameweek_history row

// 3. Get points breakdown for a specific player in a match (for UI display)
getPlayerPointsBreakdown(playerId: number, matchId: number): Promise<PointsBreakdown | null>
```

**Data source:** Use `footballService.fetchMatchDetail(matchId)` which returns lineups with player stats (goals, assists, saves, cards, minutes). The `dataMappers.ts` already maps SportMonks lineup data into usable format. Check `mapPlayerLineup()` and `mapMatchDetail()` for the exact data shape.

**Chips logic:**
- `Bench Boost`: All 15 players score (not just starting 11)
- `Triple Captain`: Captain gets x3 instead of x2
- `Free Hit`: Normal scoring, team reverts next GW (handle in transfers, not here)
- `Wildcard`: No scoring impact (unlimited free transfers)

Check `fantasy_teams.active_chip` column for which chip is active that gameweek.

### Task 1B: Create `src/services/gameweekManager.ts`

The gameweek is stuck at 1 forever. Build auto-advance logic:

```typescript
// 1. Determine current gameweek from fixtures
getCurrentGameweek(): Promise<number>
// Logic: Look at the season fixtures. The current gameweek is:
//   - If there are live matches → that gameweek
//   - If all matches in a GW are finished and next GW hasn't started → the finished GW (for scoring)
//   - Map SportMonks round data to gameweek numbers

// 2. Check if a gameweek's matches are all finished
isGameweekComplete(gameweekNumber: number): Promise<boolean>

// 3. Advance the gameweek for all fantasy teams
advanceGameweek(): Promise<void>
// This should:
//   a. Call processGameweek() for the completed GW
//   b. Update fantasy_teams.current_gameweek for all users
//   c. Reset free_transfers to 1 (or 2 if they didn't use last GW's)
//   d. Max free_transfers = 2 (can't bank more)
//   e. Clear active_chip (chips are single-GW use)
//   f. If Free Hit was active, revert squad to pre-Free-Hit state
```

**SportMonks mapping:** Fixtures from the API have a `round_id` that maps to matchweeks. Use `fetchSeasonFixtures()` to get all fixtures with their round info. Group by round to determine gameweeks.

### Task 1C: Transfer deadline enforcement

Currently transfers are allowed anytime. Add deadline logic:

In `src/services/fantasyService.ts`, update `makeTransfer()`:

```typescript
// Before executing transfer, check:
// 1. Get the next gameweek's first fixture kickoff time
// 2. Transfer deadline = 90 minutes before first kickoff of the gameweek
// 3. If current time > deadline, reject transfer with error message
// 4. Return { success: false, error: 'Transfer deadline has passed for Gameweek X. Deadline was [time].' }

getTransferDeadline(gameweek: number): Promise<Date>
isTransferWindowOpen(): Promise<boolean>
```

### Task 1D: Captain multiplier

In `CreateTeamScreen.tsx` and `FantasyScreen.tsx`, the captain is stored (`fantasy_teams.captain_id`) but the x2 multiplier is never applied. This is handled by the scoring engine (Task 1A) — make sure `processGameweek()` reads `captain_id` and `vice_captain_id` from `fantasy_teams` and applies:
- Captain: points × 2
- If captain didn't play (0 minutes), vice captain gets × 2 instead

---

## PRIORITY 2: Run Database Migration

The file `fantasy_migration.sql` in the project root adds columns the app already expects but that don't exist in the DB yet. This migration MUST be run.

**Do not modify the SQL file.** Just confirm in the code that the app references these columns correctly:
- `fantasy_teams.manager_name`
- `fantasy_teams.gw_points`
- `fantasy_teams.current_gameweek`
- `fantasy_teams.wildcard_used`, `free_hit_used`, `bench_boost_used`, `triple_captain_used`
- `fantasy_teams.active_chip`
- `fantasy_transfers.player_out_name`, `player_in_name`, `cost`

Verify all TypeScript types in `fantasyService.ts` match these columns. Fix any mismatches.

---

## PRIORITY 3: Fix Known Bugs

### 3A: ID type mismatch (INTEGER[] vs string)

The database stores `player_ids` as `INTEGER[]` but parts of the app treat player IDs as strings. Search the entire codebase for this pattern and make it consistent:

```
// Find all places where player IDs are used
// Ensure: Database writes use number[]
// Ensure: API responses map to number
// Ensure: Fantasy screens consistently use number type
// The boundary conversion in fantasyService.ts should be the ONLY place types change
```

### 3B: Chip dual-tracking desync

Chip usage is tracked in TWO places:
1. `fantasy_teams` table columns: `wildcard_used`, `free_hit_used`, `bench_boost_used`, `triple_captain_used`
2. `fantasy_chips` table: individual activation records

These can get out of sync. Fix by making `fantasy_chips` table the **source of truth**:

```typescript
// In ChipsScreen.tsx and fantasyService.ts:
// 1. Read chip usage ONLY from fantasy_chips table (count activations per type per season)
// 2. The fantasy_teams columns become denormalized cache — update them when activating a chip
// 3. Add a sync function that recalculates fantasy_teams chip columns from fantasy_chips table
```

### 3C: Leaderboard RLS policy conflict

In `supabase_setup.sql` lines 170-174, there are two SELECT policies on `fantasy_teams`:
- One allowing users to read only their own data
- One allowing public read for the leaderboard

Fix: Combine into a single policy that allows:
- Full read access to own row
- Read access to `id, team_name, manager_name, total_points, gameweek_points, overall_rank` for all rows (leaderboard view)

Generate a migration SQL file: `fix_leaderboard_rls.sql`

---

## PRIORITY 4: Article Scraper Deployment

The edge function exists at `supabase/functions/scrape-articles/index.ts` but isn't deployed.

### 4A: Review and fix the scraper

- Open `supabase/functions/scrape-articles/index.ts`
- Verify it handles: fetching articles, parsing content, upserting to `articles` table
- Add proper error handling and logging
- Target sources for Botola news: check what URLs are configured and ensure they're valid Moroccan football news sources
- Add a CRON-compatible handler so it can be triggered on schedule

### 4B: Create a manual trigger

Add a developer mode function in the app that can trigger the scraper on demand. In `MoreScreen.tsx` there's already a developer mode (7-tap easter egg). Add a "Refresh Articles" button there that calls the edge function.

---

## PRIORITY 5: MOTM (Man of the Match) Screen

Currently a "Coming Soon" placeholder. Build it out:

### 5A: `src/screens/stats/MOTMScreen.tsx`

Replace the placeholder with a real screen that:
1. Shows the latest gameweek's MOTM awards
2. Uses the player ratings from `ratingService.ts` — the highest-rated player in each match is MOTM
3. Displays: player photo, name, team, rating badge, match context (vs opponent, score)
4. Historical view: past gameweeks' MOTM picks
5. Use existing components: `PlayerPhoto`, `RatingBadge`, `AnimatedListItem`, `Card`

### 5B: Add MOTM to scoring engine

In the scoring engine (Task 1A), add bonus points:
- MOTM award: +3 bonus points to the player's fantasy score for that gameweek

---

## PRIORITY 6: Set Piece Takers Screen

Currently a "Coming Soon" placeholder. Build it out:

### 6A: `src/screens/stats/SetPieceTakersScreen.tsx`

Replace placeholder with:
1. List all 16 teams
2. For each team show: penalty taker, free kick taker, corner taker (left/right)
3. Data source: This data isn't available from SportMonks API reliably. Create a `src/data/setPieceTakers.ts` file with manually curated data for the current season
4. Make it editable from Supabase later (add a `set_piece_takers` table to the schema)
5. Use team grouping with `TeamLogo` component

---

## PRIORITY 7: ManageAccount Screen

Currently shows "coming soon" for all actions.

### 7A: Wire up ManageAccountScreen

In `src/screens/more/ManageAccountScreen.tsx`:
1. **Update display name**: Input field → calls `authService.updateProfile(userId, { username: newName })`
2. **Update email**: Input field → calls `supabase.auth.updateUser({ email: newEmail })` → sends verification
3. **Update password**: Current + new password fields → calls `supabase.auth.updateUser({ password: newPassword })`
4. **Update favourite team**: Navigate to team picker → updates profile
5. Use proper form validation and success/error feedback

---

## PRIORITY 8: Supabase Edge Function for Scoring CRON

Create a new Supabase edge function that runs the scoring engine on a schedule:

### 8A: `supabase/functions/process-gameweek/index.ts`

```typescript
// Deno edge function that:
// 1. Checks if current gameweek matches are all complete
// 2. If yes, runs the scoring engine for that gameweek
// 3. Advances the gameweek
// 4. Can be triggered by Supabase CRON or manual webhook
// 5. Returns summary: { gameweek, teamsProcessed, matchesScored }
```

This function imports and uses the scoring engine logic from Task 1A. Since edge functions run in Deno, the logic may need to be adapted or duplicated. Consider:
- Option A: Put scoring logic directly in the edge function (self-contained)
- Option B: Edge function calls a Supabase RPC (PostgreSQL function) that does the scoring

Recommend Option A for simplicity. The edge function fetches match data from SportMonks API directly (the API token is in environment variables).

---

## PRIORITY 9: Quiz from Database

Currently quiz questions are hardcoded in `QuizScreen.tsx`.

### 9A: Create quiz table

Generate migration SQL `quiz_migration.sql`:

```sql
CREATE TABLE quiz_questions (
  id SERIAL PRIMARY KEY,
  question TEXT NOT NULL,
  options TEXT[] NOT NULL,     -- Array of 4 options
  correct_index INTEGER NOT NULL, -- 0-3
  category TEXT DEFAULT 'general', -- 'general', 'history', 'players', 'records'
  difficulty TEXT DEFAULT 'medium', -- 'easy', 'medium', 'hard'
  season_id INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Public read
ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON quiz_questions FOR SELECT USING (true);
```

### 9B: Update QuizScreen

- Fetch questions from `quiz_questions` table instead of hardcoded array
- Keep the hardcoded questions as fallback if Supabase fetch fails
- Seed the existing hardcoded questions into the new table via `scripts/seedQuiz.sql`

---

## PRIORITY 10: Push Notifications Foundation

The app saves notification preferences but nothing sends pushes.

### 10A: Add Expo Push Token registration

In `src/context/AuthContext.tsx` or create `src/services/pushService.ts`:

```typescript
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

// 1. Request permissions
// 2. Get Expo push token
// 3. Save token to profiles table (add push_token TEXT column)
// 4. Register for: match start, goals, full-time results, gameweek deadline reminders
```

### 10B: Create profiles migration

```sql
ALTER TABLE profiles ADD COLUMN push_token TEXT;
ALTER TABLE profiles ADD COLUMN push_token_updated_at TIMESTAMPTZ;
```

### 10C: Notification edge function

Create `supabase/functions/send-notifications/index.ts` that:
- Reads user notification preferences from `profiles.notification_prefs`
- Sends push via Expo Push API (`https://exp.host/--/api/v2/push/send`)
- Trigger types: match_start, goal_scored, match_end, transfer_deadline, gameweek_results

---

## General Instructions

1. **Follow existing patterns.** Look at how existing services, hooks, and screens are structured. Match the style.
2. **Use TypeScript strictly.** No `any` types. Define interfaces for all new data structures.
3. **Use existing components.** Don't create new UI components when `Card`, `EmptyState`, `SkeletonLoader`, `AnimatedListItem`, etc. already exist.
4. **Translations.** Add i18n keys to all three locale files (`en.json`, `fr.json`, `ar.json`) for any new user-facing strings.
5. **Error handling.** Wrap all async operations in try/catch. Use the existing loading/error/empty state patterns.
6. **Cache strategy.** Follow the existing 3-tier caching pattern in `cacheService.ts` for any new data fetching.
7. **Test after each task.** Run `npx tsc --noEmit` to verify no TypeScript errors after each change.
8. **SQL files.** Put all new migrations in the project root with descriptive names.

---

## Files You Will Likely Create

```
src/services/scoringEngine.ts          (NEW — Task 1A)
src/services/gameweekManager.ts        (NEW — Task 1B)
src/data/setPieceTakers.ts             (NEW — Task 6)
src/services/pushService.ts            (NEW — Task 10A)
supabase/functions/process-gameweek/index.ts  (NEW — Task 8)
supabase/functions/send-notifications/index.ts (NEW — Task 10C)
fix_leaderboard_rls.sql                (NEW — Task 3C)
quiz_migration.sql                     (NEW — Task 9A)
push_notifications_migration.sql       (NEW — Task 10B)
scripts/seedQuiz.sql                   (NEW — Task 9B)
```

## Files You Will Modify

```
src/services/fantasyService.ts         (Task 1C — transfer deadlines)
src/screens/stats/MOTMScreen.tsx       (Task 5 — replace placeholder)
src/screens/stats/SetPieceTakersScreen.tsx (Task 6 — replace placeholder)
src/screens/more/ManageAccountScreen.tsx (Task 7 — wire up actions)
src/screens/stats/QuizScreen.tsx       (Task 9B — fetch from DB)
src/screens/more/MoreScreen.tsx        (Task 4B — dev mode scraper trigger)
src/context/AuthContext.tsx             (Task 10 — push token)
src/i18n/locales/en.json              (all tasks — new strings)
src/i18n/locales/fr.json              (all tasks — new strings)
src/i18n/locales/ar.json              (all tasks — new strings)
```

---

## Execution Order

Work through these in order. Each task builds on the previous:

1. **Task 2** — Verify migration columns match TypeScript types
2. **Task 1A** — Scoring engine
3. **Task 1B** — Gameweek manager
4. **Task 1C** — Transfer deadlines
5. **Task 1D** — Captain multiplier (part of 1A)
6. **Task 3A/3B/3C** — Bug fixes
7. **Task 8** — Scoring CRON edge function
8. **Task 5** — MOTM screen
9. **Task 6** — Set piece takers screen
10. **Task 7** — ManageAccount screen
11. **Task 9** — Quiz from database
12. **Task 4** — Article scraper review
13. **Task 10** — Push notifications foundation

After completing all tasks, run `npx tsc --noEmit` and report any errors. Then update `PROJECT_REPORT.md` with the new status of all features.
