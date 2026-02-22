# Botola Go - Full Project Report

**Date:** 22 February 2026
**Version:** 1.0.0
**Platform:** React Native (Expo SDK 54) / TypeScript 5.9.2

---

## 1. Project Overview

**Botola Go** is a comprehensive Moroccan Football League (Botola Pro) mobile application providing live scores, standings, fixtures, player stats, fantasy football, quizzes, and news — all in one app.

| Field | Value |
|-------|-------|
| App Name | Botola Go |
| Bundle ID (iOS) | `com.botolago.app` |
| Package (Android) | `com.botolago.app` |
| Orientation | Portrait only |
| Brand Color | `#003399` (deep blue) |
| Framework | Expo SDK 54, React Native 0.81.5, React 19.1.0 |
| Language | TypeScript 5.9.2 |
| Navigation | React Navigation 7 (bottom tabs + native stacks) |
| Backend | Supabase (auth + caching) |
| External API | SportMonks v3 (football data) |
| Local Storage | AsyncStorage + Expo Secure Store |

---

## 2. Project Structure

```
BotolaGo_Project/
├── .env                          # API keys (SportMonks, Supabase)
├── app.config.js                 # Expo configuration
├── package.json                  # Dependencies
├── tsconfig.json                 # TypeScript configuration
├── botola_go_build_plan.md       # Phase 1 build plan (23 KB)
├── botola_go_phase2_sportmonks.md # Phase 2 integration spec (21 KB)
│
└── src/
    ├── assets/images/            # 2 image assets
    │   ├── botolago-01.jpg
    │   └── icon_1024x1024.png
    │
    ├── config/
    │   └── env.ts                # Environment variable loader
    │
    ├── core/                     # App entry + navigation (10 files)
    │   ├── App.tsx               # Root component
    │   ├── MainTabNavigator.tsx   # 5-tab bottom navigation
    │   ├── navigation.ts         # Type definitions
    │   ├── theme.ts              # Design system
    │   ├── OnboardingStack.tsx    # 8 onboarding screens
    │   ├── BotolaStack.tsx        # 7 league screens
    │   ├── LatestStack.tsx        # 2 news screens
    │   ├── FantasyStack.tsx       # 4 fantasy screens
    │   ├── StatsStack.tsx         # 4 stats screens
    │   └── MoreStack.tsx          # 7 settings/more screens
    │
    ├── services/                  # API & business logic (7 files)
    │   ├── sportmonks.ts          # Axios client for SportMonks v3
    │   ├── supabase.ts            # Supabase client init
    │   ├── footballService.ts     # 21 API endpoint functions
    │   ├── cacheService.ts        # Supabase-based cache layer
    │   ├── authService.ts         # Auth (sign up/in/out, profiles)
    │   ├── teamLookup.ts          # SportMonks ID → team enrichment
    │   └── dataMappers.ts         # 11 API → app interface mappers
    │
    ├── hooks/                     # Custom React hooks (1 file)
    │   └── useFootballData.ts     # 9 data-fetching hooks
    │
    ├── store/                     # Local persistence (1 file)
    │   └── onboardingStorage.ts   # AsyncStorage for preferences
    │
    ├── data/                      # Mock data & team definitions (8 files)
    │   ├── teams.ts               # 16 Botola teams + Team interface
    │   ├── mockData.ts            # Articles, fixtures, standings, videos
    │   ├── mockMatchData.ts       # 6 full match details
    │   ├── mockTableData.ts       # Full 16-team league table
    │   ├── mockStatsData.ts       # Scorers, MOTM, transfers, quizzes
    │   ├── mockPlayerData.ts      # 12 player profiles
    │   ├── mockFantasyData.ts     # Fantasy players, FDR data
    │   └── mockHistoryData.ts     # Historical records & milestones
    │
    ├── components/                # Reusable UI components (35 files)
    │   ├── common/     (11)       # Button, Header, Card, FilterBar, etc.
    │   ├── league/      (6)       # FixtureCard/Row, ResultRow, TeamLogo, etc.
    │   ├── match/       (5)       # ScoreCard, LineupList, MatchEventRow, etc.
    │   ├── news/        (4)       # ArticleCard, FeaturedArticle, VideoCard
    │   ├── player/      (3)       # PlayerHero, PlayerListItem, PlayerStatRow
    │   ├── fantasy/     (3)       # PitchView, PlayerSlot, DifficultyCell
    │   └── stats/       (3)       # StatLeaderRow, TransferRow, QuizCard
    │
    └── screens/                   # All app screens (31 files)
        ├── auth/        (3)       # Login, CreatePassword, VerifyEmail
        ├── onboarding/  (5)       # Welcome, FavouriteTeam, OtherTeams, etc.
        ├── latest/      (2)       # LatestScreen, ArticleDetailScreen
        ├── league/      (5)       # Botola hub, Fixtures, Results, Tables, MatchDetail
        ├── players/     (2)       # PlayerSearch, PlayerProfile
        ├── fantasy/     (3)       # Fantasy hub, CreateTeam, FixtureDifficulty
        ├── stats/       (4)       # Stats hub, MOTM, Transfers, Quiz
        ├── more/        (5)       # More menu, History, Settings, ManageAccount, etc.
        └── shared/      (1)       # HelpRulesScreen
```

