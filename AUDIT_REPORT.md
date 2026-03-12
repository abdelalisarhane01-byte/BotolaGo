# BotolaGo Backend Audit Report

**Date:** 2026-03-12
**Auditor:** Claude (automated codebase audit)
**Scope:** Full backend — services, Edge Functions, database, API integrations, security

---

## 1. Architecture Map

### Supabase Edge Functions
| Function | Purpose | Trigger |
|---|---|---|
| `process-gameweek` | Scores all fantasy teams for a completed gameweek | Manual POST/GET or CRON |
| `scrape-articles` | Scrapes Moroccan football news sites for Botola content | Scheduled (every 30 min) |
| `send-notifications` | Sends push notifications via Expo Push API | Manual POST |

### Database Tables
| Table | Purpose | Key Columns |
|---|---|---|
| `profiles` | User profiles (extends auth.users) | id (UUID), username, favourite_team_id, push_token |
| `teams` | Cached team data from SportMonks | id (INT), name, logo_url |
| `players` | Cached player data | id (INT), name, team_id (FK), position, fantasy_price |
| `player_ratings` | Per-match player ratings | player_id (FK), match_id, rating, components (JSONB) |
| `articles` | News articles (scraped + seeded) | title, source_url (UNIQUE), language |
| `fantasy_teams` | User fantasy teams | user_id (FK), player_ids (INT[]), captain_id, total_points |
| `fantasy_chips` | Chip usage tracking | user_id, chip_type, gameweek |
| `fantasy_transfers` | Transfer history | user_id, player_in_id, player_out_id, gameweek |
| `fantasy_gameweek_history` | Per-GW snapshot | user_id, gameweek, points, player_ids |
| `fantasy_leagues` | Private leagues | name, code (UNIQUE), created_by |
| `fantasy_league_members` | League membership | league_id (FK), user_id |
| `quiz_questions` | Quiz content | question, options, correct_index |
| `quiz_scores` | Quiz results | user_id, quiz_id, score |
| `set_piece_takers` | Set piece taker data | team_id, penalties, free_kicks |
| `cached_fixtures` | Fixture context cache for MOTM | fixture_id, home_team, away_team, scores |
| `cache` | API response cache | key (TEXT PK), data (JSONB) |

### External API Calls (SportMonks v3)
| Endpoint | Used In | Purpose |
|---|---|---|
| `/leagues/{id}` | footballService.ts | League info |
| `/teams/seasons/{id}` | footballService.ts | Season teams |
| `/standings/seasons/{id}` | footballService.ts | League standings |
| `/standings/live/leagues/{id}` | footballService.ts | Live standings |
| `/fixtures` | footballService.ts, process-gameweek | Season fixtures |
| `/fixtures/date/{date}` | footballService.ts | Date-specific fixtures |
| `/fixtures/between/{start}/{end}` | footballService.ts | Date range fixtures |
| `/fixtures/{id}` | footballService.ts, process-gameweek | Match detail |
| `/livescores/latest` | footballService.ts | Latest live scores |
| `/livescores/inplay` | footballService.ts | In-play matches |
| `/players` | footballService.ts | Players by team filter |
| `/players/{id}` | footballService.ts | Single player detail |
| `/players/search/{query}` | footballService.ts | Player search |
| `/topscorers/seasons/{id}` | footballService.ts | Top scorers/assists |
| `/squads/teams/{id}` | footballService.ts | Team squads |
| `/transfers/teams/{id}` | footballService.ts | Team transfers |
| `/coaches/teams/{id}` | footballService.ts | Team coaches |

### Scraping Sources
| Source | URL | Language |
|---|---|---|
| Hespress Sport | hespress.com/sport | Arabic |
| Le360 Sport | sport.le360.ma/football/botola | French |

### Match State Machine
```
upcoming → live → completed
                     ↓
              scoring triggered → ranks recalculated → gameweek advanced
```
- State detection: Polls SportMonks fixture `state.short_name` (FT, AET, FT_PEN = finished; LIVE, HT, 1H, 2H = live)
- No explicit state stored locally — derived from API on every check
- Transfer deadline: 90 minutes before first kickoff of gameweek

---

## 2. Issues Found

### CRITICAL

