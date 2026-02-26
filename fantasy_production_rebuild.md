# BOTOLA GO Fantasy — Production-Grade Rebuild

This must look and behave like a shipped, production fantasy football platform.
The benchmark is Fantasy Premier League (FPL). Match their information density.
Avoid large empty spaces. Every pixel must earn its place.

## ABSOLUTE RULES
1. DO NOT invent features not specified below
2. DO NOT add decorative whitespace — pack information tightly
3. ALL text uses t() translations — add new keys to en/fr/ar.json
4. ALL colors from useAppTheme() — zero hardcoded hex except brand constants
5. npx tsc --noEmit = 0 errors when complete
6. Every screen must handle: loading (skeleton), error (retry), empty (message), and data states

## BRAND CONSTANTS (use everywhere)
- Primary: #0055FF
- GW Badge: #6C5CE7 (purple)
- Success/Confirm: #10B981
- Danger/Remove: #EF4444
- Chip colors: Wildcard #3498DB, Free Hit #2ECC71, Bench Boost #E67E22, Triple Captain #9B59B6

---

## SCREEN 1: FANTASY HUB (FantasyScreen.tsx)

Reference: FPL screenshot 133 — tightly packed, zero wasted space.

### IF USER HAS NO TEAM:
Show ONLY: gradient header + "Create Your Fantasy Team" CTA card + Help & Rules link. Nothing else.

### IF USER HAS A TEAM:
Full dense layout, everything visible on scroll:

**A) HEADER BAND (48px, no gradient — just brand blue #0055FF)**
- Left: "Fantasy" title, 20px bold white
- Right: notification bell icon (white)

**B) TEAM NAME BANNER (40px, surface card, full-width)**
- Team name centered, 16px bold, tappable → CreateTeam
- Right arrow "→" indicator
- No padding waste — tight

**C) GAMEWEEK BLOCK (compact card, 8px padding)**
- Row 1: "Gameweek X" purple pill (6C5CE7) centered, 12px
- Row 2: "Gameweek X Deadline: Saturday, 22 Feb at 19:00" — 12px, secondary color
- If any GW match is live: red pulsing dot + "X pts" on the right
- NO large spacing between rows — 4px gaps max

**D) ACTION BUTTONS — 3×2 GRID (NO icons, text only, compact like FPL)**
Each button: surface card, 1px border, 40px height, 12px text, centered.
Top row gets PRIMARY colored background (like FPL's teal):
```
| 🏆 Pick Team          | ⇄ Transfers           |  ← PRIMARY BG, white text
| Fixtures              | Fixture Difficulty     |  ← surface bg, primary text  
| Player Statistics     | Botola Go Ratings      |  ← surface bg, primary text
```
- Pick Team → CreateTeam
- Transfers → Transfers (grey out if no team)
- Fixtures → BotolaStack Fixtures (cross-tab)
- Fixture Difficulty → FixtureDifficulty
- Player Statistics → BotolaStack PlayerSearch (cross-tab)
- Botola Go Ratings → StatsStack Ratings (cross-tab)
- Gap between buttons: 6px
- Top two buttons taller (44px) and colored, bottom four smaller (38px) and white

**E) LEAGUES & CUPS (card, tight table)**
Match FPL screenshot 134 EXACTLY:
- Card with light border
- Header inside card: "Leagues & Cups" bold 14px
- Tabs: "Leagues" | "Cups" (Cups = Coming Soon)
- Below tabs: "+ Join Leagues" and "⚙ Configure Leagues" buttons, side by side, outline style, 32px height
- Section badge: "General Leagues" (green pill, like FPL)
- Table header: "Rank" | "League" — grey, 10px uppercase
- Rows: Rank (—), Movement (—), League Name — 13px, 40px row height
  - Overall
  - [Favourite Team] Club League
  - Gameweek X
- Section badge: "Private Leagues" (blue pill)
- Private league rows or "No private leagues"
- TIGHT spacing — match FPL density. No 16px padding between rows.

**F) NEWS & VIDEO (horizontal scroll)**
- Header: "News & Video" bold 14px + "View All →" right-aligned link
- 2-3 horizontal cards (150px wide): image + title
- Filter: category IN ('fantasy', 'transfer')
- Card height: 140px total. Image 80px, title 2 lines below.

**G) HELP SECTION (at bottom)**
- Row: "Help & Rules" → HelpRules screen
- 8px top margin, that's it

TOTAL: Everything visible within ~2.5 screen scrolls. NO empty space.

---

## SCREEN 2: CREATE TEAM (CreateTeamScreen.tsx)

Reference: FPL screenshot 131

**HEADER BAR (compact, 3 rows):**
Row 1: "Create Team" title centered, back button left
Row 2: "Gameweek X Deadline: [date] at [time]" — 11px secondary
Row 3: Status pill — green "Squad is complete" or amber "X more needed"

**INFO ROW (single line, space-between):**
Left: "Team Name" label + value (bold, primary)
Center: "Bank" label + "£X.Xm" value (bold)
Right: "Undo" button (pink/salmon background, like FPL)

**PITCH (full-width, compact)**
- Green pitch background with white goal area lines
- Formation rows: 2 GKP → 5 DEF → 5 MID → 3 FWD
- Each player slot:
  - Team jersey (PlayerJersey component, 36px tall)
  - Name below: 9px, surname only, truncated to 10 chars, colored background pill matching team
  - Price below name: 9px, "£X.X" format
  - Empty slot: dashed outline circle + "+" + position abbreviation