**Total source files: ~95** (72 `.tsx` + 21 `.ts` + 2 images)

---

## 3. Navigation Architecture

### 3.1 Bottom Tab Navigator (5 tabs)

```
┌─────────┬──────────┬──────────┬──────────┬─────────┐
│ Latest  │  Botola  │ Fantasy  │  Stats   │  More   │
└─────────┴──────────┴──────────┴──────────┴─────────┘
```

### 3.2 Stack Breakdown

| Stack | Screens | Description |
|-------|---------|-------------|
| **OnboardingStack** | Welcome → FavouriteTeam → OtherTeams → Notifications → EmailPrefs → CreatePassword → VerifyEmail → Login | First-run setup & auth |
| **LatestStack** | LatestHome → ArticleDetail | News feed & articles |
| **BotolaStack** | BotolaHub → Fixtures → Results → Tables → MatchDetail → PlayerSearch → PlayerProfile | League data & match details |
| **FantasyStack** | FantasyHub → CreateTeam → FixtureDifficulty → HelpRules | Fantasy football game |
| **StatsStack** | StatsHub → MOTM → Transfers → Quiz | Stats, awards, transfers |
| **MoreStack** | MoreMenu → History → Transfers → HelpRules → ManageAccount → Settings → AccountDeletion | Settings & history |

**Total: 32 unique screens** across 6 navigation stacks

---

## 4. Design System

### 4.1 Color Palette

| Token | Hex | Usage |
|-------|-----|-------|
| `primaryDark` | `#003399` | Brand color, headers, text |
| `primaryAccent` | `#0066FF` | CTAs, links, active states |
| `accentPink` | `#FF2882` | Onboarding buttons, highlights |
| `success` | `#00C853` | Positive indicators |
| `error` | `#D32F2F` | Errors, red cards |
| `warning` | `#FF9800` | Warnings, yellow cards |
| `surfaceWhite` | `#FFFFFF` | Card backgrounds |
| `surfaceLight` | `#F5F5F5` | Screen backgrounds |
| `borderLight` | `#EEEEEE` | Subtle dividers |
| `scoreBadge` | `#003399` | Score pill backgrounds |

**Rating Scale:** Red (`#D32F2F`) → Orange (`#FF9800`) → Green (`#43A047`) → Blue (`#1565C0`)

### 4.2 Typography

| Style | Size | Weight | Line Height |
|-------|------|--------|-------------|
| `headlineLarge` | 28px | Bold (700) | 34px |
| `headlineMedium` | 24px | Bold (700) | 30px |
| `headlineSmall` | 20px | Bold (700) | 26px |
| `body` | 16px | Regular (400) | 22px |
| `bodySmall` | 14px | Regular (400) | 20px |
| `label` | 14px | Semi-bold (600) | 18px |
| `labelSmall` | 12px | Semi-bold (600) | 16px, uppercase |
| `score` | 18px | Bold (700) | 22px |

### 4.3 Spacing & Radius

