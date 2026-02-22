# Botola Go — Phase 2.5: Remaining Integration Tasks

## Context

Phase 2 is complete. 7 new files created, 20 modified, 0 TS errors, clean build. But several screens still use mock data and auth is not wired up. This document covers the remaining tasks in priority order.

**RULE: Test after every task. Do NOT proceed if there are errors.**
**RULE: Do not remove features — restore anything that was removed (Top Assists, Clean Sheets, Commentary).**

---

## Task 1: Wire Up Supabase Auth (CRITICAL)

Auth is currently UI-only. Connect it to Supabase.

### 1A: Create Auth Context

Create `src/context/AuthContext.tsx`:

```typescript
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  profile: any | null;
  updateProfile: (updates: Record<string, any>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      else setProfile(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId: string) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    setProfile(data);
  }

  async function handleSignUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    // Create profile row
    if (data.user) {
      await supabase.from('profiles').insert({
        id: data.user.id,
        username: email.split('@')[0],
      });
    }
  }

  async function handleSignIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  async function handleUpdateProfile(updates: Record<string, any>) {
    if (!user) return;
    const { error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);
    if (error) throw error;
    setProfile((prev: any) => ({ ...prev, ...updates }));
  }

  return (
    <AuthContext.Provider value={{
      user, session, loading, profile,
      signUp: handleSignUp,
      signIn: handleSignIn,
      signOut: handleSignOut,
      updateProfile: handleUpdateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
```

### 1B: Wrap App in AuthProvider

In `App.tsx` (or the root layout), wrap everything:
```typescript
<AuthProvider>
  {/* existing navigation */}
</AuthProvider>
```

### 1C: Connect LoginScreen

Find the LoginScreen. Replace the mock login handler:
```typescript
const { signIn } = useAuth();
const [error, setError] = useState('');
const [loading, setLoading] = useState(false);

async function handleLogin() {
  try {
    setLoading(true);
    setError('');
    await signIn(email, password);
    // Navigation will happen automatically via auth state change
  } catch (err: any) {
    setError(err.message || 'Login failed');
  } finally {
    setLoading(false);
  }
}
```

Display the error message in the UI. Show a loading spinner on the button when loading=true.

### 1D: Connect CreatePasswordScreen (Sign Up)

Same pattern:
```typescript
const { signUp } = useAuth();

async function handleSignUp() {
  try {
    setLoading(true);
    await signUp(email, password);
    // Navigate to verify email or main app
  } catch (err: any) {
    setError(err.message || 'Sign up failed');
  } finally {
    setLoading(false);
  }
}
```

### 1E: Connect Sign Out

In ManageAccountScreen or Settings, find the sign out button:
```typescript
const { signOut } = useAuth();

async function handleSignOut() {
  await signOut();
  // Navigate back to login/welcome
}
```

### 1F: Wire Onboarding to Supabase

In FavouriteTeamScreen, when user selects a team:
```typescript
const { updateProfile } = useAuth();

async function handleTeamSelect(teamId: number) {
  await updateProfile({ favourite_team_id: teamId });
  // Navigate to next onboarding step
}
```

In OtherTeamsScreen, when user selects followed teams:
```typescript
async function handleFollowedTeams(teamIds: number[]) {
  await updateProfile({ followed_team_ids: teamIds });
}
```

In NotificationPrefsScreen:
```typescript
async function handleNotificationPrefs(prefs: object) {
  await updateProfile({ notification_prefs: prefs });
}
```

At the end of onboarding:
```typescript
await updateProfile({ onboarding_complete: true });
```

### 1G: Auth-Gated Navigation

In the root navigator, check auth state to decide what to show:
```typescript
const { user, loading, profile } = useAuth();

if (loading) return <SplashScreen />;

if (!user) return <AuthStack />; // Login, Sign Up screens
if (!profile?.onboarding_complete) return <OnboardingStack />;
return <MainTabs />; // The 5-tab app
```

**TEST: Sign up a new account, complete onboarding, sign out, sign back in. Verify profile data persists in Supabase.**

---

## Task 2: Restore Top Assists + Clean Sheets on StatsScreen

SportMonks topscorers endpoint supports different types. The type IDs are:
- Goals: type_id 208
- Assists: type_id 209
- Cards: type_id 210

### 2A: Add to footballService.ts

```typescript
export async function fetchTopAssists() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: {
      include: 'player;participant',
      filters: 'topscorerTypes:209'
    }
  });
  return response.data.data;
}

export async function fetchTopCards() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: {
      include: 'player;participant',
      filters: 'topscorerTypes:210'
    }
  });
  return response.data.data;
}
```

