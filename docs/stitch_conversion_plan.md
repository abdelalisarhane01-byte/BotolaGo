# Stitch Design → React Native Conversion Plan

> Generated from Stitch project **Botola Go News Feed** (ID: `11338989034020743593`)
> Design files: `docs/designs/*.png` (screenshots) + `docs/designs/*.html` (Tailwind HTML source)

---

## Screen Mapping

| # | Stitch Screen | Design Files | Target File | Action | Priority |
|---|---|---|---|---|---|
| 1 | Botola Go News Feed | `botola-go-news-feed.png/.html` | `src/screens/latest/LatestScreen.tsx` | REWRITE (537 lines) | **P0** |
| 2 | Player Profile Ayoub El Kaabi | `player-profile.png/.html` | `src/screens/players/PlayerProfileScreen.tsx` | REWRITE (140 lines) | **P0** |
| 3 | Fantasy Team Builder | `fantasy-team-builder.png/.html` | `src/screens/fantasy/CreateTeamScreen.tsx` | REWRITE (784 lines) | **P0** |
| 4 | Transfers & Scout Hub | `transfers-scout-hub.png/.html` | `src/screens/fantasy/TransferScreen.tsx` | REWRITE (694 lines) | **P0** |
| 5 | Fantasy Hub Ali's XI | `fantasy-hub.png/.html` | `src/screens/fantasy/FantasyScreen.tsx` | REWRITE (937 lines) | **P0** |
| 6 | Gameweek 21 Points Breakdown | `gameweek-points-breakdown.png/.html` | `src/screens/fantasy/PointsScreen.tsx` | NEW FILE | **P1** |
| 7 | Global League Leaderboard | `global-league-leaderboard.png/.html` | `src/screens/fantasy/LeaderboardScreen.tsx` | REWRITE (385 lines) | **P1** |
| 8 | Player Selection List | `player-selection-list.png/.html` | `src/screens/fantasy/PlayerPickerScreen.tsx` | NEW FILE | **P1** |
| 9 | Private Leagues Management | `private-leagues-management.png/.html` | `src/screens/fantasy/LeaguesScreen.tsx` | REWRITE (662 lines) | **P2** |
| 10 | Create a Private League | `create-private-league.png/.html` | `src/screens/fantasy/CreateLeagueScreen.tsx` | NEW FILE | **P2** |

---

## Design System (from Stitch Tailwind configs)

### Colors
| Token | Value | Usage |
|---|---|---|
| `primary` | `#0055FF` | Buttons, links, active states, headers |
| `background-light` | `#f5f6f8` | Page background (light mode) |
| `background-dark` | `#0f1623` | Page background (dark mode) |
| `surface-light` | `#ffffff` | Card backgrounds (light) |
| `surface-dark` | `#1a2433` | Card backgrounds (dark) |
| `pitch-green` | `#3D8B37` | Pitch background gradient |
| `botola-purple` | `#7c3aed` | GW badge, LIVE indicator, analysis tags |
| `botola-green` | `#16a34a` | Transfers button, success states |

### Typography
- **Font family**: Lexend (maps to system font in RN — use default or Inter)
- **Hero**: 24px bold (player name), 20px bold (section titles)
- **Headers**: 16-18px bold
- **Body**: 13-14px semibold
- **Labels**: 10-11px medium uppercase tracking-wide
- **Tiny**: 8-9px (pitch player names, prices)

### Spacing & Sizing
- **Card padding**: 12-16px
- **Section gaps**: 12-16px
- **Row heights**: 52px (fixtures, leaderboard), 72px (league items)
- **Button heights**: 44-48px primary, 32-36px secondary
- **Avatar sizes**: 96px hero, 40px pitch, 32px list, 24px inline
- **Jersey/kit size**: 48px pitch, 40px bench

---

## Per-Screen Conversion Specs

### Screen 1: Botola Go News Feed → `LatestScreen.tsx` (P0)

**Design ref**: `docs/designs/botola-go-news-feed.png`

**Sections (top to bottom)**:
1. **Header bar** — "BOTOLA GO" logo + search icon, sticky, white bg with backdrop blur
2. **Hero Article** — 220px rounded-xl card, bg-image with gradient overlay `from-black/90 via-black/40 to-transparent`, category pill (primary bg), title 20px bold white, date 12px slate-300
3. **Matchweek** — "Matchweek 18" 18px bold + "View all" link, then fixture rows:
   - 52px height, white card, team logo (24px circle) + name + time badge (bordered, slate-50 bg) + away name + logo
   - 3 fixtures shown