| Token | Value | | Token | Value |
|-------|-------|-|-------|-------|
| `xs` | 4px | | `sm` | 6px |
| `sm` | 8px | | `md` | 10px |
| `md` | 16px | | `lg` | 14px |
| `lg` | 24px | | `full` | 9999px |
| `xl` | 32px | | | |
| `xxl` | 48px | | | |

---

## 5. Backend Architecture

### 5.1 SportMonks API v3

**Base URL:** `https://api.sportmonks.com/v3/football`
**Auth:** API token via query parameter (`?api_token=...`)
**League:** Botola Pro (ID: 860)
**Season:** 2025/2026 (ID: 26027)

> **Critical note:** SportMonks v3 uses **semicolons** (`;`) to separate includes, NOT commas.
> Example: `include: 'participants;scores;venue;state'`

#### footballService.ts — 21 Exported Functions

| Function | Parameters | Description |
|----------|-----------|-------------|
| `searchLeague(name)` | `string` | Search leagues by name |
| `getLeagueWithSeason(leagueId)` | `number` | Get league + current season |
| `fetchTeams()` | — | All 16 Botola teams with venues |
| `fetchTeam(teamId)` | `number` | Single team with players & coach |
| `fetchStandings()` | — | Standings with participant details |
| `fetchLiveStandings()` | — | Live standings for league |
| `fetchFixturesByDate(date)` | `string` | Fixtures for specific date |
| `fetchFixturesBetween(start, end)` | `string, string` | Fixtures in date range |
| `fetchSeasonFixtures()` | — | All season fixtures (paginated) |
| `fetchMatchDetail(fixtureId)` | `number` | Full match detail (events, stats, lineups) |
| `fetchLiveScores()` | — | Current live scores |
| `fetchInplayMatches()` | — | In-play matches with stats |
| `fetchPlayersByTeam(teamId)` | `number` | All players for a team |
| `fetchPlayer(playerId)` | `number` | Single player with stats |
| `searchPlayers(query)` | `string` | Search players by name |
| `fetchTopScorers()` | — | Season top scorers |
| `fetchTransfersByTeam(teamId)` | `number` | Team transfer history |
| `fetchCoachesByTeam(teamId)` | `number` | Team coaches |

### 5.2 Supabase

**Tables:**
- `cache` — Stores API responses with `key`, `data`, `cached_at` columns
- `profiles` — User profiles with `id`, `username`, and custom fields

**Auth:** Email/password sign-up and sign-in via Supabase Auth

#### authService.ts — 6 Exported Functions

| Function | Description |
|----------|-------------|
| `signUp(email, password)` | Register user + create profile |
| `signIn(email, password)` | Authenticate user |
| `signOut()` | Log out current user |
| `getCurrentUser()` | Get authenticated user |
| `getProfile(userId)` | Fetch user profile |
| `updateProfile(userId, updates)` | Update profile data |

### 5.3 Cache Service

Uses Supabase `cache` table with configurable TTLs:

| Data Type | TTL | Refresh Frequency |
|-----------|-----|-------------------|
| Teams | 10,080 min | Weekly |
| Standings | 120 min | Every 2 hours |
| Fixtures | 360 min | Every 6 hours |
| Results | 360 min | Every 6 hours |
| Players | 1,440 min | Daily |
| Top Scorers | 1,440 min | Daily |
| Match Detail | 0 | Always fresh |
| Transfers | 0 | Always fresh |

### 5.4 Team Lookup Table

Maps SportMonks numeric team IDs to app enrichment data (color, initials, shortName):

| SportMonks ID | Short | Initials | Color | Club |
|---------------|-------|----------|-------|------|
| 2846 | WAC | WAC | `#C41E3A` | Wydad AC |
| 306 | RCA | RCA | `#00A651` | Raja CA |
| 16851 | FAR | FAR | `#FFD700` | FAR Rabat |
| 6856 | FUS | FUS | `#1E90FF` | FUS Rabat |
| 9535 | RSB | RSB | `#8B4513` | RS Berkane |
| 16850 | HUSA | HUSA | `#FF6347` | Hassania Agadir |
| 16853 | IRT | IRT | `#DC143C` | Ittihad Tanger |
| 16845 | DIF | DIF | `#20B2AA` | Difaa El Jadida |
| 16849 | OCS | OCS | `#228B22` | Olympic Safi |
| 9369 | KAC | KAC | `#CD853F` | Kawkab Marrakech |
| 16858 | MAS | MAS | `#9370DB` | Maghreb Fes |
| 16847 | UTS | UTS | `#4682B4` | UTS Rabat |
| 16937 | OD | OD | `#32CD32` | Olympique Dcheira |
| 270260 | CODM | CODM | `#2F4F4F` | CODM Meknes |
| 274759 | YEM | YEM | `#4169E1` | Yacoub El Mansour |
| 227263 | CRK | CRK | `#8B008B` | CR Khemis Zemamra |