**NOTE**: The type_id values (208, 209, 210) may be different. First verify by calling:
```
GET /v3/core/types?api_token=TOKEN
```
Or call the topscorers endpoint without a filter and inspect what type_ids come back. Use the correct ones.

### 2B: Add hooks in useFootballData.ts

```typescript
export function useTopAssists() {
  return useFootballQuery('top-assists', () =>
    getCachedOrFetch('topAssists', fetchTopAssists, 120)
  );
}

export function useTopCards() {
  return useFootballQuery('top-cards', () =>
    getCachedOrFetch('topCards', fetchTopCards, 120)
  );
}
```

### 2C: Add mapper in dataMappers.ts

Use the same mapper as top scorers but change the stat field name:
```typescript
export function mapTopAssist(entry: any) {
  // Same structure as mapTopScorer but the stat value is assists instead of goals
  return {
    player: {
      id: entry.player?.id,
      name: entry.player?.display_name || entry.player?.common_name,
      photo: entry.player?.image_path,
    },
    team: {
      id: entry.participant?.id,
      name: entry.participant?.name,
      logo: entry.participant?.image_path,
    },
    value: entry.total, // number of assists
  };
}
```

### 2D: Restore sections in StatsScreen

Bring back the Top Assists and Clean Sheets sections in the StatsScreen UI. Use the same layout as Top Scorers but with different data. If clean sheets data is not available from SportMonks topscorers, keep that section with a "Coming Soon" placeholder.

**TEST: StatsScreen shows Top Scorers AND Top Assists with real data.**

---

## Task 3: Fix Transfers Screen

### 3A: Investigate API Response Shape

First, call the transfers endpoint and log the full response:
```typescript
const result = await fetchTransfersByTeam(someTeamId);
console.log(JSON.stringify(result, null, 2));
```

### 3B: Create Transfer Mapper

Based on the SportMonks response, create a mapper. SportMonks transfers typically look like:
```json
{
  "id": 123,
  "player_id": 456,
  "type": "loan" | "transfer",
  "from_team_id": 789,
  "to_team_id": 101,
  "date": "2025-01-15",
  "amount": 500000,
  "player": { "display_name": "...", "image_path": "..." }
}
```

Map this to whatever the TransfersScreen expects.

### 3C: Create useTransfers hook

```typescript
export function useTransfers() {
  // Fetch transfers for all 16 Botola teams
  // Combine and sort by date (most recent first)
  // Cache for 6 hours
}
```

**IMPORTANT**: Fetching transfers for all 16 teams = 16 API calls. To conserve API calls:
- Cache aggressively (6+ hours)
- Consider only fetching for the user's favourite team initially
- Load other teams on demand

### 3D: Update TransfersScreen

Replace mock data with useTransfers() hook. Keep the same UI layout.

**TEST: TransfersScreen shows real transfer data.**

---

## Task 4: Player Search + Player Profile

### 4A: Check API Plan Coverage

First, test if the player endpoints work on the current SportMonks plan:
```typescript
// Test 1: Search
const result = await api.get('/players/search/Laba', { params: { api_token: TOKEN } });
console.log(result.data);

// Test 2: Players by team
const result2 = await api.get('/squads/teams/${someTeamId}', {
  params: { api_token: TOKEN, include: 'player' }
});
console.log(result2.data);
```

If these return 403 or "plan does not include", then player data is not available on the current plan. In that case, skip this task and note it as a plan limitation.

### 4B: If Player Data IS Available

Create `fetchSquad()` in footballService.ts:
```typescript
export async function fetchSquad(teamId: number) {
  const response = await api.get(`/squads/teams/${teamId}`, {
    params: { include: 'player' }
  });
  return response.data.data;
}
```

Create mapper:
```typescript
export function mapSquadPlayer(entry: any) {
  return {
    id: entry.player?.id || entry.player_id,
    name: entry.player?.display_name || entry.player?.common_name,
    photo: entry.player?.image_path,
    position: entry.position_id, // Map position_id to name
    number: entry.jersey_number,
    teamId: entry.team_id,
  };
}
```

Create `useSquad(teamId)` hook.

Update PlayerSearchScreen to:
1. Show all players from user's favourite team by default
2. Allow switching teams via dropdown
3. Search filters by name locally (no API call per keystroke)

Update PlayerProfileScreen to fetch full player data with stats.

**TEST: Player search shows real players, tapping a player shows their real profile.**

---

## Task 5: Restore Commentary in MatchDetailScreen

### 5A: Check if commentaries are available

```typescript
const result = await api.get(`/commentaries/fixtures/${someFixtureId}`, {
  params: { api_token: TOKEN }
});
console.log(result.data);
```

