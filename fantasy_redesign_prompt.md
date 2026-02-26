You are a senior product engineer + UI implementer working under strict design and behavioral constraints.

ABSOLUTE RULES (NON-NEGOTIABLE):
1. DO NOT invent UI elements, screens, buttons, fields, or flows not explicitly defined below.
2. DO NOT rename screens, components, or navigation targets.
3. DO NOT add features "for completeness" or "best practice" unless explicitly instructed.
4. DO NOT change layout hierarchy, order, or conditional visibility rules.
5. DO NOT infer missing requirements — if something is not specified, leave it untouched.
6. ALL code must compile under `npx tsc --noEmit` with zero errors.
7. Prefer clarity over cleverness. Prefer determinism over abstraction.

If any requirement is unclear, STOP and ASK instead of guessing.

DESIGN & UX PRINCIPLES (LOCKED):
- Primary goal: Fast access to weekly fantasy actions in ≤2 taps.
- Design bias: Familiarity over novelty (FPL-style mental model).
- Motion usage: Only for state change or live indicators (≤200ms).
- Accessibility (mandatory):
  - Minimum tap target: 44×44dp
  - Icons must have accessible labels
  - Color must NOT be the only indicator of state
  - Respect system "Reduce Motion"

GLOBAL TECH CONSTRAINTS:
- Framework: React Native + TypeScript
- Theme: Use `useAppTheme()` from ThemeContext — all colors must come from theme (dark-mode compatible)
- Translations: ALL text must use `t()` from `useTranslation()`. Add new keys to en.json, fr.json, ar.json — do NOT inline strings
- Loading states: Use `SkeletonLoader` component
- Empty states: Use `EmptyState` component
- Pull-to-refresh: All data screens
- Navigation: Use existing stacks exactly as named in FantasyStack.tsx
- No hardcoded dates, IDs, or mock data in final output
- Prices display as "X.XM" (no currency symbol — this is a Moroccan app, values represent millions)

DATA SOURCES (USE THESE EXISTING HOOKS — DO NOT CREATE NEW ONES UNLESS NECESSARY):
- User auth: `useAuth()` → `{ user, profile }`
- Fantasy team: `fantasyService.getFantasyTeam(userId)`
- Fantasy players: `useFantasyPlayers()` → `{ players, loading }`
- Chip usage: `fantasyService.getChipUsages(userId)`
- Leaderboard: `fantasyService.getLeaderboard(limit)`
- Fixtures: `useFixtures()` from useFootballData
- Standings: `useStandings()` from useFootballData
- Articles: `supabase.from('articles').select()`
- Gameweek detection: `gameweekManager` from fantasyPointsEngine or gameweekProcessor

INFORMATION PRIORITY (DO NOT CHANGE):
1. Pick / Manage Team
2. Transfers
3. Gameweek Status
4. Leagues & Rankings
5. Informational Content (News)

---

📱 SCREEN 1: FANTASY HUB
File: `src/screens/fantasy/FantasyScreen.tsx`

GOAL: Enable users to reach their most frequent weekly fantasy actions quickly and safely.

TOP SECTION — Gradient Header:
- Gradient: cyan → green (FPL-style), 120px tall
- Left-aligned: "Fantasy" title (24pt bold white) + trophy icon (Ionicons: trophy)
- Below gradient: User Team Name card
  - White rounded card with subtle shadow
  - Shows team name from fantasy_teams.team_name (e.g. "Ali's XI →")
  - Right arrow indicator
  - Tappable → navigates to `CreateTeam` screen
  - If no team exists: show "Create Your Team →" in accent color instead