Fallback for unknown teams: `{ shortName: '???', initials: '???', color: '#666666' }`

---

## 6. Data Mapping Layer

### 6.1 dataMappers.ts — 11 Mapper Functions + 6 Helpers

| Mapper | Input (SportMonks) | Output (App) | Notes |
|--------|--------------------|--------------|-------|
| `mapTeam` | API team object | `Team` | Enriches with color/initials from lookup |
| `mapStanding` | API standing | `FullStanding` | Extracts W/D/L/GD from detail type_ids |
| `mapFixture` | API fixture | `Fixture` | Formats date/time, maps status |
| `mapMatchDetail` | API fixture (full) | `MatchDetail` | Includes events, stats, lineups, MOTM |
| `mapMatchEvent` | API event | `MatchEvent` | Maps goal/card/sub event types |
| `mapMatchStatistics` | API stats array | `MatchStat[]` | Labels: Possession, Shots, Corners, etc. |
| `mapPlayerLineup` | API lineup entry | `PlayerLineup` | Jersey, position, rating |
| `mapPlayer` | API player | `Player` | Stats, position, nationality |
| `mapTopScorer` | API scorer entry | `StatLeader` | Player name, team, goals |
| `mapTransfer` | API transfer | `Transfer` | Type: In/Out/Loan, from/to teams |

#### Key API Type ID Mappings

**Standing Details:**
| Type ID | Stat |
|---------|------|
| 129 | Matches Played |
| 130 | Won |
| 131 | Draw |
| 132 | Lost |
| 133 | Goals For |
| 134 | Goals Against |
| 179 | Goal Difference |
| 187 | Points |

**Event Types:**
| Type ID | Event |
|---------|-------|
| 14 | Goal |
| 15 | Own Goal |
| 16 | Penalty (scored) |
| 17 | Penalty (missed) |
| 18 | Substitution |
| 19 | Yellow Card |
| 20 | Red Card |

**Match Statistics:**
| Type ID | Stat |
|---------|------|
| 34 | Corners |
| 42 | Shots |
| 45 | Possession |
| 51 | Offsides |
| 55 | Free Kicks |
| 56 | Fouls |
| 57 | Saves |
| 80 | Passes |
| 82 | Pass Accuracy |
| 84 | Yellow Cards |
| 86 | Shots on Target |

**Positions:**
| ID | Position |
|----|----------|
| 24 | Goalkeeper |
| 25 | Defender |
| 26 | Midfielder |
| 27 | Forward |

**Transfer Types:**
| Type ID | Type |
|---------|------|
| 218 | Loan |
| 219 | Transfer |
| 220 | Free Transfer |

---

## 7. Custom Hooks

### useFootballData.ts — 9 Hooks

All hooks follow the pattern: `{ data, loading, error, refresh }`

| Hook | Returns | Cache TTL | Data Source |
|------|---------|-----------|-------------|
| `useTeams()` | `Team[]` | 7 days | `fetchTeams()` |
| `useStandings()` | `FullStanding[]` | 2 hours | `fetchStandings()` |
| `useFixtures()` | `Fixture[]` | 6 hours | Next 60 days, scheduled/live |
| `useResults()` | `Fixture[]` | 6 hours | Past 60 days, finished only |
| `useMatchDetail(id)` | `MatchDetail \| null` | None | `fetchMatchDetail()` |
| `useTopScorers()` | `StatLeader[]` | 24 hours | `fetchTopScorers()` |
| `usePlayers(teamId?)` | `Player[]` | 24 hours | `fetchPlayersByTeam()` |
| `useAllPlayers(ids)` | `Player[]` | 24 hours | Multiple team fetches |
| `useTransfers(id, team)` | `Transfer[]` | None | Last 2 years filtered |

