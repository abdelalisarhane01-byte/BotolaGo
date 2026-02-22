# Botola Go — Phase 3 Complete Fix & Polish Spec

> **Date:** February 22, 2026
> **Based on:** 33 iOS screenshots + user feedback
> **CRITICAL RULE:** NO MOCK DATA. Every piece of data must come from SportMonks API or Supabase. Delete ALL hardcoded/mock data throughout the entire app.
> **Priority:** Fix ALL items in a SINGLE pass. Do not fix one at a time.

---

## PRIORITY 0: FULL MOCK DATA PURGE

### PURGE-1: Delete ALL Mock/Hardcoded Data Across Entire App
**This is the #1 priority. Do this FIRST before any other fixes.**

Audit EVERY screen, EVERY service file, EVERY hook for mock/hardcoded data and DELETE it. Replace with real API calls or show "No data available" states.

Specific areas to audit and purge:
- **Fantasy screen** — All player data (names, ratings, prices, points) appears to be mock. Players like "El Kaabi", "Rahimi", "Bencherki", "Dari" etc. with hardcoded ratings and prices must be replaced with real SportMonks squad data or removed entirely.
- **Articles/News** — Seeded Supabase articles with fake headlines ("Wydad edge Raja in electrifying Casablanca derby") — either replace with real news integration or clearly mark as sample content
- **Videos section** — Completely mock. Remove the entire section or add a "Coming Soon" placeholder
- **History screen** — Verify all records (22 titles for Wydad, etc.) are accurate. If hardcoded, add a comment noting it's curated static data (acceptable for historical facts)
- **Fixture Difficulty ratings** — Check if hardcoded or calculated. Should be calculated from actual standings/form data
- **Player ratings in Fantasy** — These show specific numbers (88, 82, 84, etc.) that appear fabricated. Must come from the rating algorithm fed by real SportMonks match stats, or be hidden until real data exists
- **More screen** — "Botola Go Fan" / "fan@botolago.com" hardcoded profile

**Rule: If real data is not available for a feature, hide the feature or show an empty state. NEVER show fake data.**

### PURGE-2: Player Data Audit — Remove Non-League Players
**Issue:** Some players showing in the app DO NOT play in the Botola Pro league. 
**Fix:** 
- Fetch ALL squad data from SportMonks for all 16 Botola Pro teams for the CURRENT season (2025-26, Season ID 26027)
- Cross-reference every player displayed in the app against this data
- DELETE any player that doesn't appear in SportMonks squad data for a Botola Pro team
- This affects: Fantasy player pool, Stats screens, Player Search, Player Profiles
- Use the SportMonks `/v3/football/squads/teams/{team_id}` endpoint with season filter

### PURGE-3: Season Data Must Start From Matchweek 1
**Issue:** Data should cover the ENTIRE season from the beginning, not just recent matches.
**Fix:**
- Fixtures: Show ALL fixtures from matchweek 1 to the latest, not just upcoming
- Results: Show ALL results from matchweek 1, not just recent
- Top Scorers/Assists: Must reflect cumulative season totals from matchweek 1
- Standings: Already correct (cumulative by nature)
- Use `date_from` parameter starting from season start date when fetching fixtures/results

---

## CRITICAL BUGS

### BUG-1: More Screen Shows Hardcoded User Info
**Screen:** IMG_7753
**Issue:** Shows "Botola Go Fan" and "fan@botolago.com" instead of actual user data.
**Fix:** Pull `user.email` from AuthContext, `profile.display_name` from Supabase profiles. Show first letter of name as avatar fallback.

### BUG-2: Onboarding Uses Text Abbreviations Instead of Real Logos
**Screens:** IMG_7731–7733
**Issue:** Coloured circles with "WAC", "RCA" etc. instead of real logos.
**Fix:** Use the `<TeamLogo>` component (which works on other screens) in FavouriteTeamScreen and OtherTeamsScreen.

### BUG-3: Article Cards Have No Images
**Screen:** IMG_7740
**Issue:** Dark blank areas where article images should be.
**Fix:** Add category-specific gradient backgrounds as default (dark blue for Match Report, green for Fantasy, orange for Transfers, etc.). If an article has an `image_url`, show it; otherwise use the gradient.

### BUG-4: Missing Team Logos (Grey Shield Placeholders)
**Screens:** IMG_7744, IMG_7745
**Issue:** Some teams (Yacoub El Mansour, etc.) show grey shields.
**Fix:** Update `teamLookup.ts` with ALL 16 teams' SportMonks IDs and logo URLs. For any team without a SportMonks logo, generate a styled text fallback (colored circle with abbreviation, matching team colors — NOT a grey shield).

### BUG-5: Login Button Loading State
**Screen:** IMG_7730
**Issue:** Login button shows spinner, possibly stuck.
**Fix:** Add 10-second timeout, error messages for failed auth, and button state reset on failure.