4. **League Table** — Gradient header `from-primary to-blue-600` with "LEAGUE TABLE" white uppercase, then table: #/Team (logo 20px + name)/PL/GD/PTS — 5 rows
5. **Top Rated This Week** — Horizontal scroll, 100px wide cards, 64px player photo circle with ring-2 ring-primary for #1, rating badge (absolute bottom-right), player name + team below
6. **Latest News** — Vertical list, each: 80px square thumbnail left + category tag (primary) + title 14px bold + time 12px

**Data hooks**: `useLatestFeed()` (articles, fixtures, standings, topRated)
**Navigation**: Tap article → ArticleDetail, tap fixture → MatchDetail, tap table → StandingsScreen, tap player → PlayerProfile

---

### Screen 2: Player Profile → `PlayerProfileScreen.tsx` (P0)

**Design ref**: `docs/designs/player-profile.png`

**Sections**:
1. **Hero** — gradient `from-primary to-secondary (#001133)`, 96px photo circle bordered white, team logo badge (24px) bottom-right, player name 24px bold white, team name blue-100, position/nationality/number pills (white/10 bg, white text)
2. **Key Stats Row** — White card with 4 columns: Apps/Goals/Assists/Rating, dividers between, rating in green bg pill
3. **Fantasy Card** — Header with "Fantasy" + "GW 24" pill, 3-col grid: Price/Owned/Points, "Add to Squad" primary button full-width
4. **Form Guide** — Horizontal scroll of GW rating circles (40px), color-coded: green ≥7, yellow 6-7, red <6, grey = no data
5. **Upcoming Fixtures** — Horizontal scroll of 100px cards: GW label, opponent code + H/A badge, difficulty bar (red/green/yellow, 4px height)
6. **Season Stats** — Table rows: stat label left, value right bold, divide-y. Stats: Appearances, Goals, Assists, Yellow Cards (with card icon), Red Cards, Minutes Played, Shots on Target

**Data hooks**: Player data from `useFootballData()` or Supabase `players` + `player_ratings` tables
**Navigation**: Back arrow, Share button

---

### Screen 3: Fantasy Team Builder → `CreateTeamScreen.tsx` (P0)

**Design ref**: `docs/designs/fantasy-team-builder.png`

**Sections**:
1. **Header** — "Create Team" centered, back arrow
2. **Deadline info** — "Gameweek 21 Deadline: 15 Feb 2026 at 19:00" 12px center
3. **Status pill** — Green "Squad is complete" or amber "X more needed"
4. **Stats bar** — Team name | Bank | Undo button — grey bg row
5. **Pitch** — Green gradient `#3D8B37→#2f6b2a`, field markings (center circle, penalty areas, midline) at 30% opacity, formation layout:
   - GK (1) → DEF (4) → MID (4) → FWD (2)
   - Each player: 48px jersey image, position/captain/vice badge, name pill (dark bg with blur, 9px bold white), price (8px slate-300)
   - Empty slot: dashed circle with "+" icon
6. **Bench** — Grey bg bar, "BENCH" label, 4 slots horizontal with 40px jerseys, 70% opacity
7. **Bottom bar** — "Add Player" outline button + "Confirm Team" primary button

**Key interactions**: Tap player → show info/remove, tap empty → open PlayerPicker, drag bench↔pitch for substitutions

---

### Screen 4: Transfers & Scout Hub → `TransferScreen.tsx` (P0)

**Design ref**: `docs/designs/transfers-scout-hub.png`

**Sections**:
1. **Header overlay** — Over stadium bg, "TRANSFERS HUB" white uppercase, back + help buttons
2. **Info bar** — Frosted glass card (white/10 bg, backdrop-blur), 3 stats: Free (white)/Cost (red-400)/Bank (green), vertical separators
3. **Squad view** — Stadium bg (55vh), pitch lines, players shown as circles (80px forwards, 64px mids) with photos, red X badge for removal, yellow warning for injured, empty = dashed circle with "+" and position label
4. **Scout panel** — Slides up (rounded-t-3xl), "The Scout" title + filter icon, search input (rounded-2xl, 48px), filter tabs (All Players/Watchlist/History, pill buttons), player cards in 2-col grid:
   - 2rem rounded card, player photo (96px rounded-2xl), team badge bottom-left, name bold, position label, Form + Price stats
   - Add button (green circle top-right), injured = greyed out + lock
