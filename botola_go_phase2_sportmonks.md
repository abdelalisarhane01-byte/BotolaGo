# Botola Go — Phase 2: Backend Integration Spec (SportMonks Edition)

## Overview

Replace all mock data with real Botola Pro data from **SportMonks API v3** and **Supabase**.
- **SportMonks**: Live match data, fixtures, results, standings, player stats, team logos, lineups, events
- **Supabase**: User auth, user preferences, cached data, player ratings

**SportMonks API Base URL**: `https://api.sportmonks.com/v3/football`
**Auth method**: `?api_token=YOUR_TOKEN` as query param

**IMPORTANT**: API keys are in the `.env` file. Never hardcode them.

---

## Step 1: Install Dependencies

```bash
npx expo install @supabase/supabase-js
npx expo install expo-secure-store
npm install axios
```

Add `babel-plugin-module-resolver` if needed for env vars, or use `react-native-dotenv`.

---

## Step 2: Environment Config

Create `src/config/env.ts`:
```typescript
export const SPORTMONKS_API_TOKEN = process.env.SPORTMONKS_API_TOKEN || '';
export const SPORTMONKS_BASE_URL = 'https://api.sportmonks.com/v3/football';

export const SUPABASE_URL = process.env.SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
```

`.env` file (user fills in values manually):
```
SPORTMONKS_API_TOKEN=your_token_here
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_ANON_KEY=eyJxxxxx
```

---

## Step 3: Find Botola Pro IDs

Before building anything, Claude Code must run these API calls to find the correct league and season IDs:

```
GET https://api.sportmonks.com/v3/football/leagues/search/Botola?api_token=YOUR_TOKEN
```

This returns the Botola Pro league with its `id`. Then get the current season:

```
GET https://api.sportmonks.com/v3/football/leagues/{LEAGUE_ID}?api_token=YOUR_TOKEN&include=currentSeason
```

Store these IDs in env config:
```typescript
export const BOTOLA_LEAGUE_ID = ???; // Fill after first API call
export const BOTOLA_SEASON_ID = ???; // Fill after first API call — this is the season ID, not year
```

**SportMonks uses season IDs (e.g., 25583), NOT years (e.g., 2025).**

---

## Step 4: Supabase Setup

### 4.1 Initialize Client

Create `src/services/supabase.ts`:
```typescript
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/env';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
```

### 4.2 Database Tables (run in Supabase SQL Editor)

```sql
-- Users table (extends Supabase auth.users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  username TEXT UNIQUE,
  favourite_team_id INTEGER,
  followed_team_ids INTEGER[] DEFAULT '{}',
  notification_prefs JSONB DEFAULT '{}',
  email_prefs JSONB DEFAULT '{}',
  onboarding_complete BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Cached teams
CREATE TABLE teams (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  logo_url TEXT,
  venue_name TEXT,
  venue_city TEXT,
  founded INTEGER,
  primary_color TEXT DEFAULT '#003399',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cached players
CREATE TABLE players (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  firstname TEXT,
  lastname TEXT,
  age INTEGER,
  nationality TEXT,
  photo_url TEXT,
  team_id INTEGER REFERENCES teams(id),
  position TEXT,
  number INTEGER,
  rating REAL DEFAULT 0,
  rating_updated_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Player ratings history (proprietary algorithm)
CREATE TABLE player_ratings (
  id SERIAL PRIMARY KEY,
  player_id INTEGER REFERENCES players(id),
  match_id INTEGER,
  rating REAL NOT NULL,
  components JSONB,
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Articles/news
CREATE TABLE articles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT,
  content TEXT,
  category TEXT,
  image_url TEXT,
  team_id INTEGER REFERENCES teams(id),
  published_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Fantasy teams
CREATE TABLE fantasy_teams (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id),
  gameweek INTEGER NOT NULL,
  player_ids INTEGER[] NOT NULL,
  formation TEXT DEFAULT '2-5-5-3',
  captain_id INTEGER,
  vice_captain_id INTEGER,
  total_points INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Quiz scores
CREATE TABLE quiz_scores (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id),
  quiz_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- API response cache
CREATE TABLE cache (
  key TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  cached_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

---

## Step 5: SportMonks API Service Layer

### 5.1 Base API Client

Create `src/services/sportmonks.ts`:
```typescript
import axios from 'axios';
import { SPORTMONKS_API_TOKEN, SPORTMONKS_BASE_URL } from '../config/env';