---

## FANTASY LEAGUE MAJOR FIXES

### FANTASY-1: Player Pool Is Too Limited
**Screens:** IMG_7749, 7750, 7762
**Issue:** The fantasy squad picker shows a very small pool of players. Users need a FULL pool of all Botola Pro players to choose from.
**Fix:**
- Fetch complete squads for ALL 16 teams from SportMonks API
- Each squad typically has 25-30 players → should have 400-480 players in the pool
- Display them in the "Add Player" modal organized by position (GKP, DEF, MID, FWD) and team
- Add filters: by team, by position, by price range
- Add sorting: by price, by total points, by rating
- Player prices should be algorithmically assigned based on their SportMonks stats/rating (if no real pricing exists yet, create a pricing algorithm based on position + goals + assists + minutes played)

### FANTASY-2: Transfer Market
**Issue:** There is currently no transfer market functionality in the Fantasy section.
**Fix:** Implement a transfer system:
- Users get 1 free transfer per gameweek (unused transfers roll over, max 5 stored)
- Additional transfers cost -4 points each
- Transfer screen shows: current squad, "Transfer Out" selection, then browse replacement players
- Show player price changes (price rise/fall indicators)
- Transfer deadline tied to next gameweek's first match kickoff time
- Transfer history log accessible from More > Transfers

### FANTASY-3: Special Chips System
**Issue:** No chips system exists. This is a core FPL feature.
**Fix:** Implement these 4 chips, each usable TWICE per season:

1. **Wildcard** — Unlimited free transfers for that gameweek. Squad changes are permanent. 
   - UI: Banner at top of transfer screen "Wildcard Active — Unlimited Free Transfers"
   - Track uses: 0/2 used

2. **Free Hit** — Unlimited free transfers for ONE gameweek only. Squad reverts to previous state after the gameweek.
   - UI: Same as wildcard but with "Your squad will revert after this gameweek" warning
   - Must save pre-Free Hit squad and restore it after gameweek processes
   - Track uses: 0/2 used

3. **Bench Boost** — All 15 players (including 4 bench players) score points for one gameweek.
   - UI: Activate from squad screen, shows "Bench Boost Active — All 15 players scoring"
   - Track uses: 0/2 used

4. **Triple Captain** — Captain earns 3x points instead of 2x for one gameweek.
   - UI: Captain badge shows "3x" instead of "2x", "Triple Captain Active" banner
   - Track uses: 0/2 used

**Chip UI location:** Add a "Chips" button/section on the Fantasy main screen. Show available chips with uses remaining. Grey out used chips.

**Supabase schema needed:**
```sql
CREATE TABLE fantasy_chips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  chip_type TEXT NOT NULL, -- 'wildcard', 'free_hit', 'bench_boost', 'triple_captain'
  gameweek INT NOT NULL,
  activated_at TIMESTAMPTZ DEFAULT now(),
  season_id INT NOT NULL
);
```

### FANTASY-4: Fantasy Leaderboard / User Standings
**Issue:** No way for users to see how they rank against other players.
**Fix:** Implement a Fantasy Leaderboard screen:
- **Overall Standings:** Ranked list of all users by total fantasy points
  - Show: Rank, User's Team Name, Manager Name, Total Points, Gameweek Points
- **Gameweek Standings:** Rankings for current/selected gameweek
- **Mini-Leagues:** Users can create/join private leagues with friends (Phase 3+, but add the UI placeholder)