---

## 8. Component Library (35 components)

### 8.1 Common Components (11)

| Component | Props | Description |
|-----------|-------|-------------|
| `Header` | title, subtitle?, showBack?, onBack? | Screen header with optional back button |
| `Button` | title, onPress, disabled?, fullWidth?, style? | Primary action button |
| `Card` | children, style? | Styled card container |
| `FilterBar` | filters, activeFilter, onFilterChange | Horizontal filter pill bar |
| `TabBar` | tabs, activeTab, onTabChange | Custom tab switcher |
| `EmptyState` | icon, title, subtitle? | Empty/no-data placeholder |
| `AnimatedListItem` | children, index | Fade-in animation wrapper |
| `SkeletonLoader` | width?, height?, borderRadius? | Loading placeholder |
| `RatingBadge` | rating | Color-coded rating pill (0-100) |
| `ToggleRow` | label, value, onToggle | Switch row for settings |
| `index.ts` | — | Barrel export file |

### 8.2 League Components (6)

| Component | Description |
|-----------|-------------|
| `TeamLogo` | Image-based logo (falls back to colored circle + initials) |
| `TeamLogoPlaceholder` | Original fallback (colored circle + initials only) |
| `FixtureCard` | Upcoming fixture card (home/away teams, date, time) |
| `FixtureRow` | Compact fixture row for lists |
| `ResultRow` | Finished match result with scores |
| `LeagueTableRow` | Standing row (position, team, P/W/D/L/GD/Pts) |

### 8.3 Match Components (5)

| Component | Description |
|-----------|-------------|
| `ScoreCard` | Match header with teams, scores, date, stadium |
| `MatchEventRow` | Timeline event (goal, card, substitution) |
| `MatchStatsView` | Side-by-side stat comparison bars |
| `LineupList` | Starting XI / bench list with ratings |
| `CommentaryTimeline` | Minute-by-minute commentary feed |

### 8.4 News Components (4)

| Component | Description |
|-----------|-------------|
| `FeaturedArticle` | Large hero article card |
| `ArticleCard` | Grid article card with image |
| `ArticleListItem` | Compact article list row |
| `VideoCard` | Video thumbnail with duration badge |

### 8.5 Player Components (3)

| Component | Description |
|-----------|-------------|
| `PlayerHero` | Player header card (name, position, rating, team) |
| `PlayerListItem` | Player search result row |
| `PlayerStatRow` | Individual stat label + value row |

### 8.6 Fantasy Components (3)

| Component | Description |
|-----------|-------------|
| `PitchView` | Soccer pitch layout for squad display |
| `PlayerSlot` | Individual player slot on pitch |
| `DifficultyCell` | FDR grid cell (color-coded 1-5) |

### 8.7 Stats Components (3)

| Component | Description |
|-----------|-------------|
| `StatLeaderRow` | Top scorer/assister row with rank |
| `TransferRow` | Transfer entry (player, type, from/to) |
| `QuizCard` | Quiz question card with options |

---

## 9. Screen-by-Screen Breakdown (31 screens)

### 9.1 Onboarding Flow (5 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `WelcomeScreen` | App intro with branding | Static |
| `FavouriteTeamScreen` | Pick favourite team (3-column grid) | `useTeams()` hook (real API) |
| `OtherTeamsScreen` | Follow additional teams | `useTeams()` hook (real API) |
| `NotificationsScreen` | Push notification preferences | Local (AsyncStorage) |
| `EmailPrefsScreen` | Email marketing preferences | Local (AsyncStorage) |

### 9.2 Auth Flow (3 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `CreatePasswordScreen` | Account creation | Supabase Auth |
| `VerifyEmailScreen` | Email verification | Supabase Auth |
| `LoginScreen` | Sign in | Supabase Auth |

### 9.3 Latest Tab (2 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `LatestScreen` | News hub: featured article, fixtures, standings, videos | Mixed: `useFixtures()` + `useStandings()` (real) + articles/videos (mock) |
| `ArticleDetailScreen` | Full article view | Mock articles |

