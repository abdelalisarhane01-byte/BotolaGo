# BotolaGo — Project Report

**Date:** 2026-02-22
**Repository:** https://github.com/abdelalisarhane01-byte/BotolaGo (private)
**Platform:** React Native (Expo SDK 54) | TypeScript
**Backend:** Supabase (PostgreSQL + Auth + Edge Functions)
**Data Source:** SportMonks Football API v3

---

## 1. Project Overview

BotolaGo is a mobile application for the **Botola Pro** — the top-flight Moroccan football league. It combines live match tracking, team/player stats, news, and a full **Fantasy Football** game engine, all powered by real data from the SportMonks API and persisted in Supabase.

---

## 2. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | React Native | 0.81.5 |
| Platform SDK | Expo | 54 |
| Language | TypeScript | 5.9.2 |
| Backend | Supabase | 2.97.0 |
| API | SportMonks Football v3 | — |
| Navigation | React Navigation | 7.x |
| i18n | i18next + react-i18next | 25.x / 16.x |
| HTTP | Axios | 1.13.5 |
| Notifications | expo-notifications | 0.32.16 |
| Tooling | tsx, dotenv | dev |

---

## 3. Codebase Metrics

| Metric | Value |
|--------|-------|
| Total `.ts`/`.tsx` files | 86 |
| Lines of code (src/) | 20,596 |
| Screens | 37 |
| Reusable components | 38 |
| Custom hooks | 6 |
| Services/utilities | 16 |
| Supabase tables | 13 |
| Edge Functions | 3 |
| i18n languages | 3 (English, French, Arabic) |
| Dependencies | 25 production, 6 dev |

---

## 4. App Architecture

```
src/
├── assets/           # Images, icons
├── components/       # 38 reusable UI components
│   ├── common/       # Header, Button, Card, TabBar, FilterBar, etc.
│   ├── fantasy/      # PitchView, PlayerSlot, DifficultyCell
│   ├── league/       # FixtureCard, LeagueTableRow, TeamLogo
│   ├── match/        # ScoreCard, LineupList, MatchStatsView
│   ├── news/         # ArticleCard, FeaturedArticle, VideoCard
│   ├── player/       # PlayerHero, PlayerListItem, PlayerPhoto
│   └── stats/        # QuizCard, StatLeaderRow, TransferRow
├── config/           # Environment variables (SportMonks, Supabase)
├── context/          # AuthContext, ThemeContext, OfflineContext
├── core/             # Navigation stacks, theme, tab navigator
├── data/             # Type definitions, team data, mock data
├── hooks/            # useFootballData, useFantasyPlayers, useLiveScores, etc.
├── i18n/             # Internationalization (en, fr, ar)
├── screens/          # 37 screens across 9 modules
├── services/         # API clients, data mappers, scoring engine
├── store/            # AsyncStorage persistence
├── types/            # TypeScript declarations
└── utils/            # Helpers
```

---

## 5. Feature Modules

### 5.1 League (Botola Pro)
| Screen | Description |
|--------|-------------|
| BotolaScreen | Hub — standings, fixtures, results tabs |
| TablesScreen | Full league table with real-time standings |
| FixturesScreen | Upcoming matches with dates and venues |
| ResultsScreen | Past match results and scores |
| MatchDetailScreen | Live score, events, lineups, stats, commentary |

### 5.2 Fantasy Football
| Screen | Description |
|--------|-------------|
| FantasyScreen | Hub — gameweek banner, points, chips, squad summary |
| TeamNameScreen | Onboarding — set team name + manager name |
| CreateTeamScreen | 15-player squad builder with pitch view, budget, filters |
| TransferScreen | Player transfers with free/paid transfer logic |
| ChipsScreen | Special chips (Wildcard, Free Hit, Bench Boost, Triple Captain) |
| LeaguesScreen | Fantasy leagues (public/private) |
| LeaderboardScreen | Global and league-specific rankings |
| FixtureDifficultyScreen | FDR grid for planning transfers |

### 5.3 Latest (News)
| Screen | Description |
|--------|-------------|
| LatestScreen | News feed with featured articles |
| ArticleDetailScreen | Full article reader |

### 5.4 Stats & Fun
| Screen | Description |
|--------|-------------|
| StatsScreen | Hub — top scorers, assists, MOTM, transfers |
| MOTMScreen | Man of the Match voting/results |
| QuizScreen | Botola trivia quiz |
| SetPieceTakersScreen | Set piece taker data per team |
| TransfersScreen | Real-world transfer activity |

### 5.5 Players
| Screen | Description |
|--------|-------------|
| PlayerSearchScreen | Search across all 16 teams |
| PlayerProfileScreen | Full player profile with stats + ratings |
| PlayerComparisonScreen | Side-by-side player comparison |