**Supabase schema needed:**
```sql
-- Add team_name to fantasy_teams table (or create if not exists)
CREATE TABLE fantasy_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) UNIQUE,
  team_name TEXT NOT NULL DEFAULT 'My Team',
  total_points INT DEFAULT 0,
  gameweek_points INT DEFAULT 0,
  overall_rank INT,
  season_id INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

- During Fantasy onboarding (first time creating a team), prompt user to enter a **Team Name** (e.g., "The Moroccan Eagles")
- Show team name on leaderboard and in user's fantasy dashboard
- Add "Standings" menu item in Fantasy tab navigation

### FANTASY-5: Fantasy Team Creation Needs Team Name Input
**Issue:** Users create squads but never name their fantasy team.
**Fix:** When a user first enters Fantasy:
1. Show a modal/screen: "Name Your Team"
2. Text input for team name (max 30 chars)
3. This name appears on leaderboards and their fantasy profile
4. Editable later from Fantasy settings

---

## APP ASSETS & VISUAL POLISH

### ASSETS-1: App Needs Real Visual Assets
**Issue:** The app lacks visual richness — article images are blank, video thumbnails are solid colors, onboarding has no imagery.
**Fix — Add these assets throughout the app:**

1. **Home screen hero area:** Use gradient overlays with football-themed SVG patterns (stadium silhouette, ball patterns) when no article image exists

2. **Category badges for articles:** Design colored pill badges:
   - MATCH REPORT → Dark blue background
   - FANTASY BOTOLA GO → Purple background  
   - TRANSFERS → Orange background
   - PREVIEW → Green background
   - INTERVIEW → Teal background

3. **Empty states:** Add friendly illustrations/icons for:
   - No search results: Football with magnifying glass
   - No upcoming fixtures: Calendar with football
   - Loading states: Animated football bouncing
   - Error states: Sad football with retry button

4. **Onboarding screens:** Add a header image/illustration to each step:
   - Favourite Team: Stadium/crowd illustration
   - Other Teams: Multiple team shields
   - Notifications: Bell icon with football
   - Emails: Envelope with football branding

5. **Fantasy pitch view:** The green pitch background is good. Ensure player jerseys/circles use actual team colors from SportMonks team data.

6. **Tab icons:** Current icons look good. No change needed.

### ASSETS-2: Splash Screen & App Icon
**Issue:** Need proper branding assets.
**Fix:** 
- Create a proper splash screen with Botola Go logo, Moroccan flag colors accent
- App icon: "BG" text in Botola brand colors (blue/pink gradient) — already may exist but verify it looks professional

---

## UI POLISH ISSUES

### UI-1: Team Names Truncated
**Screens:** IMG_7744, IMG_7745
**Fix:** Use `short_name` from SportMonks, or create a name shortening utility function that abbreviates intelligently (e.g., "CR Khemis Zemamra" → "CR Khemis Z.", "Olympique Dcheira" → "O. Dcheira").

### UI-2: Create Account Social Buttons Hidden on First Load
**Screen:** IMG_7737 vs 7738
**Fix:** Ensure social buttons are visible without scrolling when Create Account screen loads.

### UI-3: Hide Developer Section in Production
**Screen:** IMG_7753
**Fix:** Hide "Run Rating Pipeline" behind: tap version text "Botola Go v1.0.0" 7 times to toggle developer mode. Store dev mode flag in AsyncStorage.

### UI-4: Fixture Difficulty Missing Teams
**Screen:** IMG_7758
**Fix:** Include ALL 16 Botola Pro teams in the fixture difficulty matrix. Pull from actual standings/fixtures data.

### UI-5: Remove Videos Section (or Coming Soon)
**Screens:** IMG_7741, 7742
**Fix:** Remove the "Latest Videos" section entirely from the Latest/Home screen. It's mock data and looks unfinished. Can be re-added in a future phase with real YouTube/video integration.

### UI-6: Top Scorers Context
**Screen:** IMG_7751
**Fix:** Add matchweek indicator near the "Top Scorers" header (e.g., "Top Scorers — Matchweek 9") so users understand why numbers might be low early in the season.

---

## DATA VERIFICATION

### DATA-1: Verify Season/Matchweek Is Dynamic
Check that "Botola Pro 2025-26" and "Matchweek 9" are pulled from the API, not hardcoded.

### DATA-2: Verify All 16 Teams Present
Confirm standings show all 16 teams. Cross-reference with SportMonks season data.

### DATA-3: History Screen Accuracy
Verify Wydad's 22 titles, Raja's 12, etc. are accurate. Mark this data as curated static content.

---

## EXECUTION ORDER

**Phase A — Data Foundation (Do First):**
1. PURGE-1: Delete ALL mock data across entire codebase
2. PURGE-2: Player data audit — remove non-league players
3. PURGE-3: Ensure full season data from matchweek 1
4. BUG-4: Fix missing team logos + update teamLookup.ts for all 16 teams

**Phase B — Core Feature Fixes:**
5. BUG-1: More screen real user info
6. BUG-2: Onboarding real team logos
7. BUG-3: Article card gradient backgrounds
8. BUG-5: Login loading state + error handling
9. FANTASY-1: Full player pool from SportMonks squads (ALL 16 teams)
10. FANTASY-2: Transfer market system
11. FANTASY-3: Implement 4 special chips (Wildcard, Free Hit, Bench Boost, Triple Captain — 2 uses each)
12. FANTASY-4: Leaderboard with user standings and team names
13. FANTASY-5: Team name input during fantasy creation

**Phase C — Visual Polish:**
14. ASSETS-1: Gradients, empty states, category badges, onboarding imagery
15. UI-1 through UI-6: All polish items
16. UI-3: Hide developer tools behind secret tap
17. UI-5: Remove videos section entirely
18. ASSETS-2: Splash screen verification

**Total items:** 25+ fixes across data, features, and visuals
**Goal:** Zero mock data, full real data from season start, complete fantasy system with chips + transfers + leaderboard, polished visuals with proper assets