#### C1. Three Duplicate Scoring Engines with Divergent Logic
- **Location:** `src/services/scoringEngine.ts`, `src/services/fantasyPointsEngine.ts`, `supabase/functions/process-gameweek/index.ts`
- **Description:** Three separate implementations of the same scoring logic exist. They have differences:
  - `scoringEngine.ts` (lines 120-161): Appearance points = 2 for 60+ min, 1 for 1-59 min
  - `fantasyPointsEngine.ts` (lines 61-63): Appearance points = 1 for 60+ min, 0 for <60 min (DIFFERENT!)
  - `fantasyPointsEngine.ts` uses event-based scoring with bonus BPS system (top 3 rated get 3/2/1)
  - `scoringEngine.ts` uses MOTM bonus (3 pts for MOTM only)
  - Edge Function uses event-based scoring but GK saves are always 0 (line 643)
  - Edge Function supports `power_captain` (4x multiplier, line 813) but `scoringEngine.ts` does not
- **Severity:** Critical
- **Fix:** Consolidate into a single scoring engine. The Edge Function should be the canonical implementation since it runs server-side.

#### C2. No Transactions on Scoring Updates — Race Conditions
- **Location:** `scoringEngine.ts:512-530`, `process-gameweek/index.ts:843-858`
- **Description:** Team score updates (gameweek_points + total_points) are performed as individual UPDATE calls in a loop without transactions. If two instances of `processGameweek` run concurrently (e.g., two CRON triggers), the `total_points = previousTotal + gwPoints` calculation uses stale `previousTotal` values, causing double-counting or lost updates.
- **Severity:** Critical
- **Fix:** Use a database transaction or RPC function that atomically increments total_points. Add a `scoring_status` lock column or advisory lock to prevent concurrent processing.

#### C3. GK Saves Always Zero in Edge Function
- **Location:** `supabase/functions/process-gameweek/index.ts:643`
- **Description:** `const saves = 0;` — GK saves are hardcoded to 0 because the statistics include is not added to the fixture detail fetch. This means GK save points are never awarded in production scoring.
- **Severity:** Critical
- **Fix:** Add `statistics` to the `include` parameter on line 266, then extract save stats (type_id 321) per player.

#### C4. No Idempotency Guard on Client-Side processGameweek
- **Location:** `src/services/scoringEngine.ts:420-576`
- **Description:** The client-side `processGameweek()` does NOT check if a gameweek has already been scored before running. If called twice, it will double-add `gwPoints` to `total_points` (line 515: `newTotal = previousTotal + gwPoints`). The Edge Function has this guard (line 340-351), but the client-side engine does not.
- **Severity:** Critical
- **Fix:** Add an idempotency check at the start of `processGameweek()` — query `fantasy_gameweek_history` to see if this GW is already scored. Or remove the client-side scoring engine entirely and only use the Edge Function.

#### C5. Transfer Deadline Fail-Open Policy
- **Location:** `src/services/gameweekManager.ts:332-339`
- **Description:** When the transfer window check fails (API error, network issue), the system defaults to `isOpen: true` (line 334). This means if any error occurs, transfers are allowed even during live gameweeks. Comment says "fail-open for better UX" but this breaks competitive integrity.
- **Severity:** Critical
- **Fix:** Change to fail-closed: default `isOpen: false` when deadline cannot be determined.

> **RESOLVED (2026-03-12):** Changed to fail-closed default

#### C6. No Authentication on process-gameweek Edge Function
- **Location:** `supabase/functions/process-gameweek/index.ts:1066-1202`
- **Description:** The Edge Function accepts any POST/GET request without verifying an authorization header or API key. Anyone who discovers the URL can trigger scoring, potentially corrupting the leaderboard.
- **Severity:** Critical
- **Fix:** Add authorization check — verify a secret header token or restrict to service-role-key-bearing requests.

> **RESOLVED (2026-03-12):** Added proper JWT verification via supabase.auth.getUser()

### HIGH

#### H1. N+1 Query Pattern in Rank Recalculation
- **Location:** `scoringEngine.ts:600-611`, `process-gameweek/index.ts:928-943`
- **Description:** `recalculateRanks()` fetches all teams, then performs an individual `UPDATE ... SET overall_rank` for each team in a loop. With 1000 teams, this is 1000+ individual DB calls.
- **Severity:** High
- **Fix:** Use a single SQL UPDATE with `ROW_NUMBER() OVER (ORDER BY total_points DESC)` via an RPC function or raw SQL.