### 9.4 Botola Tab (5 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `BotolaScreen` | League hub: next fixtures, mini table, recent results | `useFixtures()` + `useStandings()` + `useResults()` (all real) |
| `FixturesScreen` | All upcoming fixtures grouped by date | `useFixtures()` (real API) |
| `ResultsScreen` | All recent results grouped by date | `useResults()` (real API) |
| `TablesScreen` | Full league table with sorting | `useStandings()` (real API) |
| `MatchDetailScreen` | 4-tab match detail (Events, Stats, Lineups, MOTM) | `useMatchDetail()` (real API) |

### 9.5 Players (2 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `PlayerSearchScreen` | Search & filter players by position | Mock (`PLAYERS`) |
| `PlayerProfileScreen` | Player profile with stats breakdown | Mock (`PLAYERS`) |

### 9.6 Fantasy Tab (3 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `FantasyScreen` | Fantasy hub: squad, gameweek, transfers | Mock (`FANTASY_PLAYERS`) |
| `CreateTeamScreen` | Build fantasy squad on pitch view | Mock (`FANTASY_PLAYERS`) |
| `FixtureDifficultyScreen` | FDR grid (6-week fixture difficulty) | Mock (`FDR_DATA`) |

### 9.7 Stats Tab (4 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `StatsScreen` | Top scorers leaderboard | `useTopScorers()` (real API) |
| `MOTMScreen` | Man of the Match awards by matchweek | Mock (`MOTM_AWARDS`) |
| `TransfersScreen` | Transfers grouped by club | Mock (`getTransfersByClub()`) |
| `QuizScreen` | Interactive football quiz | Mock (`QUIZZES`) |

### 9.8 More Tab (5 screens)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `MoreScreen` | Menu grid (History, Settings, etc.) | Static |
| `HistoryScreen` | Botola historical records & milestones | Mock (`HISTORY_RECORDS`) |
| `SettingsScreen` | Notification & display preferences | Local (AsyncStorage) |
| `ManageAccountScreen` | Profile management | Supabase profile |
| `AccountDeletionScreen` | Account deletion flow | Supabase Auth |

### 9.9 Shared (1 screen)

| Screen | Description | Data Source |
|--------|-------------|-------------|
| `HelpRulesScreen` | Fantasy rules & help content | Static |

---

## 10. Data Source Matrix

### Real API Data (SportMonks v3)

| Feature | Screen(s) | Hook | Status |
|---------|-----------|------|--------|
| League Standings | TablesScreen, BotolaScreen, LatestScreen | `useStandings()` | **Live** |
| Upcoming Fixtures | FixturesScreen, BotolaScreen, LatestScreen | `useFixtures()` | **Live** |
| Match Results | ResultsScreen, BotolaScreen | `useResults()` | **Live** |
| Match Details | MatchDetailScreen | `useMatchDetail()` | **Live** |
| Top Scorers | StatsScreen | `useTopScorers()` | **Live** |
| Team Data | Onboarding screens | `useTeams()` | **Live** |
| Team Logos | All screens with team display | `TeamLogo` component | **Live** |

### Mock Data (no API source available)

| Feature | Screen(s) | Mock File | Reason |
|---------|-----------|-----------|--------|
| Articles & Videos | LatestScreen, ArticleDetail | `mockData.ts` | No news API |
| Fantasy Players | FantasyScreen, CreateTeam | `mockFantasyData.ts` | Custom game logic |
| Fixture Difficulty | FixtureDifficultyScreen | `mockFantasyData.ts` | Derived metric |
| Player Search | PlayerSearchScreen | `mockPlayerData.ts` | API call volume concern |
| Player Profiles | PlayerProfileScreen | `mockPlayerData.ts` | API call volume concern |
| MOTM Awards List | MOTMScreen | `mockStatsData.ts` | No dedicated API endpoint |
| Transfers | TransfersScreen | `mockStatsData.ts` | API shape mismatch |
| Quizzes | QuizScreen | `mockStatsData.ts` | User-generated content |
| History Records | HistoryScreen | `mockHistoryData.ts` | Static historical data |
| Commentary | MatchDetailScreen (removed) | — | Not in API plan |

---

## 11. TypeScript Interfaces

### Core Data Models