- Tap filled → show action sheet: Captain / Vice Captain / Remove
- Tap empty → open position-filtered player picker
- COMPACT: minimize vertical spacing between rows. Match FPL — jerseys almost touching.

**PLAYER PICKER MODAL:**
- Slide-up modal, near full screen
- Title: "Add [POSITION]" + X close button
- Search bar (compact, 36px height)
- Filter row: Team dropdown + Sort dropdown (side by side)
- Count: "X players" in secondary text
- Player list (FlatList, tight rows 52px each):
  - Position badge (colored pill, 24x18px)
  - Player name (bold 13px) + Team short name below (11px secondary)
  - Rating badge (colored circle)
  - Price "X.Xm" (bold)
  - "+" add button (green circle, 28px)
- If max 3 per team reached: row greyed out, shows "Max 3"

**BOTTOM BAR (fixed):**
- Left: "Confirm team" text (grey when incomplete)
- Right: "Save" button (green pill) — only active when 15 selected

---

## SCREEN 3: TRANSFERS (TransferScreen.tsx)

**HEADER:** "Transfers" + "Reset" button (right, red text)

**INFO BAR (single compact row, 4 stats):**
- Free Transfers: X
- Wildcard: Available/Used
- Cost: X pts
- Bank: X.Xm
Each stat: label 9px grey on top, value 13px bold below. Separated by thin vertical lines.

**VIEW TOGGLE:** "Squad" | "List" tabs (compact, 32px height)

**Squad view:** Same pitch layout as Create Team but:
- Tap player → red "transfer out" arrow overlay
- Opens picker filtered to same position
- Pending transfers shown as highlighted players

**List view:** Table with columns: Player | Pos | Price | Pts | Sell
- Compact rows, 44px height
- Sell button (red outline, small)

**TRANSFER LOG (collapsible):**
- "Transfer History ▾" header
- Compact rows: date | OUT name → IN name | cost

**BOTTOM:** "Confirm Transfers" green button (shows cost)

---

## SCREEN 4: CHIPS (ChipsScreen.tsx)

Gate: If no team → EmptyState "Create your team first"

**Layout: 2×2 grid, compact cards (no gradient header)**

Each chip card (equal size):
- Top: emoji icon (24px) + chip name (13px bold) on same line
- Middle: 1-line description (10px, secondary, max 2 lines)
- Bottom row: usage dots ●● + "Activate" button (or "Used" grey)
- Card bg: very subtle tint of chip color (5% opacity)
- Border: 1px chip color at 20% opacity
- Active chip: solid 2px border + glow shadow
- Card height: ~100px, no taller

Below grid: "Active chip applies to current gameweek only" — 10px centered grey

---

## SCREEN 5: LEADERBOARD (LeaderboardScreen.tsx)

**Tabs: "Overall" | "Gameweek" — compact (32px)**

**NO podium graphic — just a dense table like FPL.**

**Table header row:** # | Team | GW | Tot
- 10px uppercase grey, sticky

**Table rows (44px each, tight):**
- Rank number (bold)
- Movement: ▲ green / ▼ red / — grey (tiny, 8px)
- Team name (13px bold, truncate)
- Manager name (10px secondary, below team name)
- GW points (12px)
- Total points (13px bold)

**Current user row:** highlighted with primary at 5% opacity bg
**If user not in top 50:** separator "..." then their row pinned at bottom

FlatList with getItemLayout for smooth scrolling. Pull-to-refresh.

---

## SCREEN 6: LEAGUES (LeaguesScreen.tsx)

Match FPL screenshot 134 EXACTLY.

**Tabs:** Leagues | Cups (Cups = Coming Soon)

**Action buttons (compact, side by side):**
- "+ Join League" (outline, 36px)
- "🏆 Create League" (outline, 36px)

**Sections (tight table layout):**
- "General Leagues" green pill section header
- Table: Rank | Movement | League Name — 40px rows
- "Private Leagues" blue pill section header
- Private league rows or empty message

**Create modal:** Name input → "Create" → show code with Copy button
**Join modal:** Code input → "Join" → success/error feedback

---

## CRITICAL DENSITY RULES

1. **Row heights:** Data rows = 40-48px. Never 60px+.
2. **Section gaps:** 12px between sections. Never 24px+.
3. **Card padding:** 10-12px internal. Never 16px+.
4. **Font sizes:** Labels 10-11px. Body 12-13px. Headers 14-16px. Hero 18-20px max.
5. **Button heights:** Primary 44px. Secondary 36px. Compact 32px.
6. **No orphan sections:** If there's only 1 item, don't give it a whole card with massive padding.
7. **Horizontal space:** Use full width. Don't center-narrow content to 80% width.
8. **Scrollable, not paged:** Everything in one ScrollView. No pagination unless data is 50+ items.

If you can see white space bigger than 16px that doesn't serve a purpose, you've failed the density test.

---

## EXECUTION ORDER

1. FantasyScreen.tsx — complete rebuild
2. CreateTeamScreen.tsx — density pass + pitch fixes
3. TransferScreen.tsx — density pass + info bar
4. ChipsScreen.tsx — compact grid rebuild
5. LeaderboardScreen.tsx — dense table (remove podium)
6. LeaguesScreen.tsx — match FPL table layout
7. Add all new translation keys to en.json, fr.json, ar.json
8. npx tsc --noEmit = 0 errors
9. Report all changes

REMEMBER: This is a production fantasy football platform. Not a prototype. Not a demo. Production.
