/**
 * fantasyService Patch — Transfer Deadlines + Chip Sync Fix
 * 
 * INSTRUCTIONS FOR CLAUDE CODE:
 * This file contains the code changes to apply to the existing src/services/fantasyService.ts
 * Do NOT replace the whole file. Apply these changes to the existing code.
 * 
 * CHANGE 1: Add transfer deadline check to makeTransfer()
 * CHANGE 2: Fix chip dual-tracking (fantasy_chips as source of truth)
 * CHANGE 3: Ensure player_ids are consistently number[] type
 */

// ═══════════════════════════════════════════════
// CHANGE 1: Import gameweekManager at the top of fantasyService.ts
// ═══════════════════════════════════════════════

/*
ADD this import at the top of the file:

import { isTransferWindowOpen } from './gameweekManager';
*/

// ═══════════════════════════════════════════════
// CHANGE 2: Wrap makeTransfer() with deadline check
// ═══════════════════════════════════════════════

/*
FIND the existing makeTransfer function and ADD the deadline check at the very beginning, 
before any other logic. The function signature stays the same.

Inside makeTransfer(), add this block at the TOP:

  // ── Transfer Deadline Check ──
  const windowStatus = await isTransferWindowOpen();
  if (!windowStatus.isOpen) {
    return {
      success: false,
      error: windowStatus.message,
    };
  }

This ensures no transfers go through after the deadline.
*/

// ═══════════════════════════════════════════════
// CHANGE 3: Fix chip dual-tracking
// ═══════════════════════════════════════════════

/*
The problem: Chip usage is tracked in TWO places that can desync:
  1. fantasy_teams columns: wildcard_used, free_hit_used, bench_boost_used, triple_captain_used
  2. fantasy_chips table: individual activation records

FIX: Make fantasy_chips table the source of truth.

REPLACE the existing getChipUsages function with this:
*/

export async function getChipUsages(
  userId: string,
  seasonId: number = 26027 // SEASON_ID from env
): Promise<{
  wildcard: number;
  free_hit: number;
  bench_boost: number;
  triple_captain: number;
}> {
  const { data, error } = await (null as any) // Replace with: supabase
    .from('fantasy_chips')
    .select('chip_type')
    .eq('user_id', userId)
    .eq('season_id', seasonId);

  if (error || !data) {
    console.error('[FantasyService] Failed to get chip usages:', error?.message);
    return { wildcard: 0, free_hit: 0, bench_boost: 0, triple_captain: 0 };
  }

  // Count usages per chip type from the chips table (source of truth)
  const counts = {
    wildcard: 0,
    free_hit: 0,
    bench_boost: 0,
    triple_captain: 0,
  };

  for (const row of data) {
    const chipType = row.chip_type as keyof typeof counts;
    if (chipType in counts) {
      counts[chipType]++;
    }
  }

  return counts;
}

/*
ALSO UPDATE activateChip to sync both sources:

In the existing activateChip function, AFTER inserting into fantasy_chips table, 
ADD this sync step:
*/

async function syncChipCountsToTeam(
  userId: string,
  seasonId: number = 26027
): Promise<void> {
  const counts = await getChipUsages(userId, seasonId);

  await (null as any) // Replace with: supabase
    .from('fantasy_teams')
    .update({
      wildcard_used: counts.wildcard,
      free_hit_used: counts.free_hit,
      bench_boost_used: counts.bench_boost,
      triple_captain_used: counts.triple_captain,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('season_id', seasonId);
}

/*
Call syncChipCountsToTeam(userId, seasonId) at the end of activateChip(),
right after the successful insert into fantasy_chips.
*/

// ═══════════════════════════════════════════════
// CHANGE 4: Fix player_ids type consistency
// ═══════════════════════════════════════════════

/*
The database stores player_ids as INTEGER[], but the app sometimes treats them as strings.

SEARCH the entire codebase for these patterns and fix them:

1. In fantasyService.ts — ensure all player_ids going TO the database are number[]:

   // BEFORE (broken):
   player_ids: selectedPlayers.map(p => p.id)  // p.id might be string
   
   // AFTER (fixed):
   player_ids: selectedPlayers.map(p => typeof p.id === 'string' ? parseInt(p.id, 10) : p.id)

2. In CreateTeamScreen.tsx — when reading from database, ensure IDs are numbers:

   // AFTER fetching fantasy team:
   const playerIds: number[] = (team.player_ids ?? []).map((id: any) => Number(id));

3. In TransferScreen.tsx — same treatment:

   // When building transfer payload:
   player_in_id: Number(playerIn.id),
   player_out_id: Number(playerOut.id),

4. Create a utility function in fantasyService.ts:

   export function ensureNumberIds(ids: (string | number)[]): number[] {
     return ids.map(id => typeof id === 'string' ? parseInt(id, 10) : id).filter(id => !isNaN(id));
   }

   Use this utility at EVERY boundary where player_ids are read from or written to Supabase.
*/

// ═══════════════════════════════════════════════
// CHANGE 5: Add a useGameweekInfo hook
// ═══════════════════════════════════════════════

/*
CREATE a new hook in src/hooks/useGameweekInfo.ts (or add to useFootballData.ts):

import { useState, useEffect, useCallback } from 'react';
import { getCurrentGameweek, isTransferWindowOpen, GameweekInfo } from '@/services/gameweekManager';

export function useGameweekInfo() {
  const [gwInfo, setGwInfo] = useState<GameweekInfo | null>(null);
  const [transferWindow, setTransferWindow] = useState<{
    isOpen: boolean;
    deadline: Date | null;
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [gw, tw] = await Promise.all([
        getCurrentGameweek(),
        isTransferWindowOpen(),
      ]);

      setGwInfo(gw);
      setTransferWindow({
        isOpen: tw.isOpen,
        deadline: tw.deadline,
        message: tw.message,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gameweek info');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { gwInfo, transferWindow, loading, error, refresh };
}

USE this hook in:
  - FantasyScreen.tsx (show current GW, deadline countdown)
  - TransferScreen.tsx (show deadline, disable button if closed)
  - FantasyStack header (GW indicator)
*/