5. **Bottom bar** — Reset button (square) + "Confirm Team" green full-width with pts badge

---

### Screen 5: Fantasy Hub → `FantasyScreen.tsx` (P0)

**Design ref**: `docs/designs/fantasy-hub.png`

**Sections**:
1. **Header** — Primary bg, "Fantasy" white 20px bold centered, back arrow, chat icon
2. **Team Banner** — White card, avatar (48px circle), team name 18px bold + edit icon, rank + points 12px, "BOTOLA PRO" badge right
3. **Gameweek Card** — Dark gradient `from-slate-900 to-slate-800`, blur glow accent, "Gameweek 21" 18px bold, LIVE purple pill (animate-pulse) + "In Progress", deadline right, 3-col stats grid:
   - Average (slate-700/50 bg), Highest (slate-700/50, primary text), My Pts (primary bg, white text, shadow)
4. **Action Grid 3×2** — 3 columns, gap-3:
   - Row 1 (colored): My Team (primary), Transfers (green), Points (purple) — icon in white/20 circle + uppercase label
   - Row 2 (outline): Leagues, Ranks, Chips — icon in slate + uppercase label, white bg with border
5. **Leagues & Cups** — Card with Leagues|Cups tabs (border-b-2 active indicator), league rows: movement arrow (green up/red down/grey dash) + name + type label + rank right + movement text, "View all leagues" link at bottom
6. **News & Tips** — Horizontal scroll, 200px wide cards: 100px image with gradient overlay + category badge (Scout/Injury/Analysis), title 14px bold 2-line clamp, time 10px

**Data hooks**: `useAuth()`, fantasy_teams, chips, leagues, gameweek data
**Navigation**: My Team → CreateTeam, Transfers → TransferScreen, Points → PointsScreen, Leagues → LeaguesScreen, Ranks → LeaderboardScreen, Chips → ChipsScreen

---

### Screen 6: Gameweek Points Breakdown → `PointsScreen.tsx` (P1) — NEW

**Design ref**: `docs/designs/gameweek-points-breakdown.png`

**Sections**:
1. **Header** — "Gameweek 21 Points" centered, back arrow
2. **Summary stats** — 4-col grid card: Total (primary, 24px bold)/Avg/High/Rank, border-l separators
3. **Pitch view** — Green gradient with field markings, 4-4-2 formation, each player: 40px photo circle with border, name pill below, points badge (absolute top-right, 20px circle): green ≥5, yellow 2-4, primary for captain (×2). Captain "C" overlay on photo.
4. **Bonus Points System** — Card, star icon + title, horizontal scroll of bonus players: photo 40px + name + BPS value, gold/silver/bronze badge
5. **Breakdown list** — Per-player rows: color bar left (primary=captain, green=played, grey=bench), name + C/V badge + position label, points bold right + detail text ("+3 Bonus", "1 Assist", "Clean Sheet"), chevron_right
6. **Bench section** — Same format but 60% opacity, grey color bars

---

### Screen 7: Global League Leaderboard → `LeaderboardScreen.tsx` (P1)

**Design ref**: `docs/designs/global-league-leaderboard.png`

**Sections**:
1. **Header** — "Botola Go Global League" centered, back arrow
2. **User Status Card** — primary/5 bg with border, decorative blur circles, "Your Rank" label + rank 30px bold primary + movement pill (green), 2-col: Total Points + GW Points, user avatar circle
3. **Leaderboard header** — "Leaderboard" + search button
4. **Table header** — Grid 12-col: Pos(2)/Team & Manager(6)/GW(2)/TOT(2), 10px uppercase grey, sticky
5. **Table rows** — 52px height: Top 3 get trophy icons (gold/silver/bronze), rank 4+ get number, team name 14px semibold + manager 11px secondary, GW pts center, total pts right bold
6. **Ellipsis separator** — 3 dots when skipping ranks
7. **Current user row** — Highlighted primary-accent/10 bg, left blue border bar, rank in primary color
8. **Neighbors** — Rows above/below user's rank

---

### Screen 8: Player Selection List → `PlayerPickerScreen.tsx` (P1) — NEW

**Design ref**: `docs/designs/player-selection-list.png`