### 5.6 Auth & Onboarding
| Screen | Description |
|--------|-------------|
| LoginScreen | Email/password authentication |
| CreatePasswordScreen | Registration flow |
| VerifyEmailScreen | Email verification |
| WelcomeScreen | App introduction |
| FavouriteTeamScreen | Pick a favourite Botola team |
| OtherTeamsScreen | Follow additional teams |
| NotificationsScreen | Push notification preferences |
| EmailPrefsScreen | Email digest preferences |

### 5.7 Settings & Account
| Screen | Description |
|--------|-------------|
| MoreScreen | Settings hub |
| SettingsScreen | Theme, language, notifications |
| ManageAccountScreen | Profile management |
| AccountDeletionScreen | GDPR-compliant account deletion |
| HistoryScreen | Botola Pro historical data |

### 5.8 Shared
| Screen | Description |
|--------|-------------|
| HelpRulesScreen | Fantasy rules and app help |

---

## 6. Database Schema (Supabase)

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `profiles` | User accounts (extends auth.users) | username, favourite_team_id, notification_prefs |
| `teams` | 16 Botola Pro teams (cached) | id, name, short_name, logo_url, primary_color |
| `players` | ~386 players (seeded from SportMonks) | id, name, position, team_id, rating, **fantasy_price** |
| `player_ratings` | Match-by-match ratings history | player_id, match_id, rating, components |
| `articles` | News content | title, content, category, team_id |
| `fantasy_teams` | User fantasy squads | player_ids[], total_points, gw_points, chips used |
| `fantasy_transfers` | Transfer history log | player_in/out, gameweek, cost, is_free |
| `fantasy_chips` | Chip activations | chip_type, gameweek, season_id |
| `fantasy_gameweek_history` | Weekly point snapshots | gameweek, points, rank |
| `fantasy_leagues` | Custom leagues | name, code, created_by |
| `fantasy_league_members` | League membership | league_id, user_id, rank |
| `quiz_scores` | Quiz results | user_id, score, category |
| `cache` | API response cache | key, data, expires_at |

**Edge Functions:**
- `process-gameweek` — Calculate fantasy points after each match
- `scrape-articles` — Fetch and store news articles
- `send-notifications` — Push notification dispatcher

---

## 7. Fantasy Player Seeding Pipeline (This Session)

### Problem
The Fantasy section had no real player data. All 3 fantasy screens (`CreateTeamScreen`, `TransferScreen`, `FantasyScreen`) fetched squads directly from SportMonks on every load — **16 parallel HTTP requests** per screen visit, with prices calculated on the fly.

### Solution Implemented

#### Migration
```sql
ALTER TABLE players ADD COLUMN IF NOT EXISTS fantasy_price REAL;
CREATE INDEX IF NOT EXISTS idx_players_fantasy_price ON players(fantasy_price);
```

#### Seed Script (`scripts/seedPlayers.ts`)
- Standalone Node.js script (no React Native dependencies)
- Fetches `/v3/football/squads/teams/{id}?include=player` for all 16 teams
- Maps position from SportMonks `position_id` → fantasy position (GKP/DEF/MID/FWD)
- Computes fantasy price per position bracket:

| Position | Base | Max Add | Price Range |
|----------|------|---------|-------------|
| GKP | 4.0M | +2.0M | 4.0 – 6.0M |
| DEF | 4.0M | +2.5M | 4.0 – 6.5M |
| MID | 5.0M | +3.0M | 5.0 – 8.0M |
| FWD | 5.5M | +4.5M | 5.5 – 10.0M |

- Prices rounded to nearest 0.5M for clean fantasy UX
- Upserts into `players` table (ON CONFLICT id)

#### New Hook (`src/hooks/useFantasyPlayers.ts`)
- **1 Supabase query** replaces 16 parallel API calls
- `SELECT ... FROM players WHERE fantasy_price IS NOT NULL`
- Maps DB rows to `FantasyPlayer[]` with team enrichment from `BOTOLA_TEAMS`
- Returns `{ players, loading, error, refresh }`

#### Screen Rewiring
| Screen | Before | After |
|--------|--------|-------|
| CreateTeamScreen | `useAllSquads()` + `playerToFantasyPlayer()` | `useFantasyPlayers()` |
| TransferScreen | `useAllSquads()` + `playerToFantasyPlayer()` | `useFantasyPlayers()` |
| FantasyScreen | `useAllSquads()` + `playerToFantasyPlayer()` | `useFantasyPlayers()` |

All downstream code (filtering, sorting, modal, squad building) works unchanged — the `allFantasyPlayers` variable name and `FantasyPlayer` type remain the same.

### Verification Results

**383 players seeded across 15 teams:**

