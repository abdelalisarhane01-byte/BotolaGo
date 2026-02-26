# SPRINT A — VISUAL FOUNDATION

You are a senior React Native engineer. This sprint has 3 tasks. Complete them in order. After each task, run `npx tsc --noEmit` and fix all errors before moving to the next task.

---

## TASK 1: PLAYER PHOTOS EVERYWHERE

### 1A. Update the players table
Run this SQL migration against Supabase (use the existing supabase client or provide the SQL):

```sql
ALTER TABLE players ADD COLUMN IF NOT EXISTS image_path TEXT;
```

### 1B. Fetch player photos from SportMonks
Create a script `src/scripts/updatePlayerPhotos.ts` that:
1. Fetches all players from Supabase `players` table
2. For each player, calls SportMonks API: `https://api.sportmonks.com/v3/football/players/{sportmonks_id}?api_token=YOUR_KEY&include=`
3. Extracts `image_path` from the response
4. Updates the player row in Supabase with the `image_path`
5. Logs progress: "Updated 1/383: Mohamed Nahiri - https://cdn.sportmonks.com/..."

BUT FIRST — check if the players table already has a `sportmonks_id` or `id` column that matches SportMonks player IDs. If the `id` column IS the SportMonks ID, use it directly. If not, we need to match by name+team.

**Alternative faster approach:** If the player `id` in your table matches SportMonks IDs, use the batch endpoint:
`https://api.sportmonks.com/v3/football/squads/seasons/26027?api_token=YOUR_KEY&include=player`
This returns all squads for the season with player data including image_path in one call per team.

Run the script once to populate all 383 players.

