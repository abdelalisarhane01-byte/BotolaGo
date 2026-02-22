# Botola Go — FPL Clone Gap Analysis & Complete Fix Spec

> **Date:** February 22, 2026
> **Reference:** 218 Premier League FPL iOS screenshots vs 33 Botola Go screenshots
> **Goal:** Make Botola Go match FPL's quality, features, and polish screen-for-screen
> **RULE:** NO MOCK DATA anywhere. All data from SportMonks API or Supabase. If data isn't available, show empty state — never fake data.

---

## GAP 1: FANTASY PITCH — PLAYER JERSEYS (Biggest Visual Gap)

**FPL:** Shows actual team jersey images on the pitch for every player. Each player has their real club's kit shirt displayed. This makes the pitch look premium and professional.

**Botola Go:** Shows plain colored circles with a single letter. This looks amateur compared to FPL.

**Fix:** 
- For each Botola Pro team, create a jersey/kit SVG component using the team's primary and secondary colors from SportMonks data
- Each jersey should be a simple shirt shape (like FPL's) filled with the team's main color, with the team abbreviation or number on front
- Map each player on the pitch to their team's jersey component
- Below the jersey show: Player surname, price, and points (like FPL)
- The jersey doesn't need to be a photo — a colored shirt SVG matching team colors is sufficient and looks great

**Files to create:** `components/PlayerJersey.tsx` — takes teamId, returns colored shirt SVG
**Files to modify:** Fantasy pitch screen — replace colored circles with PlayerJersey

---

## GAP 2: FANTASY HUB SCREEN — Missing Features

**FPL Fantasy Hub has:**
- Team name banner at top (clickable, shows "Mobbin →")
- Gameweek badge ("Gameweek 21")
- Deadline display ("Saturday, 13 Jan at 19:00")
- 6 action buttons in 3x2 grid:
  - Pick Team | Transfers
  - Fixtures | Fixture Difficulty Rating
  - Player Statistics | Set Piece Takers
- Fantasy Draft banner
- Leagues & Cups section (General Leagues list with rank + name, Join/Configure buttons)
- News & Video carousel at bottom
- Notifications section (push + email toggles)
- Follow FPL social links

**Botola Go Fantasy Hub has:**
- Title "Fantasy Botola Go"
- Progress bar
- 3 stat boxes (Transfers, Bank, Top Pts)
- 3 menu items (Create/Edit Team, Fixture Difficulty, Help & Rules)
- Top Players table

**Missing — Must Add:**
1. **Team Name banner** at top — shows user's fantasy team name (from FANTASY-5 in previous spec), clickable to view team
2. **Gameweek badge + Deadline** — pull current gameweek and next deadline from fixture data
3. **Transfers button** — links to dedicated transfer screen (separate from "Create/Edit Team")
4. **Player Statistics button** — links to player stats browser with search, filters
5. **Leagues & Standings section** — show user's rank in Overall league, plus any joined leagues. "Join League" and "Create League" buttons
6. **Chips section** — show 4 chips with uses remaining (see GAP 4)
7. Remove "Top Players" table from main hub (move to Player Statistics screen)

---

## GAP 3: FANTASY TRANSFERS SCREEN

**FPL Transfers Screen has:**
- Header: "Transfers" with Reset button
- Gameweek deadline display
- Squad / List toggle tabs
- Info bar: Free Transfers count | Wildcard status | Cost | Bank
- Full pitch view with jerseys (same as Pick Team but in transfer mode)
- Tapping a player shows transfer arrow icon, opens replacement picker
- "Add Player" + "Next" buttons at bottom

**Botola Go:** Has no dedicated transfer screen at all.

**Fix — Create TransfersScreen.tsx:**
- Match FPL's layout exactly
- Show current squad on pitch with jerseys
- Tap player → shows "Transfer Out" option → opens player picker filtered by same position
- Top bar shows: Free Transfers (1), Wildcard (Available/Used), Cost (0/-4/-8 etc.), Bank
- "Reset" button to undo all pending transfers
- "Confirm Transfers" button
- Track transfers in Supabase:

```sql
CREATE TABLE IF NOT EXISTS fantasy_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  gameweek INT NOT NULL,
  player_out_id INT NOT NULL,
  player_in_id INT NOT NULL,
  transfer_cost INT DEFAULT 0, -- 0 for free, -4 for paid
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## GAP 4: CHIPS SYSTEM

**FPL:** Has Wildcard, Free Hit, Bench Boost, Triple Captain chips. Status shown on Transfers screen and in Fantasy hub.

**Botola Go:** No chips at all.

**Fix — Add chips (each usable TWICE per season):**

1. **Wildcard** — Unlimited free transfers, permanent squad changes
2. **Free Hit** — Unlimited free transfers for 1 GW only, squad reverts after
3. **Bench Boost** — All 15 players score (including bench 4)
4. **Triple Captain** — Captain gets 3x points instead of 2x

**UI Implementation:**
- Add "Chips" card on Fantasy Hub showing 4 chip icons with uses remaining (e.g., "2/2 remaining")
- On Transfers screen, show chip activation button
- When chip is active, show banner: "🃏 Wildcard Active — Unlimited Free Transfers"
- Grey out fully used chips

**Supabase table:** (from previous spec)
```sql
CREATE TABLE IF NOT EXISTS fantasy_chips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  chip_type TEXT NOT NULL,
  gameweek INT NOT NULL,
  activated_at TIMESTAMPTZ DEFAULT now(),
  season_id INT NOT NULL
);
```

---

## GAP 5: LEAGUES & STANDINGS

**FPL has:**
- Leagues & Cups tab with toggle
- Join Leagues + Configure Leagues buttons
- General Leagues list (Second Chance, Club-specific, Gameweek, Overall, Country)
- Broadcaster League
- Each league shows Rank and League Name

**Botola Go:** No leagues at all.

**Fix — Create LeaguesScreen.tsx:**
- **Overall League** — Auto-joined, all Botola Go users ranked by total points
- **Country League** — Auto-joined, users from same country
- **Club League** — Auto-joined based on favourite team selection
- **Gameweek League** — Rankings for current gameweek only
- **Private Leagues** — Users can create and join with a code
  - Create: Enter league name → get share code
  - Join: Enter code → join league

**Each league entry shows:** Rank, Movement arrow (up/down/same), Team Name, Manager Name, GW Points, Total Points

**Supabase tables:**
```sql
CREATE TABLE IF NOT EXISTS fantasy_leagues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE, -- null for auto leagues, share code for private
  league_type TEXT NOT NULL, -- 'overall', 'country', 'club', 'gameweek', 'private'
  created_by UUID REFERENCES auth.users(id),
  season_id INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fantasy_league_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID REFERENCES fantasy_leagues(id),
  user_id UUID REFERENCES auth.users(id),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(league_id, user_id)
);
```

---

## GAP 6: PLAYER PHOTOS

**FPL:** Shows player headshot photos everywhere — search results, squad lists, match squads, Man of the Match, comparison screen.

**Botola Go:** No player photos anywhere.

**Fix:** 
- SportMonks API includes player `image_path` in player data
- When fetching squad data, include the `image_path` field
- Create a `PlayerPhoto` component that shows the SportMonks image with a fallback (colored circle with initials if no photo)
- Use PlayerPhoto in: Fantasy squad list, Player Search results, Stats screens, Player Profile

---

## GAP 7: MATCH DETAIL SCREEN

**FPL Match Detail has:**
- Countdown timer to kickoff (Days, Hours, Mins, Secs)
- Team abbreviations with large crests
- Score / kickoff time display
- Half-time score
- Goal scorers with minute + assist info
- "View all cards" expandable
- Kick Off time, Date, Venue, Attendance, Referee
- Match Highlights section (club news links)
- Bottom tabs: Latest | Stats | Line-ups | Related

**Botola Go Match Detail:** Has basic commentary timeline. Missing most of the above.

**Fix — Enhance MatchDetailScreen:**
1. Add countdown timer for upcoming matches (Days/Hrs/Min/Sec)
2. Show venue, date/time, referee (from SportMonks fixture data `venue`, `referee`)
3. Goal scorers list with minute and assist player
4. Cards section (yellow/red cards from events data)
5. Add tabs at bottom: Events | Stats | Line-ups
6. **Line-ups tab** — Show both teams' starting XI in formation layout with player names + numbers (from SportMonks lineups endpoint)
7. **Stats tab** — Show match stats (possession, shots, corners, fouls — from SportMonks statistics endpoint)

---

## GAP 8: PLAYER COMPARISON

**FPL:** Has a full Player Comparison screen — pick 2 players, compare stats side by side with season selectors. Categories: Attack, Defence, Team Play, Discipline.

**Botola Go:** No comparison feature.

**Fix — Create PlayerComparisonScreen.tsx:**
- Two player selector slots at top
- Season filter dropdown
- Side-by-side stat table with categories:
  - **Attack:** Goals, Assists, Shots, Shots on target, Big chances created
  - **Defence:** Tackles, Interceptions, Clearances, Blocked shots, Clean sheets
  - **Discipline:** Yellow cards, Red cards, Fouls, Offsides
- Pull data from SportMonks player statistics endpoint
- Access from Stats tab → "Player Comparison" menu item

---

## GAP 9: PLAYER STATISTICS BROWSER

**FPL has:**
- Search bar at top
- Season / Club / Position filter dropdowns
- Full player list with photos, name, position
- "+" button to add to comparison

**Botola Go:** Has a basic player search but it's limited.

**Fix — Enhance PlayerSearchScreen:**
- Add search bar at top (already exists)
- Add filter row: Season | Club (all 16 teams) | Position (GKP/DEF/MID/FWD)
- Show player photo, full name, position in each row
- Add "Compare" button that navigates to comparison screen
- Pull from SportMonks squad data for ALL 16 teams
- Sort by: Total Points, Price, Goals, Assists, Rating

---

## GAP 10: ONBOARDING — TEAM LOGOS + "GENERAL FAN" OPTION

**FPL:** Favourite Team grid shows real team crests in white cards. Has a "General Premier League Fan" option with PL lion logo for neutral fans.

**Botola Go:** Shows colored circles with text abbreviations.

**Fix:**
- Use `<TeamLogo>` component (already working on other screens) in FavouriteTeamScreen
- Add a "General Botola Fan" option with the Botola Go app icon/logo for users who don't have a specific team
- Each team card should be a white rounded rectangle with logo + team name (matching FPL layout)

---

## GAP 11: HOME/LATEST SCREEN — ARTICLE QUALITY

**FPL:** Hero article with large real photo, headline, subtitle, author. Two featured cards below with real photos + category badges. News items at bottom.

**Botola Go:** Articles exist but images are blank/dark.

**Fix:**
- Add gradient backgrounds per category as fallback (already in previous spec)
- Category badges with colors: MATCH REPORT (blue), FANTASY (purple), TRANSFERS (orange), PREVIEW (green)
- Ensure article layout matches FPL: hero card full-width with image, then 2-column featured cards below

---

## GAP 12: SET PIECE TAKERS (Nice to Have)

**FPL:** Shows which players take corners, free kicks, and penalties for each team.

**Botola Go:** Doesn't have this.

**Fix (Phase 3+):** Would require manual data curation since SportMonks may not have set piece taker data. Park for now, but add a "Set Piece Takers" button in Fantasy hub that shows "Coming Soon."

---

## GAP 13: FIXTURES DISPLAY

**FPL Fixtures:**
- Grouped by date (Saturday 13 January, Sunday 14 January, etc.)
- Show local time for each match
- Team name + crest on both sides
- Sponsor logo under each match
- "View all fixtures" button

**Botola Go Fixtures:** Shows fixtures but team names truncate.

**Fix:**
- Use short team names to prevent truncation
- Group fixtures by matchday date (not just matchweek number)
- Show kickoff time in local timezone
- Ensure all fixtures from matchweek 1 to present are browsable

---

## GAP 14: FULL MOCK DATA PURGE (Repeated from previous spec — CRITICAL)

Before implementing ANY of the above, PURGE ALL mock data:
- Fantasy player pool: Must come from SportMonks squads for all 16 teams
- Player ratings: Must come from rating algorithm based on real match data, or be hidden
- Articles: Add proper gradient fallbacks
- Videos section: REMOVE entirely
- History screen: Mark as curated static data
- Any hardcoded player names, stats, prices — DELETE

---

## EXECUTION ORDER FOR CLAUDE CODE

**Round 1 — Data Foundation:**
1. Purge ALL mock data across entire codebase
2. Fetch complete squads for all 16 teams from SportMonks (400+ players)
3. Include player `image_path` in all player data
4. Fix all team logos (teamLookup.ts for all 16 teams)
5. Fix team name truncation with short names

**Round 2 — Fantasy Core:**
6. Create PlayerJersey component (colored SVG shirts per team)
7. Replace colored circles with jerseys on fantasy pitch
8. Redesign Fantasy Hub to match FPL (6 buttons, team name, GW deadline, chips card, leagues)
9. Create Transfers screen (full transfer flow with free/paid transfers)
10. Implement 4 Chips (Wildcard, Free Hit, Bench Boost, Triple Captain × 2 uses each)
11. Create Leagues screen (Overall, Club, Private with join codes)
12. Add Team Name input during fantasy onboarding
13. Create Fantasy Leaderboard/Standings

**Round 3 — Enhanced Screens:**
14. Add PlayerPhoto component using SportMonks image_path
15. Enhance Match Detail (countdown, venue, referee, goals list, Line-ups tab, Stats tab)
16. Create Player Comparison screen
17. Enhance Player Search with filters (Season/Club/Position)
18. Fix onboarding to use real team logos + add "General Botola Fan" option
19. Fix article cards with gradient backgrounds + category badges

**Round 4 — Polish:**
20. Fix all broken buttons/navigation (self-audit)
21. Fix More screen to show real user info
22. Hide developer tools
23. Remove Videos section
24. Add empty states for all screens
25. Run `npx tsc --noEmit` until 0 errors
26. Test with `npx expo start --tunnel --clear`

**Total: 26 items across 4 rounds**