const api = axios.create({
  baseURL: SPORTMONKS_BASE_URL,
  params: {
    api_token: SPORTMONKS_API_TOKEN,
  },
});

export default api;
```

### 5.2 Football Service

Create `src/services/footballService.ts`:

```typescript
import api from './sportmonks';
import { BOTOLA_LEAGUE_ID, BOTOLA_SEASON_ID } from '../config/env';

// ============ LEAGUES ============

// Find Botola Pro league (run once to get IDs)
export async function searchLeague(name: string) {
  const response = await api.get(`/leagues/search/${name}`);
  return response.data.data;
}

// Get league with current season
export async function getLeagueWithSeason(leagueId: number) {
  const response = await api.get(`/leagues/${leagueId}`, {
    params: { include: 'currentSeason' }
  });
  return response.data.data;
}

// ============ TEAMS ============

// Get all teams in Botola Pro current season
export async function fetchTeams() {
  const response = await api.get(`/teams/seasons/${BOTOLA_SEASON_ID}`, {
    params: { include: 'venue' }
  });
  return response.data.data;
}

// Get single team
export async function fetchTeam(teamId: number) {
  const response = await api.get(`/teams/${teamId}`, {
    params: { include: 'venue,players,coach' }
  });
  return response.data.data;
}

// ============ STANDINGS ============

export async function fetchStandings() {
  const response = await api.get(`/standings/seasons/${BOTOLA_SEASON_ID}`);
  return response.data.data;
}

// Live standings (updated during matches)
export async function fetchLiveStandings() {
  const response = await api.get(`/standings/live/leagues/${BOTOLA_LEAGUE_ID}`);
  return response.data.data;
}

// ============ FIXTURES ============

// Get fixtures for a specific date
export async function fetchFixturesByDate(date: string) {
  // date format: YYYY-MM-DD
  const response = await api.get(`/fixtures/date/${date}`, {
    params: {
      include: 'participants,scores,venue',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`
    }
  });
  return response.data.data;
}

// Get fixtures between two dates
export async function fetchFixturesBetween(startDate: string, endDate: string) {
  const response = await api.get(`/fixtures/between/${startDate}/${endDate}`, {
    params: {
      include: 'participants,scores,venue,state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`
    }
  });
  return response.data.data;
}

// Get fixtures by season (all fixtures)
export async function fetchSeasonFixtures() {
  const response = await api.get(`/fixtures`, {
    params: {
      include: 'participants,scores,state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
      per_page: 50
    }
  });
  return response.data.data;
}

// ============ SINGLE MATCH DETAIL ============

export async function fetchMatchDetail(fixtureId: number) {
  const response = await api.get(`/fixtures/${fixtureId}`, {
    params: {
      include: 'participants,scores,events,statistics,lineups,venue,state,periods'
    }
  });
  return response.data.data;
}

// ============ LIVE SCORES ============

export async function fetchLiveScores() {
  const response = await api.get(`/livescores/latest`, {
    params: {
      include: 'participants,scores,events,state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`
    }
  });
  return response.data.data;
}

// Livescores with inplay data (matches being played right now)
export async function fetchInplayMatches() {
  const response = await api.get(`/livescores/inplay`, {
    params: {
      include: 'participants,scores,events,statistics,state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`
    }
  });
  return response.data.data;
}

// ============ PLAYERS ============