### 1C. Update PlayerPhoto component
Find the existing `PlayerPhoto.tsx` component (or create one if it doesn't exist). Update it:

```typescript
// Props: { imageUrl?: string; playerName: string; teamColor?: string; size: number }
// If imageUrl exists and is not empty:
//   Show <Image source={{ uri: imageUrl, cache: 'force-cache' }} /> with borderRadius: size/2 (circular crop)
// If imageUrl is missing or fails to load:
//   Show the existing colored circle with initials fallback
```

The component must handle:
- `onError` callback to fall back to initials
- Loading state (subtle grey circle while loading)
- size prop controls width AND height
- Circular crop (borderRadius: size / 2)

### 1D. Display player photos in ALL these locations
Search the entire codebase for every place players are displayed. Update each to pass the `image_path` to PlayerPhoto:

1. **PlayerSearchScreen** — player list items: 40px photo left of name
2. **PlayerListItem component** — if this is shared, update it once
3. **CreateTeamScreen player picker** — 36px photo in the slide-up modal rows
4. **TransferScreen** — player rows in transfer list
5. **LeaderboardScreen** — if it shows player names, add tiny 24px photos
6. **RatingsScreen** — top rated players list: 40px photo
7. **TeamOfTheWeekScreen** — formation view: 32px photo on each slot
8. **PlayerProfileScreen / PlayerDetailScreen** — hero section: 80px photo
9. **StatsScreen** (top scorers, assists, clean sheets) — 36px photo per row
10. **MatchDetailScreen lineups** — 28px photo per player in lineup list

For the `useFantasyPlayers` hook and any other player hooks, make sure they return `image_path` from the query:
```typescript
const { data } = await supabase.from('players').select('*, image_path')
```

### 1E. Verification
After completing Task 1, show me:
- The PlayerPhoto component code
- One screenshot-worthy screen (PlayerSearchScreen) with the photo integration
- `npx tsc --noEmit` output = 0 errors

---

## TASK 2: TEAM JERSEYS ON FANTASY PITCH

### 2A. Download jersey images
SportMonks provides jersey/kit images for teams. Fetch them:

Option A — If SportMonks has jersey images in the team data:
`https://api.sportmonks.com/v3/football/teams/seasons/26027?api_token=YOUR_KEY&include=jerseys`

The jersey `image_path` will look like: `https://cdn.sportmonks.com/images/soccer/jerseys/...`

Option B — If jerseys are not available from SportMonks, use the team logo as a fallback displayed inside a shirt-shaped SVG/View.

### 2B. Create JerseyImage component
Create `src/components/JerseyImage.tsx`:

```typescript
interface JerseyImageProps {
  jerseyUrl?: string;
  teamName: string;
  teamColor?: string; // primary team color for fallback
  size?: number; // default 48
}
```

- If `jerseyUrl` exists: show the jersey image at specified size
- If not: show a simple shirt shape (View with backgroundColor = teamColor, rounded top corners, slightly wider at bottom) with team short name initials inside
- Must handle `onError` gracefully
- `cache: 'force-cache'` on all images

### 2C. Store jersey URLs
Add a `jersey_url` column to a teams table, or store it in a local mapping file:

Create `src/data/teamJerseys.ts`:
```typescript
// Map team_id to jersey image URL
export const TEAM_JERSEYS: Record<number, string> = {
  // Populate with actual SportMonks jersey URLs after fetching
  // team_id: 'https://cdn.sportmonks.com/images/soccer/jerseys/...'
};
```

Alternatively, if there's already a teams table in Supabase, add the column there.

### 2D. Update Fantasy Pitch View
Find the pitch/formation component used in:
- `CreateTeamScreen` (team builder)
- `TransferScreen` (squad view)
- `TeamOfTheWeekScreen` (best XI)

In each player slot on the pitch, replace the current colored circle/shape with:
```jsx
<JerseyImage 
  jerseyUrl={TEAM_JERSEYS[player.team_id]} 
  teamName={player.team_name}
  teamColor={player.team_color}
  size={48}
/>
```

Below each jersey, show:
- Player surname (truncated, fontSize 9, single line)
- Price or points pill (fontSize 9)

The pitch layout should match FPL screenshot reference:
- GKP row: 2 players (or 1 if 1 GKP in formation)
- DEF row: 3-5 players
- MID row: 3-5 players  
- FWD row: 1-3 players
- Each row evenly spaced horizontally
- Green pitch background with subtle field lines

### 2E. Verification
After completing Task 2, show me:
- The JerseyImage component code
- The updated pitch view code
- `npx tsc --noEmit` output = 0 errors

---

## TASK 3: RICH HOME FEED (LatestScreen Redesign)

### 3A. Redesign LatestScreen.tsx
Replace the current LatestScreen with a single ScrollView containing these sections in order:

#### Section 1: Hero Article
- Full width, height 220
- Background: article image (full bleed) with LinearGradient overlay (transparent → rgba(0,0,0,0.8))
- Over the gradient: category badge (small colored pill), title (white, bold, 18px, max 2 lines), date (muted, 12px)
- If no articles with images exist, show a branded placeholder with "BOTOLA GO" text
- Tappable → ArticleDetailScreen
- Use the first article from the articles table (ORDER BY published_at DESC LIMIT 1)

#### Section 2: Matchweek Fixtures
- Section header: "Matchweek XX" (bold, 16px) + "View all →" link on right
- Pull current matchweek from fixtures data (SportMonks or Supabase)
- Show max 3 upcoming/recent fixtures:
  - Each fixture row (height 52):
    - Home: short name (12px, right-aligned) + logo (24px)
    - Center: kickoff time "20:30" or score "2-1" (14px, bold) in a subtle bordered box
    - Away: logo (24px) + short name (12px, left-aligned)
  - Group by date if fixtures span multiple days (date header: "Saturday, 15 Feb" bold 13px)
- "View all fixtures →" button at bottom of section
- Tappable fixtures → MatchDetailScreen

#### Section 3: Mini League Table
- Section header: "League Table" with gradient banner (brand blue)
- Show top 5 teams only:
  - Each row (height 44):
    - Position number (width 24)
    - Movement indicator: ▲ green / ▼ red / • grey (width 20)
    - Team logo (24px) + team short name (flex 1)
    - PL (width 30) | GD (width 36) | PTS (width 30, bold)
  - Header row: Pos | Club | PL | GD | PTS (10px, muted, uppercase)
- "View full table →" link at bottom
- Tappable → TablesScreen

#### Section 4: Top Rated This Week
- Section header: "Top Rated This Week" 
- Horizontal scroll of 5 player cards (width 100, height 130):
  - Player photo (56px, circular)
  - Name (11px, single line, truncated)
  - Team short name (9px, muted)
  - Rating badge (colored, 12px bold)
- Pull from player_ratings table, current gameweek, ORDER BY average_rating DESC LIMIT 5
- Tappable → PlayerProfileScreen

#### Section 5: Latest News
- Section header: "Latest News" + "See all →"
- 3 article cards (not the hero article):
  - Horizontal layout: image (80x80, borderRadius 8) | title (13px, 2 lines) + source + date
  - Height: ~90px per card
  - Tappable → ArticleDetailScreen
- Pull from articles table ORDER BY published_at DESC LIMIT 4 (skip first which is hero)

### 3B. Data fetching
Create a custom hook `useLatestFeed.ts` that fetches all data in parallel:
```typescript
const useLatestFeed = () => {
  // Parallel fetch:
  // 1. Latest articles (limit 5)
  // 2. Current matchweek fixtures
  // 3. Standings (top 5)
  // 4. Top rated players this week (limit 5)
  
  // Return: { articles, fixtures, standings, topRated, loading, error, refresh }
}
```

Use Promise.all for parallel fetching. Include pull-to-refresh support.

### 3C. Loading state
While data loads, show skeleton:
- Hero: grey rectangle 220px
- Fixtures: 3 skeleton rows (height 52)
- Table: 5 skeleton rows (height 44)
- Top rated: 5 skeleton circles in horizontal scroll
- News: 3 skeleton cards

### 3D. Spacing between sections
- Gap between sections: 24px (this is a home feed, slightly more breathing room than dense data screens)
- Each section header: marginBottom 12
- paddingHorizontal: 16 for the ScrollView

### 3E. Tab bar
The LatestScreen should be the first tab ("Latest" or "Home") with a home/newspaper icon.

### 3F. Verification
After completing Task 3, show me:
- The full LatestScreen.tsx code (or first/last 50 lines if very long)
- The useLatestFeed hook
- `npx tsc --noEmit` output = 0 errors

---

## FINAL VERIFICATION

After all 3 tasks are complete:
1. `npx tsc --noEmit` = 0 errors
2. List every file you created or modified
3. Confirm: player photos are being fetched and displayed
4. Confirm: jersey images are on the fantasy pitch
5. Confirm: LatestScreen has all 5 sections

DO NOT skip any task. DO NOT partially implement. Every instruction above must be followed. Show me the actual code for verification after each task.