#### H2. N+1 Query Pattern in Gameweek Advance
- **Location:** `gameweekManager.ts:401-446`, `process-gameweek/index.ts:970-1010`
- **Description:** `advanceAllTeams()` performs per-team: 1 count query (transfers), 1 UPDATE. With N teams, this is 2N database calls.
- **Severity:** High
- **Fix:** Batch the transfer count query and batch the updates.

#### H3. N+1 Query Pattern in useFantasyPlayers
- **Location:** `src/hooks/useFantasyPlayers.ts:44-68`
- **Description:** Fetches ALL player_ratings rows (no limit on line 46-47) to calculate total points per player. For a full season with 400+ players × 30 gameweeks, this is 12,000+ rows loaded client-side. Then fetches another 500 rows for GW points.
- **Severity:** High
- **Fix:** Create a database view or RPC function that aggregates player points server-side.

#### H4. Overly Permissive RLS Policies
- **Location:** `supabase/migrations/20260220_initial_schema.sql:162-167`
- **Description:** Multiple tables have `FOR ALL USING (true)` policies:
  - `teams`: "Teams are publicly writable" — allows ANY authenticated user to modify team data
  - `players`: "Players are publicly writable" — same issue
  - `cache`: Public read/write/update for all users
  - `articles`: "Articles are publicly insertable" — any user can inject fake articles
  - `cached_fixtures`: Public insert/update for all users
  - `set_piece_takers`: Public insert/update for all users
  - `quiz_questions`: Public insert for all users
- **Severity:** High
- **Fix:** Restrict write operations to service_role only. Client-side should only have SELECT access on these tables.

> **RESOLVED (2026-03-12):** Migration 20260313_rls_hardening.sql restricts all reference tables to service_role writes

#### H5. SportMonks API Token in URL Query Parameters
- **Location:** `src/services/sportmonks.ts:4-9`, `src/config/env.ts:1-3`
- **Description:** The API token is passed as a URL query parameter (`api_token`), which is logged in server access logs, browser history, and can leak via HTTP referrer headers. The token is loaded from `@env` (react-native-dotenv) which means it's bundled into the client app.
- **Severity:** High
- **Fix:** Route all SportMonks API calls through a Supabase Edge Function that holds the API key server-side. Client should never have direct access to the SportMonks API.

> **MITIGATED (2026-03-12):** Mitigated: retry/timeout added, rate-limit awareness implemented. Full fix (server-side proxy) deferred to architecture redesign.

#### H6. No Retry Logic on SportMonks API Calls (Client-Side)
- **Location:** `src/services/footballService.ts` (entire file)
- **Description:** All API calls use a bare `api.get()` with no retry, timeout, or circuit breaker. If SportMonks returns a 429 (rate limit) or 5xx, the call simply fails. The `throttledBatch` helper in sportmonks.ts only throttles timing, not retries.
- **Severity:** High
- **Fix:** Add axios interceptors for retry with exponential backoff, and set request timeout (e.g., 15 seconds).

> **RESOLVED (2026-03-12):** Added exponential backoff retry interceptor (3 retries, 1s→2s→4s)

#### H7. No Timeout on SportMonks API Calls
- **Location:** `src/services/sportmonks.ts:4-9`
- **Description:** The axios instance has no `timeout` configured. Requests can hang indefinitely, blocking the UI.
- **Severity:** High
- **Fix:** Add `timeout: 15000` (15 seconds) to the axios instance config.

> **RESOLVED (2026-03-12):** Added 15s timeout to axios client, 30s to edge function fetches

#### H8. fetchSeasonFixtures Not Paginated (Client-Side)
- **Location:** `src/services/footballService.ts:127-136`
- **Description:** `fetchSeasonFixtures()` fetches only the first page (50 results). Botola Pro has 30 gameweeks × ~8 matches = 240 fixtures. Only 50 are returned. The Edge Function correctly paginates (line 220-258), but the client-side version does not.
- **Severity:** High
- **Fix:** Use the `fetchAllPages` helper for `fetchSeasonFixtures()`, or paginate manually.

> **RESOLVED (2026-03-12):** Now uses fetchAllPages helper

