# BOTOLA GO — Phase 2 Implementation Files

> Drop all files from this package into the project. Then follow the instructions below.

---

## Files Included

| File | Destination | Action |
|------|-------------|--------|
| `src/services/scoringEngine.ts` | `src/services/scoringEngine.ts` | **NEW** — Copy directly |
| `src/services/gameweekManager.ts` | `src/services/gameweekManager.ts` | **NEW** — Copy directly |
| `src/hooks/useGameweekInfo.ts` | `src/hooks/useGameweekInfo.ts` | **NEW** — Copy directly |
| `src/services/fantasyService.patch.ts` | N/A (reference file) | **PATCH** — Apply changes to existing `fantasyService.ts` |
| `supabase/functions/process-gameweek/index.ts` | `supabase/functions/process-gameweek/index.ts` | **NEW** — Copy directly |
| `phase2_migration.sql` | Project root | **NEW** — Run in Supabase SQL Editor |

---

## Execution Order for Claude Code

### Step 1: Run Database Migrations

```bash
# First, if not already done, run the existing migration:
# Open Supabase SQL Editor → paste and run: fantasy_migration.sql

# Then run the Phase 2 migration:
# Open Supabase SQL Editor → paste and run: phase2_migration.sql
```

Verify columns exist:
```sql
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'fantasy_teams' 
ORDER BY column_name;
-- Should include: manager_name, gw_points, current_gameweek, active_chip,
-- wildcard_used, free_hit_used, bench_boost_used, triple_captain_used,
-- pre_free_hit_player_ids, pre_free_hit_captain_id, pre_free_hit_vice_captain_id
```

### Step 2: Copy New Files

```bash
# Copy these files into the project exactly as-is:
cp src/services/scoringEngine.ts    → BotolaGo_Project/src/services/scoringEngine.ts
cp src/services/gameweekManager.ts  → BotolaGo_Project/src/services/gameweekManager.ts
cp src/hooks/useGameweekInfo.ts     → BotolaGo_Project/src/hooks/useGameweekInfo.ts
cp supabase/functions/process-gameweek/index.ts → BotolaGo_Project/supabase/functions/process-gameweek/index.ts
```

### Step 3: Fix Imports in New Files

The new files reference `@/config/env` for `SEASON_ID`. Check the existing `src/config/env.ts` file:
- If `SEASON_ID` is exported → no change needed
- If it's called something else (like `SPORTMONKS_SEASON_ID`) → update imports in `scoringEngine.ts` and `gameweekManager.ts`
- If it doesn't exist → add: `export const SEASON_ID = 26027;` to `env.ts`

Also check that `fetchSeasonFixtures` is exported from `footballService.ts`. If the function name differs, update imports in both `scoringEngine.ts` and `gameweekManager.ts`.

### Step 4: Patch fantasyService.ts

Open `src/services/fantasyService.ts` and apply the changes described in `fantasyService.patch.ts`:

**4a. Add import at top:**
```typescript
import { isTransferWindowOpen } from './gameweekManager';
```

**4b. Add transfer deadline check to `makeTransfer()`:**
At the very beginning of the function body, before any other logic:
```typescript
const windowStatus = await isTransferWindowOpen();
if (!windowStatus.isOpen) {
  return { success: false, error: windowStatus.message };
}
```

**4c. Add the `ensureNumberIds` utility:**
```typescript
export function ensureNumberIds(ids: (string | number)[]): number[] {
  return ids.map(id => typeof id === 'string' ? parseInt(id, 10) : id).filter(id => !isNaN(id));
}
```

**4d. Fix chip tracking — update `getChipUsages` and `activateChip`:**
See the detailed implementation in `fantasyService.patch.ts`. Make `fantasy_chips` table the source of truth, sync counts back to `fantasy_teams` columns.

**4e. Use `ensureNumberIds()` everywhere player_ids are read/written:**
Search for `.player_ids` across the codebase and wrap with the utility.

### Step 5: Fix ID Type Mismatch

Search the entire `src/` directory for places where player IDs might be strings:

```bash
grep -rn "player_ids" src/ --include="*.ts" --include="*.tsx"
grep -rn "playerId" src/ --include="*.ts" --include="*.tsx"  
grep -rn "captain_id" src/ --include="*.ts" --include="*.tsx"
```

Ensure:
- Database writes always use `number[]` (not `string[]`)
- When reading from Supabase, cast: `.map((id: any) => Number(id))`
- `captain_id` and `vice_captain_id` are always `number | null`