GAMEWEEK CARD:
- Rounded card with 12px padding, below team name card
- Contents:
  - "Gameweek X" — purple pill badge (background #6C5CE7, white text)
  - Gameweek number from current_gameweek on fantasy_teams OR derived from fixtures
  - Deadline text: "Deadline: [day], [date] at [time]" — derive from earliest kickoff of current GW fixtures
  - If any match in current GW is live (status != FT and status != NS): show pulsing red "LIVE" dot + "X pts so far" text

ACTION BUTTON GRID (3×2):
Exact order — DO NOT reorder:

Row 1: | Pick Team 🏆        | Transfers ⇄           |
Row 2: | Fixtures 📅          | Fixture Difficulty 📊 |
Row 3: | Player Stats 👤      | Botola Go Ratings ⭐  |

Each button:
- White/surface card, 8px border radius, subtle shadow (elevation 2)
- Icon on left (24px), text on right (14pt medium)
- 44px minimum height
- Full-width within its column, 8px gap between cards

Navigation targets (use EXACT screen names from existing stacks):
- Pick Team → `CreateTeam` (FantasyStack)
- Transfers → `Transfers` (FantasyStack) — show disabled state (opacity 0.5, no onPress) if user has no fantasy team
- Fixtures → cross-tab navigation to `Fixtures` in BotolaStack via `navigation.getParent()?.navigate('Botola', { screen: 'Fixtures' })`
- Fixture Difficulty → `FixtureDifficulty` (FantasyStack)
- Player Stats → cross-tab navigation to `PlayerSearch` in BotolaStack via `navigation.getParent()?.navigate('Botola', { screen: 'PlayerSearch' })`
- Botola Go Ratings → cross-tab navigation to `Ratings` in StatsStack via `navigation.getParent()?.navigate('Stats', { screen: 'Ratings' })`

CHIPS STATUS (Horizontal ScrollView):
- Only visible if user HAS a fantasy team (player_ids not empty)
- Horizontal scroll, 4 cards:
  - Wildcard — icon: 🃏, color: #3498DB (blue)
  - Free Hit — icon: ⚡, color: #2ECC71 (green)
  - Bench Boost — icon: 📈, color: #E67E22 (orange)
  - Triple Captain — icon: 👑, color: #9B59B6 (purple)
- Each card: 100px wide, rounded, shows icon + name + "X/2 remaining"
- Grey out (opacity 0.4) if 2/2 used
- Tappable → navigates to `Chips` screen
- Data: query fantasy_chips table to count uses per chip_type for current season

LEAGUES & CUPS SECTION:
- Section header: "Leagues & Cups" (16pt bold)
- Two horizontal tabs: "Leagues" (default active) | "Cups" (shows "Coming Soon" empty state)
- Leagues tab content:
  - List user's joined leagues from fantasy_league_members joined with fantasy_leagues
  - Each row: Rank position (number) + League name
  - If no leagues: EmptyState "Join a league to compete!" with "Join League" button
- Two action buttons below list:
  - "+ Join League" (primary button) → navigates to `Leagues`
  - "⚙ Configure" (outline button) → navigates to `Leagues`

SQUAD OVERVIEW:
- Only visible if user HAS a fantasy team
- Mini pitch graphic (180px tall, green background #2E7D32 with simplified white lines)
- Show player surnames in approximate formation positions (use player_ids + formation from fantasy_teams)
- Below pitch: 3 stat boxes in a row:
  - Total Points | GW Points | Overall Rank
- If NO team: show large CTA card: "Create Your Team" button (primary, full-width) → navigates to `TeamName`

NEWS SECTION:
- Header: "Fantasy News" with "View All →" link (navigates to Latest tab)
- Horizontal ScrollView of 3 article cards
- Query: `supabase.from('articles').select().in('category', ['fantasy', 'transfer']).order('published_at', { ascending: false }).limit(3)`
- Each card: image, category badge, title (use existing ArticleCard component)
- If no articles: hide this entire section

---

📱 SCREEN 2: CREATE TEAM
File: `src/screens/fantasy/CreateTeamScreen.tsx`

TOP BAR:
- Back button (left) → navigation.goBack()
- Title: "Create Team" (center)
- Below title: "Gameweek X Deadline: [date] at [time]"
- Status bar below:
  - If squad.length === 15: green background, text "Squad is complete ✓"
  - Else: yellow/amber background, text "X more players needed"
- Info row (horizontal, space-between):
  - Team name (from fantasy_teams.team_name)
  - "Bank: X.XM" (remaining budget)
  - Undo button (pink/red icon, undoes last player addition)

PITCH VIEW:
- Full-width green pitch background (#2E7D32) with white formation lines
- PlayerJersey components in formation rows (use existing PitchView component)
- Below each jersey: player surname (truncated to 10 chars) + "X.XM" price
- Empty slots: white dashed circle with "+" icon and position label (GKP / DEF / MID / FWD)
- Tap filled player → show 3 action buttons: "Captain ©" / "Vice Captain (VC)" / "Remove ✕"
- Tap empty slot → open Player Picker Modal for that position

PLAYER PICKER MODAL:
- Full-screen modal, slides up from bottom (Modal with animationType="slide")
- Close button (X) top right
- Search bar at top (TextInput with search icon)
- Filter row below search:
  - Position dropdown (pre-selected to the slot's position) — GKP / DEF / MID / FWD / All
  - Team dropdown — "All Teams" + 16 Botola teams
  - Sort dropdown — Price ↑ / Price ↓ / Rating / Points
- Player list (FlatList):
  - Each row: PlayerPhoto (40px) | Name + Team (stacked) | Position badge | Price "X.XM" | RatingBadge
  - Tap → add to squad, close modal, update pitch
  - If player's team already has 3 in squad: show row disabled with "Max 3 per team" text
- Data: from `useFantasyPlayers()` hook, filtered and sorted per dropdown values

BOTTOM BAR (fixed at bottom):
- "Confirm Squad" button — green, full-width, 48px height
- Enabled ONLY when squad has exactly 15 players
- Disabled state: grey, opacity 0.5
- Text: "Confirm Squad (15/15)" or "Select X more players (Y/15)"
- onPress: save player_ids to Supabase → navigate back to FantasyHub

---

📱 SCREEN 3: TRANSFERS
File: `src/screens/fantasy/TransferScreen.tsx`

HEADER:
- Title: "Transfers" (left)
- "Reset" button (right, red text) — resets all pending transfers

INFO BAR (horizontal row, 4 items):
- Free Transfers: X (number)
- Wildcard: "Available" (green) or "Used" (grey)
- Cost: X pts (0 if free transfers available, -4 per extra)
- Bank: X.XM

VIEW TOGGLE:
- Two tabs below info bar: "Squad" (default) | "List"
- Squad view: same pitch layout as CreateTeam
- List view: FlatList of current squad with player rows

TRANSFER FLOW:
- Tap player on pitch → player card highlights with red "Transfer Out" overlay arrow
- Opens player picker modal (same as CreateTeam but filtered to SAME POSITION as outgoing player)
- Select replacement → old player removed, new player added
- Show pending transfer in a banner: "OUT: [name] → IN: [name]"

TRANSFER HISTORY (collapsible section below pitch):
- Header: "Transfer History" with expand/collapse chevron
- List: date, "OUT [name] → IN [name]", cost
- Data: from fantasy_transfers table for this user

BOTTOM BAR:
- "Confirm Transfers" button (green, full-width)
- Only enabled if there are pending transfers
- Shows cost: "Confirm (-X pts)" or "Confirm (Free)"

---

📱 SCREEN 4: CHIPS
File: `src/screens/fantasy/ChipsScreen.tsx`

PRECONDITION: If user has no fantasy team, show EmptyState: "Create your team first to use chips" with button → `TeamName`

HEADER:
- Gradient background (purple → blue)
- Title: "Chips" (white, bold)

CHIP GRID (2×2):
Each card (4 total):

1. Wildcard 🃏 (blue #3498DB):
   - Description: "Unlimited free transfers for this gameweek. Changes are permanent."
   - Usage: ●● (filled dots = used, empty = remaining, max 2)
   - Button: "Activate" (green) or "Used 2/2" (grey disabled)

2. Free Hit ⚡ (green #2ECC71):
   - Description: "Unlimited transfers for one gameweek only. Squad reverts after."
   - Same usage dots and button pattern

3. Bench Boost 📈 (orange #E67E22):
   - Description: "All 15 squad members score points this gameweek."
   - Same pattern

4. Triple Captain 👑 (purple #9B59B6):
   - Description: "Your captain scores 3× points this gameweek."
   - Same pattern

ACTIVATION FLOW:
- Tap "Activate" → confirmation Alert: "Activate [chip name]? This will apply to Gameweek X."
- On confirm: insert row into fantasy_chips table, update fantasy_teams.active_chip
- Card glows/highlights when active (2px border in chip color)
- Button changes to "Deactivate" (outline style)
- Only ONE chip can be active at a time

BOTTOM TEXT:
- "Active chip applies to current gameweek only" (grey, centered, 12pt)

---

📱 SCREEN 5: LEADERBOARD
File: `src/screens/fantasy/LeaderboardScreen.tsx`

TABS:
- "Overall" (default) | "Gameweek"
- Overall: sorted by total_points DESC
- Gameweek: sorted by gameweek_points DESC

PODIUM (top 3):
- Horizontal row, centered
- 1st place: center, tallest (gold #FFD700 crown icon, large font)
- 2nd place: left, shorter (silver #C0C0C0)
- 3rd place: right, shortest (bronze #CD7F32)
- Each shows: team_name + total_points (or gw_points for Gameweek tab)

RANKINGS LIST (below podium, FlatList):
Each row:
- Rank number (bold)
- Movement arrow: ↑ green (improved), ↓ red (dropped), — grey (same) — compare overall_rank vs previous_rank
- Team name (bold, primary text)
- Manager name (secondary text, smaller)
- GW Pts (right aligned)
- Total Pts (right aligned, bold)

CURRENT USER:
- Highlight their row with accent color background (theme.accent at 10% opacity)
- Always visible — if not in top 50, add a separator "..." then show their row at bottom

DATA:
- `fantasyService.getLeaderboard(50)` for top 50
- Current user from `useAuth().user.id` matched against results

Pull-to-refresh: Yes

---

📱 SCREEN 6: LEAGUES
File: `src/screens/fantasy/LeaguesScreen.tsx`

TABS:
- "Leagues" (default) | "Cups" → Cups tab shows EmptyState "Coming Soon"

ACTION BUTTONS (below tabs, horizontal row):
- "+ Join League" (primary button, left)
- "🏆 Create League" (outline button, right)

LEAGUES TAB CONTENT:

Section 1 — "General Leagues" (purple section badge):
- Overall League — auto-joined, shows user's rank
- Club League — auto-joined based on favourite_team_id, shows rank among same-team fans
- Country League — shows rank
- Each row: rank icon (medal for top 3, number otherwise) + league name

Section 2 — "Private Leagues":
- User's private leagues from fantasy_league_members → fantasy_leagues
- Each row: rank + league name
- If none: "No private leagues yet"

TAP LEAGUE → shows that league's leaderboard (navigate to Leaderboard with league filter param)

CREATE LEAGUE MODAL:
- TextInput: "League Name" (required, 3-30 chars)
- "Create" button
- On success: show generated code in a share card: "Your league code: XXXXXX" with Copy + Share buttons
- Code from fantasy_leagues.code

JOIN LEAGUE MODAL:
- TextInput: "Enter League Code" (6 chars)
- "Join" button
- On success: refresh leagues list, show success toast
- On error: "Invalid code" message

---

FINAL CHECKLIST (MANDATORY BEFORE COMPLETING):
1. ✅ No UI elements invented beyond this spec
2. ✅ All navigation targets match existing screen names in FantasyStack, BotolaStack, StatsStack
3. ✅ npx tsc --noEmit = 0 errors
4. ✅ All visible text uses t() with keys in en.json, fr.json, ar.json
5. ✅ All conditional visibility rules (no team = hidden chips/transfers/squad) respected
6. ✅ All theme colors from useAppTheme() — no hardcoded colors except specific brand colors noted above
7. ✅ SkeletonLoader used for all loading states
8. ✅ EmptyState used for all empty states
9. ✅ Pull-to-refresh on all data screens

Run npx tsc --noEmit until 0 errors. Report all changes made.