```typescript
// Team
interface Team {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  color: string;
  logoUrl?: string;       // Real logo from SportMonks CDN
}

// Fixture
interface Fixture {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  date: string;           // "Sun 22 Feb" format
  kickoffTime: string;    // "HH:MM" format
  status: 'scheduled' | 'live' | 'finished';
  homeScore?: number;
  awayScore?: number;
}

// Full Standing (league table)
interface FullStanding {
  position: number;
  movement: 'up' | 'down' | 'same';
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDifference: number;
  points: number;
}

// Match Detail
interface MatchDetail {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  halfTimeScore: string;
  date: string;
  kickoffTime: string;
  stadium: string;
  attendance: number;
  referee: string;
  status: 'finished' | 'live' | 'scheduled';
  events: MatchEvent[];
  stats: MatchStat[];
  homeLineup: PlayerLineup[];
  awayLineup: PlayerLineup[];
  motm: { name: string; team: 'home' | 'away' };
}

// Match Event
interface MatchEvent {
  minute: number;
  type: 'goal' | 'assist' | 'yellowCard' | 'redCard' | 'substitution' | 'halfTime' | 'fullTime';
  playerName: string;
  secondaryPlayerName?: string;
  team: 'home' | 'away';
  description?: string;
}

// Player
interface Player {
  id: string;
  firstName: string;
  lastName: string;
  position: 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward';
  jerseyNumber: number;
  nationality: string;
  team: Team;
  stats: PlayerStats;
  rating: number;
}

// Stat Leader (top scorers, assists, etc.)
interface StatLeader {
  playerId: string;
  playerName: string;
  team: Team;
  value: number;
}

// Transfer
interface Transfer {
  id: string;
  playerName: string;
  type: 'In' | 'Out' | 'Loan In' | 'Loan Out' | 'Loan Recall' | 'Free Agent';
  fromTeam: Team | null;
  toTeam: Team | null;
  club: Team;
}
```

---

## 12. Dependencies

### Production (18 packages)

| Package | Version | Purpose |
|---------|---------|---------|
| `expo` | 54 | Core framework |
| `react` | 19.1.0 | UI library |
| `react-native` | 0.81.5 | Native bridge |
| `react-native-web` | ^0.21.0 | Web support |
| `@react-navigation/native` | ^7.0.0 | Navigation core |
| `@react-navigation/native-stack` | ^7.0.0 | Stack navigator |
| `@react-navigation/bottom-tabs` | ^7.0.0 | Tab navigator |
| `react-native-screens` | ~4.16.0 | Native screen optimization |
| `react-native-safe-area-context` | ~5.6.0 | Safe area handling |
| `@react-native-async-storage/async-storage` | 2.2.0 | Local key-value storage |
| `@supabase/supabase-js` | ^2.97.0 | Supabase client |
| `axios` | ^1.13.5 | HTTP client |
| `@expo/vector-icons` | ^15.0.3 | Icon library (Ionicons) |
| `expo-asset` | ~12.0.12 | Asset loading |
| `expo-font` | ~14.0.11 | Custom font support |
| `expo-linear-gradient` | ~15.0.8 | Gradient backgrounds |
| `expo-secure-store` | ~15.0.8 | Encrypted storage |
| `expo-status-bar` | ~3.0.9 | Status bar control |

### Dev (4 packages)

| Package | Version | Purpose |
|---------|---------|---------|
| `typescript` | ~5.9.2 | TypeScript compiler |
| `@types/react` | ~19.1.10 | React type definitions |
| `@babel/core` | ^7.25.2 | Babel compiler core |
| `babel-preset-expo` | ~54.0.10 | Expo Babel preset |

---

## 13. Development Progress

### Phase 1: UI & Mock Data (Sprints 1-8) — COMPLETE

| Sprint | Deliverable | Status |
|--------|------------|--------|
| 1 | Theme system, navigation, common components | Done |
| 2 | Onboarding flow (5 screens) | Done |
| 3 | Auth flow (3 screens) | Done |
| 4 | Latest tab (news, articles, videos) | Done |
| 5 | Botola tab (fixtures, results, tables, match detail) | Done |
| 6 | Players (search, profile) | Done |
| 7 | Fantasy tab (hub, create team, FDR) | Done |
| 8 | Stats tab (scorers, MOTM, transfers, quiz) + More tab | Done |