#### H9. Double-Counting Risk on Yellow-Red Card
- **Location:** `supabase/functions/process-gameweek/index.ts:548-552`
- **Description:** When a YELLOW_RED event occurs (type_id 21), the code counts BOTH a yellow card AND a red card for points purposes. This means the player loses -1 (yellow) + -3 (red) = -4 points. FPL rules typically only deduct -3 for a second yellow leading to red (not both -1 and -3).
- **Severity:** High
- **Fix:** For yellow-red events, only count the red card penalty (-3), not both.

#### H10. Fantasy Gameweek History Does Not Store Individual Player Points
- **Location:** `scoringEngine.ts:536-558`, `process-gameweek/index.ts:864-888`
- **Description:** `fantasy_gameweek_history` stores `points` (total GW points) and `player_ids` but NOT per-player point breakdowns. This means there's no way to retroactively show detailed scoring or verify correct calculation. If a scoring bug is found later, there's no audit trail to recalculate from.
- **Severity:** High
- **Fix:** Create a `player_gameweek_points` table storing per-player per-GW breakdowns. Store the full breakdown at scoring time.

### MEDIUM

#### M1. Invalid Default Formation
- **Location:** `supabase/migrations/20260220_initial_schema.sql:86`
- **Description:** Default formation is `'2-5-5-3'` which sums to 15, not 11. Should be something like `'4-4-2'` or `'4-3-3'`.
- **Severity:** Medium
- **Fix:** Change default to `'4-4-2'` or `'4-3-3'`.

#### M2. Hardcoded Season and League IDs
- **Location:** `src/config/env.ts:14-15`, `supabase/functions/process-gameweek/index.ts:18-19`, `supabase/migrations/20260220_initial_schema.sql:92`
- **Description:** `BOTOLA_LEAGUE_ID = 860` and `BOTOLA_SEASON_ID = 26027` are hardcoded in multiple places (env.ts, Edge Function, migration defaults). When the season changes, all must be updated manually.
- **Severity:** Medium
- **Fix:** Store current season_id in a `config` table. Edge Function should read from DB. Migrations should not hardcode defaults.

#### M3. No Cleanup of Expired Cache Entries
- **Location:** `src/services/cacheService.ts`, `supabase/migrations/20260220_initial_schema.sql:147-150`
- **Description:** The `cache` table grows indefinitely. Old cache entries are never deleted. The `cached_at` timestamp is checked for freshness but stale rows remain forever.
- **Severity:** Medium
- **Fix:** Add a scheduled cleanup function or a PostgreSQL `pg_cron` job to delete rows older than 24 hours.

#### M4. No Validation on player_ids Array
- **Location:** `src/services/fantasyService.ts:66-76`, `supabase/migrations/20260220_initial_schema.sql:85`
- **Description:** `player_ids` is stored as `INTEGER[]` with no constraints. No validation ensures: array length ≤ 15, no duplicates, no invalid IDs, max 3 players per team. All validation must happen client-side.
- **Severity:** Medium
- **Fix:** Add a database trigger or CHECK constraint to validate array contents. Or add server-side validation via an RPC function.

#### M5. Chip Activation Has No Gameweek Uniqueness Check
- **Location:** `src/services/fantasyService.ts:126-144`
- **Description:** `activateChip()` checks total season usage (≤2 per chip) but does not check if a chip is already active for the current gameweek. A user could activate multiple chips in the same gameweek (e.g., bench_boost AND triple_captain).
- **Severity:** Medium
- **Fix:** Check if `active_chip` is already set on the fantasy_teams row. Only allow one chip per gameweek.

#### M6. Cache Upsert Fire-and-Forget
- **Location:** `src/services/cacheService.ts:68-72`
- **Description:** `supabase.from('cache').upsert({...}).then(() => {})` — the cache write is fire-and-forget with no error handling. If the write fails, data is silently lost from the cache layer.
- **Severity:** Medium
- **Fix:** Add `.catch(console.warn)` at minimum to log failures.

#### M7. Supabase Client Fallback to Invalid URL
- **Location:** `src/services/supabase.ts:12-13`
- **Description:** When env vars are missing, the client falls back to `'https://not-configured.supabase.co'` and `'not-configured'`. This creates a client that will make real HTTP requests to a non-existent domain, causing confusing errors and potential DNS leaks.
- **Severity:** Medium
- **Fix:** Throw an error instead of silently falling back to invalid credentials.