// Get players by team
export async function fetchPlayersByTeam(teamId: number) {
  const response = await api.get(`/players`, {
    params: {
      include: 'statistics',
      filters: `playerTeams:${teamId}`,
      per_page: 50
    }
  });
  return response.data.data;
}

// Get single player with stats
export async function fetchPlayer(playerId: number) {
  const response = await api.get(`/players/${playerId}`, {
    params: { include: 'teams,statistics,position,nationality' }
  });
  return response.data.data;
}

// Search players
export async function searchPlayers(query: string) {
  const response = await api.get(`/players/search/${query}`, {
    params: { include: 'teams,position' }
  });
  return response.data.data;
}

// ============ TOP SCORERS ============

export async function fetchTopScorers() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: { include: 'player,participant' }
  });
  return response.data.data;
}

// ============ TRANSFERS ============

export async function fetchTransfersByTeam(teamId: number) {
  const response = await api.get(`/transfers/teams/${teamId}`);
  return response.data.data;
}

// ============ COACHES ============

export async function fetchCoachesByTeam(teamId: number) {
  const response = await api.get(`/coaches/teams/${teamId}`);
  return response.data.data;
}
```

### 5.3 Caching Service

Create `src/services/cacheService.ts`:

```typescript
import { supabase } from './supabase';

// Cache intervals (in minutes):
// Teams: 10080 (weekly)
// Standings: 120 (2 hours)
// Fixtures: 360 (6 hours)
// Players: 1440 (daily)
// Live scores: 0 (never cache, always fetch fresh)

export async function getCachedOrFetch<T>(
  cacheKey: string,
  fetchFn: () => Promise<T>,
  maxAgeMinutes: number = 60
): Promise<T> {
  try {
    const { data: cached } = await supabase
      .from('cache')
      .select('data, cached_at')
      .eq('key', cacheKey)
      .single();

    if (cached) {
      const ageMinutes = (Date.now() - new Date(cached.cached_at).getTime()) / 60000;
      if (ageMinutes < maxAgeMinutes) {
        return cached.data as T;
      }
    }
  } catch {
    // No cache, fetch fresh
  }

  const freshData = await fetchFn();

  await supabase.from('cache').upsert({
    key: cacheKey,
    data: freshData,
    cached_at: new Date().toISOString()
  });

  return freshData;
}
```

---

## Step 6: Auth Service

Create `src/services/authService.ts`:
```typescript
import { supabase } from './supabase';

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  if (data.user) {
    await supabase.from('profiles').insert({
      id: data.user.id,
      username: email.split('@')[0],
    });
  }
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

export async function getProfile(userId: string) {
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  return data;
}

export async function updateProfile(userId: string, updates: Record<string, any>) {
  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId);
  if (error) throw error;
}
```

---

## Step 7: Data Mapping (SportMonks → App Models)

### Team Mapping
```typescript
// SportMonks returns:
// { id: 123, name: "Wydad AC", short_code: "WAC", image_path: "https://cdn.sportmonks.com/...", venue: { name: "Stade Mohammed V", city_name: "Casablanca" } }

function mapTeam(apiTeam: any) {
  return {
    id: apiTeam.id,
    name: apiTeam.name,
    shortName: apiTeam.short_code || apiTeam.name.substring(0, 3).toUpperCase(),
    logo: apiTeam.image_path, // Real logo URL from SportMonks CDN
    venue: apiTeam.venue?.name,
    city: apiTeam.venue?.city_name,
  };
}
```

### Fixture Mapping
```typescript
// SportMonks fixture:
// { id, starting_at, state: { short_name: "FT" }, participants: [ {id, name, image_path, meta: {location: "home"}}, ... ], scores: [{...}] }