**Post-Sprint Fixes:**
1. Fixed header overlap on BotolaScreen (added `paddingTop`)
2. Fixed bottom tab bar overlap (added `paddingBottom: 100`)
3. Fixed MatchDetail 4-tab layout (Events/Stats/Lineups/Commentary)
4. Fixed missing `ButtonProps` export

### Phase 2: Backend Integration (Steps 1-24) — COMPLETE

| Step | Deliverable | Status |
|------|------------|--------|
| 1 | `.env` file with API keys | Done |
| 2 | `env.ts` config loader | Done |
| 3 | SportMonks API client (`sportmonks.ts`) | Done |
| 4 | Supabase client (`supabase.ts`) | Done |
| 5 | `footballService.ts` (21 functions) | Done |
| 6 | `cacheService.ts` (Supabase cache layer) | Done |
| 7 | `authService.ts` (6 functions) | Done |
| 8 | API verification (teams endpoint) | Done |
| 9 | All 16 Botola teams verified | Done |
| 10 | League/season IDs confirmed (860/26027) | Done |
| 11 | Standings API verified | Done |
| 12A | Team lookup table (16 team enrichments) | Done |
| 12B | Data mappers (11 functions) | Done |
| 12C | Custom hooks (9 hooks) | Done |
| 12D | TeamLogo component (Image + fallback) | Done |
| 13 | TablesScreen → real standings | Done |
| 14 | FixturesScreen → real fixtures | Done |
| 15 | ResultsScreen → real results | Done |
| 16 | MatchDetailScreen → real match data | Done |
| 17 | BotolaScreen hub → real data | Done |
| 18 | LatestScreen → partial real data | Done |
| 19-20 | Player + Stats screens | Done |
| 21-22 | Transfers + Onboarding screens | Done |
| 23 | TeamLogoPlaceholder → TeamLogo (all files) | Done |
| 24 | Final integration test (0 TS errors, bundle OK) | Done |

---

## 14. Key Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Include separator | Semicolons (`;`) | SportMonks v3 API requirement (not commas) |
| Team IDs | `String(numericId)` | App uses string IDs, API uses numeric |
| Cache layer | Supabase table | Persistent across sessions, shared cache |
| Logo rendering | Image → fallback circle | Graceful degradation when CDN unavailable |
| Commentary | Removed from UI | No commentary data in API plan |
| Top Assists / Clean Sheets | Removed sections | API only provides single stat type for scorers |
| Player search | Kept mock data | Fetching all 16 teams' players = too many API calls |
| Transfers | Kept mock data | API shape doesn't match current UI pattern |

---

## 15. Known Limitations & Future Work

### Current Limitations
1. **Player search/profiles** use mock data (API call volume concern for 16 teams)
2. **Transfers screen** uses mock data (API historical data doesn't match UI pattern)
3. **Articles & Videos** are mock (no news API integrated)
4. **Fantasy game** is entirely mock (no backend game logic)
5. **Quizzes** are mock (user-generated content needed)
6. **Commentary** section removed (no API source)
7. **Supabase SQL tables** need to be created via Dashboard SQL Editor
8. **Top Scorers** may show low values early in the season

### Suggested Next Steps
1. Set up Supabase `cache` and `profiles` tables via SQL
2. Integrate a news API for articles/videos
3. Build fantasy game backend logic
4. Add push notifications via Expo Notifications
5. Implement player search with paginated API calls
6. Add pull-to-refresh on all data screens
7. Implement dark mode (theme system supports it)
8. Add offline support with local SQLite cache
9. Performance optimization (lazy loading, image caching)
10. App Store / Play Store submission prep

---

## 16. Build Verification

| Check | Result | Date |
|-------|--------|------|
| `npx tsc --noEmit` | 0 errors | 22 Feb 2026 |
| `npx expo export --platform ios` | Success (1042 modules) | 22 Feb 2026 |
| Bundle size | 3.42 MB (HBC) | 22 Feb 2026 |
| Assets | 36 files bundled | 22 Feb 2026 |

---

*Report generated on 22 February 2026*