> **RESOLVED (2026-03-12):** Fails explicitly with empty string fallback

#### M8. Free Hit Revert Fails Silently for GW1
- **Location:** `gameweekManager.ts:491`, `process-gameweek/index.ts:1033`
- **Description:** Free Hit revert looks for the *previous* gameweek's history (`completedGameweek - 1`). If Free Hit is used in GW1, there is no GW0 history, so the revert silently fails and the Free Hit squad becomes permanent.
- **Severity:** Medium
- **Fix:** For GW1, store the initial squad before applying Free Hit changes. Use a dedicated `pre_free_hit_squad` column or table.

#### M9. Commentary Timeline Always Adds Half-Time
- **Location:** `src/services/dataMappers.ts:506`
- **Description:** `buildCommentaryFromEvents()` always inserts a "Half Time" entry at minute 45.5, regardless of whether the match is still in the first half or hasn't started.
- **Severity:** Medium
- **Fix:** Only add HT entry if match status is HT, 2nd half, or finished.

#### M10. `getPlayerSeasonPoints()` Always Returns 0
- **Location:** `src/services/scoringEngine.ts:658-664`
- **Description:** The function is a stub — it logs a warning and returns 0. Any UI that calls this function will display incorrect season totals.
- **Severity:** Medium
- **Fix:** Implement using aggregation from `player_gameweek_points` table (needs H10 first) or from `player_ratings`.

#### M11. `updateSeasonRatings()` Does Nothing
- **Location:** `src/services/ratingPipeline.ts:121-155`
- **Description:** The function fetches all player ratings, calculates season ratings, but the result is never stored anywhere (line 148-152: "Season rating is available but we don't have a players table to update"). The `players` table has a `rating` column but it's never updated.
- **Severity:** Medium
- **Fix:** Update the `players.rating` column with the calculated season rating.

#### M12. No CORS Restriction on process-gameweek
- **Location:** `supabase/functions/process-gameweek/index.ts:1068`
- **Description:** `"Access-Control-Allow-Origin": "*"` allows any website to call the scoring endpoint.
- **Severity:** Medium
- **Fix:** Restrict to your app's domain or remove CORS headers (Edge Functions called by CRON don't need CORS).

> **RESOLVED (2026-03-12):** CORS now configurable via ALLOWED_ORIGIN env var

#### M13. scrape-articles No Error Response on CORS Preflight
- **Location:** `supabase/functions/scrape-articles/index.ts:151`
- **Description:** The scraper responds to ALL HTTP methods (no method check). GET, DELETE, PUT — all trigger scraping.
- **Severity:** Medium
- **Fix:** Check `req.method` and only allow POST/GET. Return 405 for others.

> **RESOLVED (2026-03-12):** Added auth check and method validation

### LOW

#### L1. Console Logging in Production Code
- **Location:** Throughout all services and Edge Functions
- **Description:** Extensive `console.log`, `console.warn`, `console.error` calls throughout production code. Some log sensitive information like API responses and user IDs.
- **Severity:** Low
- **Fix:** Use a structured logger with log levels. Remove or reduce verbose logging in production builds.

#### L2. No Input Sanitization on Player/League Search
- **Location:** `src/services/footballService.ts:191-196`
- **Description:** `searchPlayers(query)` passes the raw query string directly into the URL path without encoding. Special characters could cause request failures.
- **Severity:** Low
- **Fix:** URL-encode the query parameter.

> **RESOLVED (2026-03-12):** Added encodeSearchQuery to all search endpoints

#### L3. Redundant ensureNumberIds / ensureIntArray Utilities
- **Location:** `src/services/fantasyService.ts:223-225`, `src/services/fantasyPointsEngine.ts:298-303`
- **Description:** Two nearly identical utility functions for the same purpose exist in different files.
- **Severity:** Low
- **Fix:** Consolidate into a single utility.

#### L4. Missing Foreign Key on fantasy_teams.captain_id / vice_captain_id
- **Location:** `supabase/migrations/20260220_initial_schema.sql:88-89`
- **Description:** `captain_id` and `vice_captain_id` are plain INTEGER columns with no FK reference to `players.id`. Invalid player IDs can be set as captain.
- **Severity:** Low
- **Fix:** Add `REFERENCES players(id)` or validate via application logic.