**Sections**:
1. **Header** — "Select Player" centered, back arrow
2. **Search bar** — Input with search icon + filter button (primary/10 bg)
3. **Position filters** — Horizontal pills: All (dark bg, white text, active), GKP/DEF/MID/FWD (grey bg)
4. **Sort bar** — "Sorted by:" label + "Price ▼" primary link
5. **Column header** — Grid: Player/Price/Points/Add, 10px uppercase
6. **Player rows** — Grid layout, each row: jersey/photo 32px circle (with status dot: green=fit, yellow=doubt, red=injured) + name 14px bold + team/position 10px, price, points (primary), add button (32px primary circle with "+" or green checkmark if already selected). Selected row: primary/5 bg, greyed out
7. **Scroll** — FlatList with pull-to-refresh

---

### Screen 9: Private Leagues Management → `LeaguesScreen.tsx` (P2)

**Design ref**: `docs/designs/private-leagues-management.png`

**Sections**:
1. **Header** — "Private Leagues" centered, "+" add button right
2. **Action cards** — 2-col grid: Create League (add_circle icon, primary/10 bg circle) + Join League (group_add icon)
3. **Your Leagues** — "Your Leagues" + "See All", league cards: 72px height, league image/avatar 48px rounded-lg, name 14px bold, "Xth of Y members" 12px, "View" button (primary/10 bg, primary text)
4. **Invitations** — "Invitations" + red count badge, invitation card: user avatar + invite text + league name bold + member count, Accept (primary) + Decline (grey) buttons

---

### Screen 10: Create a Private League → `CreateLeagueScreen.tsx` (P2) — NEW

**Design ref**: `docs/designs/create-private-league.png`

**Sections**:
1. **Header** — "Cancel" text left, "Create a League" centered
2. **Progress dots** — Active (primary, wide) + inactive (primary/20, small)
3. **League Details** — Section title 18px bold, white card with "League Name" label + text input (48px, edit icon right)
4. **League Type** — Radio selection cards: Classic League (leaderboard icon, primary/10 bg) + Head-to-Head (soccer icon, orange/10 bg), selected = primary border + ring-1, icon + title + description
5. **Scoring Starts** — "Start Gameweek" label + select dropdown (48px, chevron icon)
6. **Bottom bar** — Fixed, "Next Step →" primary button full-width, 48px, shadow

---

## Shared Components to Reuse/Create

| Component | Location | Used By |
|---|---|---|
| `PlayerPhoto` | `src/components/player/PlayerPhoto.tsx` | Screens 2, 3, 4, 5, 6, 7, 8 |
| `JerseyImage` | `src/components/JerseyImage.tsx` | Screens 3, 4 |
| `RatingBadge` | `src/components/common/RatingBadge.tsx` | Screens 1, 2, 6 |
| `PitchView` | `src/components/fantasy/PitchView.tsx` | Screens 3, 6 |
| `PlayerSlot` | `src/components/fantasy/PlayerSlot.tsx` | Screens 3, 6 |
| `TeamLogo` | `src/components/common/TeamLogo.tsx` | Screens 1, 2, 7 |
| NEW: `StatRow` | `src/components/common/StatRow.tsx` | Screen 2 (player stats table) |
| NEW: `FormGuide` | `src/components/player/FormGuide.tsx` | Screen 2 (GW rating circles) |
| NEW: `FixtureCard` | `src/components/common/FixtureCard.tsx` | Screens 1, 2 |
| NEW: `BonusRow` | `src/components/fantasy/BonusRow.tsx` | Screen 6 |

## Navigation Changes

| Route | Screen | Stack |
|---|---|---|
| `PointsScreen` | NEW → register in FantasyStack | Fantasy |
| `PlayerPickerScreen` | NEW → register in FantasyStack | Fantasy |
| `CreateLeagueScreen` | NEW → register in FantasyStack | Fantasy |

## Execution Order

1. **P0 batch** (5 screens): FantasyScreen → CreateTeamScreen → TransferScreen → LatestScreen → PlayerProfileScreen
2. **P1 batch** (3 screens): PointsScreen (new) → LeaderboardScreen → PlayerPickerScreen (new)
3. **P2 batch** (2 screens): LeaguesScreen → CreateLeagueScreen (new)
4. **Translation pass**: Add all new `t()` keys to en.json, fr.json, ar.json
5. **TypeScript verification**: `npx tsc --noEmit` after each screen

## Rules

- All colors via `useAppTheme()` — no hardcoded hex except brand constants
- All text via `t()` from i18next — no hardcoded strings
- Preserve ALL existing business logic (hooks, Supabase queries, navigation)
- Only change layout, styling, and component structure
- Every screen must handle: loading (skeleton), error (retry), empty (message), data
- Row heights: 40-52px max for data rows
- Card padding: 12-16px
- Full-width layout, no narrowed content