Key files to check:
- `src/screens/fantasy/CreateTeamScreen.tsx`
- `src/screens/fantasy/TransferScreen.tsx`
- `src/screens/fantasy/FantasyScreen.tsx`
- `src/services/fantasyService.ts`

### Step 6: Wire Up Screens

**6a. FantasyScreen.tsx — Add gameweek display + deadline:**
```typescript
import { useGameweekInfo, useDeadlineCountdown } from '@/hooks/useGameweekInfo';

// Inside component:
const { gwInfo, transferWindow } = useGameweekInfo();
const countdown = useDeadlineCountdown(transferWindow?.deadline ?? null);

// In JSX — show current GW and deadline:
// "Gameweek 15 • Deadline: 2d 5h 30m"
```

**6b. TransferScreen.tsx — Disable transfers after deadline:**
```typescript
import { useGameweekInfo } from '@/hooks/useGameweekInfo';

const { transferWindow } = useGameweekInfo();

// Disable the confirm/make transfer button:
// disabled={!transferWindow?.isOpen}

// Show deadline message:
// {!transferWindow?.isOpen && <Text>{transferWindow?.message}</Text>}
```

**6c. Add Free Hit pre-save logic in fantasyService.ts:**
When a user activates the Free Hit chip, save their current squad before allowing changes:

```typescript
// In activateChip(), when chip_type === 'free_hit':
// Before inserting into fantasy_chips, save current state:
const { data: currentTeam } = await supabase
  .from('fantasy_teams')
  .select('player_ids, captain_id, vice_captain_id')
  .eq('user_id', userId)
  .single();

if (currentTeam) {
  await supabase.from('fantasy_teams').update({
    pre_free_hit_player_ids: currentTeam.player_ids,
    pre_free_hit_captain_id: currentTeam.captain_id,
    pre_free_hit_vice_captain_id: currentTeam.vice_captain_id,
  }).eq('user_id', userId);
}
```

### Step 7: Deploy Edge Function

```bash
# From project root:
supabase functions deploy process-gameweek

# Set the secret (SportMonks API token):
supabase secrets set SPORTMONKS_API_TOKEN=your_token_here

# Test manually:
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/process-gameweek \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"gameweek": 1}'

# Schedule CRON (run in SQL Editor):
# Check every 15 minutes for completed gameweeks:
SELECT cron.schedule(
  'process-gameweek-cron',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://YOUR_PROJECT.supabase.co/functions/v1/process-gameweek',
    headers := '{"Authorization": "Bearer YOUR_ANON_KEY", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  )
  $$
);
```

### Step 8: Verify

```bash
# Run TypeScript check:
npx tsc --noEmit

# If there are import errors, check:
# 1. @/ alias resolves to src/ (babel.config.js module-resolver)
# 2. SEASON_ID export exists in config/env.ts
# 3. fetchSeasonFixtures and fetchMatchDetail are exported from footballService.ts
```

---

## What Each File Does

### scoringEngine.ts
The heart of the fantasy game. Takes match data from SportMonks API, extracts player statistics (goals, assists, saves, cards, minutes, etc.), and calculates fantasy points using the FPL scoring table. Processes entire gameweeks by scoring all players, then calculating each fantasy team's total based on their squad, captain selection, and active chips.

### gameweekManager.ts
Determines which gameweek is "current" by analyzing the fixture calendar. Manages the lifecycle: detects when all matches are done, triggers scoring, advances the GW counter, resets free transfers, handles Free Hit reverts, and enforces transfer deadlines (90 min before first kickoff).

### useGameweekInfo.ts
React hook that provides gameweek state to UI screens. Polls every 5 minutes, refreshes when app comes to foreground. Includes a `useDeadlineCountdown` hook that returns a live "2d 5h 30m" string.

### process-gameweek/index.ts
Standalone Supabase Edge Function (Deno) that runs the scoring engine server-side using the service_role key (bypasses RLS). Auto-detects which gameweek needs processing. Can be triggered by CRON or manual HTTP call.

### phase2_migration.sql
Database changes: fixes leaderboard RLS conflict, adds `player_gameweek_points` table for per-player scoring data, adds `scoring_log` for tracking processed GWs, adds `pre_free_hit_*` columns for Free Hit revert.

### fantasyService.patch.ts
Reference file with code changes to apply to the existing `fantasyService.ts`. NOT a standalone file — read it and apply the patches manually.