function mapFixture(apiFixture: any) {
  const home = apiFixture.participants?.find((p: any) => p.meta?.location === 'home');
  const away = apiFixture.participants?.find((p: any) => p.meta?.location === 'away');

  return {
    id: apiFixture.id,
    date: apiFixture.starting_at,
    status: apiFixture.state?.short_name || 'NS', // NS, LIVE, HT, FT, etc
    homeTeam: { id: home?.id, name: home?.name, logo: home?.image_path },
    awayTeam: { id: away?.id, name: away?.name, logo: away?.image_path },
    homeScore: home?.meta?.winner !== undefined ? (apiFixture.scores?.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'home')?.score?.goals ?? null) : null,
    awayScore: away?.meta?.winner !== undefined ? (apiFixture.scores?.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'away')?.score?.goals ?? null) : null,
  };
}
```

### Standing Mapping
```typescript
// SportMonks standings:
// { participant_id, position, points, result, details: [ { type_id, value } ] }
// details contain: played, won, draw, lost, goals_for, goals_against, goal_difference

function mapStanding(entry: any, teams: any[]) {
  const team = teams.find(t => t.id === entry.participant_id);
  const detail = (typeId: number) => entry.details?.find((d: any) => d.type_id === typeId)?.value || 0;

  return {
    position: entry.position,
    team: { id: entry.participant_id, name: team?.name, logo: team?.image_path },
    played: detail(129),      // type_id for "played" — verify via API
    won: detail(130),         // type_id for "won"
    drawn: detail(131),       // type_id for "draw"
    lost: detail(132),        // type_id for "lost"
    goalsFor: detail(133),    // type_id for "goals_for"
    goalsAgainst: detail(134),// type_id for "goals_against"
    gd: detail(179),          // type_id for "goal_difference"
    points: entry.points,
  };
}
```

**IMPORTANT**: Standing detail `type_id` values may differ. Claude Code should first call:
```
GET /v3/football/standings/seasons/{SEASON_ID}?api_token=TOKEN
```
And inspect the `details` array to find the correct type_ids for played, won, draw, lost, etc.

### Player Mapping
```typescript
function mapPlayer(apiPlayer: any) {
  return {
    id: apiPlayer.id,
    name: apiPlayer.display_name || apiPlayer.common_name || `${apiPlayer.firstname} ${apiPlayer.lastname}`,
    firstname: apiPlayer.firstname,
    lastname: apiPlayer.lastname,
    photo: apiPlayer.image_path,
    position: apiPlayer.position?.name, // Goalkeeper, Defender, Midfielder, Attacker
    nationality: apiPlayer.nationality?.name,
    number: apiPlayer.jersey_number,
    teamId: apiPlayer.teams?.[0]?.id,
  };
}
```

---

## Step 8: Replace Mock Data in Screens

| Screen | Current Mock | Replace With |
|--------|-------------|-------------|
| LatestScreen | mockData.ts | fetchFixturesBetween(), fetchStandings(), articles from Supabase |
| BotolaScreen | mockMatchData.ts | fetchFixturesBetween(), fetchLiveScores() |
| FixturesScreen | mockMatchData.ts | fetchFixturesBetween(today, +30days) |
| ResultsScreen | mockMatchData.ts | fetchFixturesBetween(-30days, today) filtered by FT status |
| MatchDetailScreen | Hardcoded Wydad vs Raja | fetchMatchDetail(fixtureId) with events, stats, lineups |
| TablesScreen | mockTableData.ts | fetchStandings() |
| PlayerSearchScreen | mockPlayerData.ts | searchPlayers() or fetchPlayersByTeam() |
| PlayerProfileScreen | mockPlayerData.ts | fetchPlayer(playerId) |
| StatsScreen | mockStatsData.ts | fetchTopScorers() |
| TransfersScreen | mockStatsData.ts | fetchTransfersByTeam() for all teams |
| LoginScreen | No auth | signIn() |
| CreatePasswordScreen | No auth | signUp() |
| OnboardingScreens | AsyncStorage only | updateProfile() to Supabase |

### Pattern for each screen:
```typescript
const [data, setData] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);

useEffect(() => { loadData(); }, []);

async function loadData() {
  try {
    setLoading(true);
    const result = await getCachedOrFetch('cache-key', fetchFunction, cacheMinutes);
    setData(mapFunction(result));
  } catch (err: any) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
}