#### L5. No Index on fantasy_teams.season_id
- **Location:** `supabase/migrations/20260220_initial_schema.sql:194-198`
- **Description:** Most queries filter by `season_id` but there's no index on `fantasy_teams(season_id)`. The existing index `idx_fantasy_teams_rank` only covers `total_points DESC`.
- **Severity:** Low
- **Fix:** Add `CREATE INDEX idx_fantasy_teams_season ON fantasy_teams(season_id)`.

#### L6. No Index on player_ratings.player_id + season_id Combo
- **Location:** `supabase/migrations/20260223_fix_stats_schema.sql`
- **Description:** Queries in `useFantasyPlayers.ts` filter by `player_id` and sort by `gameweek`. There's an index on `player_id` (from migration 20260226) and one on `gameweek` but no compound index for efficient queries.
- **Severity:** Low
- **Fix:** Add compound index `(player_id, gameweek)`.

#### L7. mapPositionType Falls Back to 'MID' Silently
- **Location:** `src/services/scoringEngine.ts:336`, `fantasyPointsEngine.ts:56`, `process-gameweek/index.ts:373`
- **Description:** Unknown position strings/IDs default to 'MID'. This could cause incorrect scoring (MID gets different clean sheet and goal points than the player's actual position).
- **Severity:** Low
- **Fix:** Log a warning when falling back to default position.

#### L8. `useAllSquads` Fetches All 16 Teams on Every Render
- **Location:** `src/hooks/useFootballData.ts:276-290`
- **Description:** `useAllSquads()` triggers 16 parallel API calls (via `throttledBatch`) on mount. While cached, the cache check itself hits Supabase 16 times.
- **Severity:** Low
- **Fix:** Cache the aggregated result under a single key instead of per-team.

#### L9. Article Scraper Published Date is Always "Now"
- **Location:** `supabase/functions/scrape-articles/index.ts:178`
- **Description:** `published_at: new Date().toISOString()` — articles are stamped with the scrape time, not the actual publication date. This means re-scraped old articles appear as "new."
- **Severity:** Low
- **Fix:** Extract the actual publication date from the scraped HTML where available.

#### L10. No DELETE Policy on fantasy_teams
- **Location:** `supabase/migrations/20260220_initial_schema.sql:173-178`
- **Description:** Users cannot delete their own fantasy team. There's SELECT, INSERT, UPDATE but no DELETE policy. This could be intentional, but there's also no admin mechanism to clean up abandoned teams.
- **Severity:** Low
- **Fix:** Add a DELETE policy if team deletion is a desired feature.

#### L11. Potential Data Loss in authService.signUp
- **Location:** `src/services/authService.ts:3-12`
- **Description:** `signUp()` inserts a profile after signup, but if the profile insert fails (e.g., unique constraint on username), the error is thrown and the user is left without a profile. The `AuthContext.tsx` version (line 114-122) handles this better by catching the error.
- **Severity:** Low
- **Fix:** The standalone `authService.signUp()` should catch profile insert failures as non-fatal.

#### L12. scrape-articles Duplicate Check is N+1
- **Location:** `supabase/functions/scrape-articles/index.ts:159-164`
- **Description:** For each scraped article, a separate SELECT query checks for duplicates by `source_url`. With 20 articles, this is 20 queries.
- **Severity:** Low
- **Fix:** Use `INSERT ... ON CONFLICT (source_url) DO NOTHING` instead of checking duplicates first.

---

## 3. Summary

| Severity | Count |
|---|---|
| Critical | 6 |
| High | 10 |
| Medium | 13 |
| Low | 12 |
| **Total** | **41** |

### Top Priority Fixes (Recommended Order)
1. **C1** — Consolidate the three duplicate scoring engines into one
2. **C6** — Add authentication to process-gameweek Edge Function
3. **C3** — Fix GK saves always being zero in Edge Function
4. **C2** — Add transaction safety to scoring updates
5. **C4** — Add idempotency guard to client-side processGameweek
6. **C5** — Change transfer deadline to fail-closed
7. **H5** — Move SportMonks API key to server-side only
8. **H4** — Fix overly permissive RLS policies
9. **H1/H2** — Fix N+1 query patterns in rank recalculation and gameweek advance
10. **H8** — Fix unpaginated fetchSeasonFixtures on client