| Position | Count | Avg Price | Min | Max |
|----------|-------|-----------|-----|-----|
| Goalkeeper | 43 | 4.8M | 4.0M | 6.0M |
| Defender | 111 | 5.3M | 4.0M | 6.5M |
| Midfielder | 124 | 6.5M | 5.0M | 8.0M |
| Forward | 105 | 7.8M | 5.5M | 10.0M |

**Per-Team Player Count:**
| Team | Players | | Team | Players |
|------|---------|---|------|---------|
| WAC | 35 | | KAC | 19 |
| RCA | 25 | | MAS | 21 |
| FAR | 23 | | UTS | 26 |
| FUS | 16 | | OD | 31 |
| RSB | 27 | | CODM | 41 |
| HUSA | 29 | | YEM | 0* |
| IRT | 9 | | CRK | 9 |
| DIF | 42 | | | |
| OCS | 30 | | | |

*\*YEM (Yacoub El Mansour) — newly promoted, no squad data available on SportMonks yet.*

**Data Quality:** 0 null names, 0 missing photos, 147 missing jersey numbers (expected — SportMonks partial data).

### Performance Impact
| Metric | Before | After |
|--------|--------|-------|
| API calls per screen load | 16 (parallel to SportMonks) | 1 (Supabase query) |
| Price calculation | On-the-fly per player | Pre-computed in DB |
| Latency (estimated) | ~2-4s (16 HTTP round trips) | ~200ms (single DB query) |
| Rate limit risk | High (SportMonks quota) | None |

---

## 8. Botola Pro 2025-26 Teams

| # | Team | Short | SportMonks ID |
|---|------|-------|---------------|
| 1 | Wydad AC | WAC | 2846 |
| 2 | Raja CA | RCA | 306 |
| 3 | FAR Rabat | FAR | 16851 |
| 4 | FUS Rabat | FUS | 6856 |
| 5 | RS Berkane | RSB | 9535 |
| 6 | Hassania Agadir | HUSA | 16850 |
| 7 | Ittihad Tanger | IRT | 16853 |
| 8 | Difaa El Jadidi | DIF | 16845 |
| 9 | Olympic Safi | OCS | 16849 |
| 10 | Kawkab Marrakech | KAC | 9369 |
| 11 | Maghreb Fes | MAS | 16858 |
| 12 | UTS Rabat | UTS | 16847 |
| 13 | Olympique Dcheira | OD | 16937 |
| 14 | CODM Meknes | CODM | 270260 |
| 15 | Yacoub El Mansour | YEM | 274759 |
| 16 | CR Khemis Zemamra | CRK | 227263 |

---

## 9. Files Changed (This Session)

| Action | File | Purpose |
|--------|------|---------|
| CREATE | `scripts/seedPlayers.ts` | SportMonks → Supabase player seeder |
| CREATE | `src/hooks/useFantasyPlayers.ts` | Supabase-backed fantasy player hook |
| CREATE | `supabase/migrations/20260222_add_fantasy_price.sql` | Add fantasy_price column |
| MODIFY | `src/screens/fantasy/CreateTeamScreen.tsx` | Rewired to useFantasyPlayers |
| MODIFY | `src/screens/fantasy/TransferScreen.tsx` | Rewired to useFantasyPlayers |
| MODIFY | `src/screens/fantasy/FantasyScreen.tsx` | Rewired to useFantasyPlayers |
| MODIFY | `package.json` | Added tsx, dotenv devDependencies |

**TypeScript check:** 0 errors (`npx tsc --noEmit` clean)

---

## 10. Running the Project

```bash
# Install dependencies
npm install

# Start Expo dev server
npx expo start

# Seed players (one-time, requires .env with API keys)
npx tsx scripts/seedPlayers.ts

# Push Supabase migrations
npx supabase db push

# Type check
npx tsc --noEmit
```

### Required Environment Variables (`.env`)
```
SPORTMONKS_API_TOKEN=<your-token>
SUPABASE_URL=<your-supabase-url>
SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

---

## 11. Next Steps / Recommendations

1. **Player Ratings** — Fetch actual match ratings from SportMonks to replace random pricing with performance-based pricing
2. **YEM Squad** — Monitor SportMonks for Yacoub El Mansour roster data and re-run seed
3. **Automated Re-seeding** — Schedule periodic seed runs (e.g., weekly cron) to pick up squad changes and transfers
4. **Fantasy Points Engine** — Wire the `process-gameweek` Edge Function to calculate live gameweek points
5. **Push Notifications** — Activate the `send-notifications` function for match alerts and transfer deadlines
6. **Article Scraping** — Enable the `scrape-articles` function for automated news content

---

*Generated: 2026-02-22 | BotolaGo v1.0.0*