If this works, create a mapper and hook.

### 5B: If commentaries ARE available

Add to footballService.ts:
```typescript
export async function fetchCommentary(fixtureId: number) {
  const response = await api.get(`/commentaries/fixtures/${fixtureId}`);
  return response.data.data;
}
```

Map to the commentary timeline format the MatchDetailScreen originally used.

### 5C: If commentaries are NOT available

Use the events data (already included in fetchMatchDetail) to build a timeline:
- Goals → "⚽ Goal! Player Name (minute')"
- Yellow card → "🟨 Yellow Card — Player Name (minute')"
- Red card → "🟥 Red Card — Player Name (minute')"
- Substitution → "🔄 Sub: Player In ↔ Player Out (minute')"

This gives a basic match timeline without needing the commentaries endpoint.

**TEST: MatchDetailScreen shows a timeline of match events.**

---

## Task 6: Seed Articles in Supabase

Since articles don't come from SportMonks, we need initial content in Supabase.

### 6A: Create article seeding script

Create a file `scripts/seedArticles.ts` (for reference, not to run in the app):

```sql
-- Run this in Supabase SQL Editor
INSERT INTO articles (title, subtitle, content, category, image_url, published_at) VALUES
('Botola Pro 2025-26 Season Preview', 'Everything you need to know', 'The new Botola Pro season kicks off with 16 teams competing...', 'news', NULL, NOW()),
('Top Transfers This Window', 'Key signings across the league', 'The winter transfer window has brought several exciting...', 'transfers', NULL, NOW()),
('Wydad vs Raja: The Eternal Derby', 'History of Morocco''s biggest rivalry', 'The Casablanca derby is one of Africa''s most passionate...', 'feature', NULL, NOW()),
('Fantasy Botola: Gameweek Tips', 'Best picks for this round', 'Looking ahead to the next gameweek...', 'fantasy', NULL, NOW()),
('Rising Stars of Botola Pro', 'Young players to watch', 'Several talented youngsters are making their mark...', 'feature', NULL, NOW());
```

### 6B: Create articles hook

Add to footballService.ts:
```typescript
export async function fetchArticles(limit: number = 10) {
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}
```

Add `useArticles()` hook. Replace mock articles in LatestScreen with real ones from Supabase.

**TEST: LatestScreen shows articles from Supabase.**

---

## Task 7: Player Rating Algorithm Integration

Read the file `botola_go_player_rating_algorithm.md` — it contains the full algorithm spec.

### 7A: Create `src/services/ratingService.ts`

Copy the implementation from the algorithm spec. It includes:
- `calculateMatchRating(stats, position)` → returns 0-100
- `calculateSeasonRating(matchRatings[])` → returns 0-100 or null
- `getRatingTier(rating)` → returns { label, color, emoji }
- `mapLineupToMatchStats(lineup, teamConceded)` → converts SportMonks data
- `mapPosition(positionName)` → converts to GK/DEF/MID/FWD

### 7B: Create `src/services/ratingPipeline.ts`

```typescript
export async function processMatchRatings(fixtureId: number) {
  // 1. Fetch fixture with lineups
  const match = await fetchMatchDetail(fixtureId);
  
  // 2. Get goals conceded per team from scores
  // 3. Loop through all lineups
  // 4. Calculate rating for each player
  // 5. Store in Supabase player_ratings table
  // 6. Update player's season rating in players table
}
```

### 7C: Create a manual trigger

For now (before we have CRON jobs), add a developer-only way to trigger rating calculation. This could be a button in Settings that's only visible in dev mode, or a script that can be run manually.

### 7D: Update RatingBadge component

Update the existing RatingBadge to use the new 6-tier color system from getRatingTier().

**TEST: Run processMatchRatings() on a completed fixture. Check Supabase player_ratings table has entries. Check players table has updated ratings.**

---

## Build Order Summary

| Order | Task | Priority | Est. Effort |
|-------|------|----------|-------------|
| 1 | Auth (1A-1G) | CRITICAL | Medium |
| 2 | Top Assists + Clean Sheets (2A-2D) | HIGH | Small |
| 3 | Match Events Timeline (5A-5C) | HIGH | Small |
| 4 | Seed Articles (6A-6B) | MEDIUM | Small |
| 5 | Transfers (3A-3D) | MEDIUM | Medium |
| 6 | Player Search/Profile (4A-4B) | MEDIUM | Medium |
| 7 | Rating Algorithm (7A-7D) | MEDIUM | Large |

**Execute in this order. Test after each task. Do not skip.**