if (loading) return <SkeletonLoader />;
if (error) return <EmptyState title="Error" message={error} onAction={loadData} />;
```

---

## Step 9: Replace TeamLogoPlaceholder with Real Logos

Every team from SportMonks has an `image_path` with a real logo URL.

```typescript
// Before (placeholder)
<TeamLogoPlaceholder name={team.name} color={team.color} size={40} />

// After (real logo)
<Image
  source={{ uri: team.logo }}
  style={{ width: 40, height: 40 }}
  resizeMode="contain"
  onError={() => { /* fallback to placeholder */ }}
/>
```

Keep TeamLogoPlaceholder as a fallback.

---

## Step 10: Auth Flow

1. **CreatePasswordScreen** → `signUp(email, password)`
2. **LoginScreen** → `signIn(email, password)`
3. **VerifyEmailScreen** → Supabase sends verification email automatically
4. **Onboarding complete** → `updateProfile()` with favourite_team_id, followed_team_ids, prefs
5. **App.tsx** → Check auth state to show onboarding vs main tabs

---

## Build Order for Claude Code

Execute in this exact order. **Test after EVERY step.**

1. **Install dependencies** (axios, @supabase/supabase-js, expo-secure-store)
2. **Create env config** (src/config/env.ts) — leave API token empty, user fills in .env
3. **Create Supabase client** (src/services/supabase.ts)
4. **Provide SQL to user** to run in Supabase dashboard
5. **Build SportMonks API client** (src/services/sportmonks.ts)
6. **Build football service** (src/services/footballService.ts)
7. **Build cache service** (src/services/cacheService.ts)
8. **Build auth service** (src/services/authService.ts)
9. **Test API connection** — call searchLeague('Botola') and log the league ID + season ID
10. **Store league/season IDs** in env config
11. **Test fetchTeams()** — log all 16 Botola Pro teams with their real logo URLs
12. **Replace TablesScreen** with real standings
13. **Replace FixturesScreen** with real fixtures
14. **Replace ResultsScreen** with real results
15. **Replace MatchDetailScreen** with real match data (events, stats, lineups)
16. **Replace BotolaScreen** hub with real data
17. **Replace LatestScreen** home feed
18. **Replace PlayerSearchScreen** and **PlayerProfileScreen**
19. **Replace StatsScreen** (top scorers)
20. **Replace TransfersScreen**
21. **Wire up auth** (Login + CreatePassword)
22. **Wire up onboarding** preferences to Supabase
23. **Replace TeamLogoPlaceholder** everywhere with real logos
24. **Final test** — all screens show real data, no mock data remaining

**RULE: Test the app after each step. Do NOT proceed if there are errors.**

---

## SportMonks API Quick Reference

| Endpoint | URL |
|----------|-----|
| Search league | `/leagues/search/{name}` |
| League + season | `/leagues/{id}?include=currentSeason` |
| Teams by season | `/teams/seasons/{season_id}` |
| Standings | `/standings/seasons/{season_id}` |
| Live standings | `/standings/live/leagues/{league_id}` |
| Fixtures by date | `/fixtures/date/{YYYY-MM-DD}` |
| Fixtures between | `/fixtures/between/{start}/{end}` |
| Single fixture | `/fixtures/{id}?include=participants,scores,events,statistics,lineups` |
| Live scores | `/livescores/latest` |
| Inplay matches | `/livescores/inplay` |
| Players search | `/players/search/{name}` |
| Player by ID | `/players/{id}` |
| Top scorers | `/topscorers/seasons/{season_id}` |
| Transfers by team | `/transfers/teams/{team_id}` |
| Coaches by team | `/coaches/teams/{team_id}` |

**All endpoints**: Add `?api_token=YOUR_TOKEN`
**Includes**: `&include=participants,scores,events`
**Filters**: `&filters=fixtureLeagues:{league_id}`
**Pagination**: `&per_page=50&page=1`
