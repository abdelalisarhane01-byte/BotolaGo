/**
 * Gameweek Manager for Botola Go
 * 
 * Handles gameweek lifecycle:
 *   - Determine current gameweek from fixture calendar
 *   - Check gameweek completion
 *   - Advance gameweek (trigger scoring, reset transfers, clear chips)
 *   - Transfer deadline enforcement
 *   - Free Hit revert logic
 * 
 * Dependencies:
 *   - scoringEngine.ts (processGameweek)
 *   - footballService.ts (fetchSeasonFixtures)
 *   - supabase.ts (database operations)
 * 
 * Usage:
 *   import { getCurrentGameweek, advanceGameweek, isTransferWindowOpen } from '@/services/gameweekManager';
 */

import { supabase } from './supabase';
import { fetchSeasonFixtures } from './footballService';
import { processGameweek, isGameweekComplete } from './scoringEngine';
import { BOTOLA_SEASON_ID as SEASON_ID } from '@/config/env';

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

export interface GameweekInfo {
  current: number;
  isComplete: boolean;
  isLive: boolean;
  nextDeadline: Date | null;
  totalGameweeks: number;
}

interface FixtureBasic {
  id: number;
  round_id?: number;
  round?: { data?: { name?: string } };
  matchweek?: number;
  gameweek?: number;
  starting_at?: string;
  starting_at_timestamp?: number;
  status?: string;
  state?: string;
  time?: { starting_at?: { date_time?: string } };
}

interface GroupedGameweek {
  gameweek: number;
  fixtures: FixtureBasic[];
  firstKickoff: Date;
  lastKickoff: Date;
  allFinished: boolean;
  hasLive: boolean;
}

// Transfer deadline: 90 minutes before first kickoff of the gameweek
const DEADLINE_BUFFER_MS = 90 * 60 * 1000; // 90 minutes in ms

// ──────────────────────────────────────────────
// Fixture Grouping
// ──────────────────────────────────────────────

/**
 * Group all season fixtures by gameweek/round number.
 * Returns sorted array of gameweeks with their fixtures and metadata.
 */
async function getGroupedGameweeks(): Promise<GroupedGameweek[]> {
  const allFixtures = await fetchSeasonFixtures();
  if (!allFixtures || allFixtures.length === 0) return [];

  // Group by round number
  const grouped = new Map<number, FixtureBasic[]>();

  for (const fixture of allFixtures) {
    const gwNumber = extractRoundNumber(fixture);
    if (gwNumber <= 0) continue;

    if (!grouped.has(gwNumber)) {
      grouped.set(gwNumber, []);
    }
    grouped.get(gwNumber)!.push(fixture);
  }

  // Build gameweek info for each group
  const finishedStatuses = ['FT', 'AET', 'FT_PEN', 'FINISHED', 'ENDED'];
  const liveStatuses = ['LIVE', 'HT', '1H', '2H', 'ET', 'PEN_LIVE', 'INPLAY', 'IN_PLAY'];

  const gameweeks: GroupedGameweek[] = [];

  for (const [gwNumber, fixtures] of grouped) {
    const kickoffs = fixtures
      .map(f => parseKickoffTime(f))
      .filter((d): d is Date => d !== null)
      .sort((a, b) => a.getTime() - b.getTime());

    const firstKickoff = kickoffs[0] ?? new Date(0);
    const lastKickoff = kickoffs[kickoffs.length - 1] ?? new Date(0);

    const allFinished = fixtures.every(f => {
      const status = (f.status ?? f.state ?? '').toUpperCase();
      return finishedStatuses.some(s => status.includes(s));
    });

    const hasLive = fixtures.some(f => {
      const status = (f.status ?? f.state ?? '').toUpperCase();
      return liveStatuses.some(s => status.includes(s));
    });

    gameweeks.push({
      gameweek: gwNumber,
      fixtures,
      firstKickoff,
      lastKickoff,
      allFinished,
      hasLive,
    });
  }

  // Sort by gameweek number
  gameweeks.sort((a, b) => a.gameweek - b.gameweek);

  return gameweeks;
}

/**
 * Extract gameweek/round number from a fixture object.
 */
function extractRoundNumber(fixture: any): number {
  const roundNumber = fixture.round?.data?.name ?? fixture.round_id ?? fixture.matchweek ?? fixture.gameweek ?? 0;
  if (typeof roundNumber === 'number') return roundNumber;
  const parsed = parseInt(String(roundNumber).replace(/\D/g, ''), 10);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Parse kickoff time from various fixture formats.
 */
function parseKickoffTime(fixture: FixtureBasic): Date | null {
  // Try different SportMonks date formats
  const dateStr = fixture.starting_at
    ?? fixture.time?.starting_at?.date_time
    ?? null;

  if (dateStr) {
    const date = new Date(dateStr);
    if (!isNaN(date.getTime())) return date;
  }

  if (fixture.starting_at_timestamp) {
    return new Date(fixture.starting_at_timestamp * 1000);
  }

  return null;
}

// ──────────────────────────────────────────────
// Current Gameweek Detection
// ──────────────────────────────────────────────

/**
 * Determine the current gameweek based on the fixture calendar.
 * 
 * Logic:
 *   1. If matches are currently live → that gameweek
 *   2. If a GW just finished and next hasn't started → the finished GW
 *   3. If between gameweeks → the next upcoming GW
 *   4. Before season → 1
 *   5. After season → last GW
 */
export async function getCurrentGameweek(): Promise<GameweekInfo> {
  try {
    const gameweeks = await getGroupedGameweeks();
    if (gameweeks.length === 0) {
      return { current: 1, isComplete: false, isLive: false, nextDeadline: null, totalGameweeks: 30 };
    }

    const now = new Date();
    const totalGameweeks = gameweeks.length;

    // Check for live gameweek
    const liveGW = gameweeks.find(gw => gw.hasLive);
    if (liveGW) {
      return {
        current: liveGW.gameweek,
        isComplete: false,
        isLive: true,
        nextDeadline: null, // Deadline already passed if matches are live
        totalGameweeks,
      };
    }

    // Find the latest finished gameweek and the next upcoming one
    let latestFinished: GroupedGameweek | null = null;
    let nextUpcoming: GroupedGameweek | null = null;

    for (const gw of gameweeks) {
      if (gw.allFinished) {
        latestFinished = gw;
      } else if (!nextUpcoming && gw.firstKickoff.getTime() > now.getTime()) {
        nextUpcoming = gw;
        break;
      }
    }

    // If we have a finished GW but the next hasn't started, we're in the transition
    // The "current" gameweek for display/scoring is the next upcoming one
    if (nextUpcoming) {
      const deadline = new Date(nextUpcoming.firstKickoff.getTime() - DEADLINE_BUFFER_MS);
      return {
        current: nextUpcoming.gameweek,
        isComplete: false,
        isLive: false,
        nextDeadline: deadline,
        totalGameweeks,
      };
    }

    // If no upcoming gameweek, we might be mid-gameweek or season is over
    // Find the GW where some matches are done but not all
    const partialGW = gameweeks.find(gw => !gw.allFinished && !gw.hasLive && gw.firstKickoff.getTime() <= now.getTime());
    if (partialGW) {
      return {
        current: partialGW.gameweek,
        isComplete: false,
        isLive: false,
        nextDeadline: null,
        totalGameweeks,
      };
    }

    // Season over — return last gameweek
    if (latestFinished) {
      return {
        current: latestFinished.gameweek,
        isComplete: true,
        isLive: false,
        nextDeadline: null,
        totalGameweeks,
      };
    }

    // Before season — return GW1
    return {
      current: 1,
      isComplete: false,
      isLive: false,
      nextDeadline: gameweeks[0] ? new Date(gameweeks[0].firstKickoff.getTime() - DEADLINE_BUFFER_MS) : null,
      totalGameweeks,
    };
  } catch (error) {
    console.error('[GameweekManager] Failed to determine current gameweek:', error);
    return { current: 1, isComplete: false, isLive: false, nextDeadline: null, totalGameweeks: 30 };
  }
}

// ──────────────────────────────────────────────
// Transfer Deadline Enforcement
// ──────────────────────────────────────────────

/**
 * Get the transfer deadline for a specific gameweek.
 * Deadline = 90 minutes before the first kickoff of the gameweek.
 */
export async function getTransferDeadline(gameweek: number): Promise<Date | null> {
  try {
    const gameweeks = await getGroupedGameweeks();
    const gw = gameweeks.find(g => g.gameweek === gameweek);
    if (!gw) return null;

    return new Date(gw.firstKickoff.getTime() - DEADLINE_BUFFER_MS);
  } catch (error) {
    console.error(`[GameweekManager] Failed to get deadline for GW${gameweek}:`, error);
    return null;
  }
}

/**
 * Check if the transfer window is currently open.
 * Returns the deadline info and whether transfers are allowed.
 */
export async function isTransferWindowOpen(): Promise<{
  isOpen: boolean;
  deadline: Date | null;
  gameweek: number;
  message: string;
}> {
  try {
    const gwInfo = await getCurrentGameweek();
    const deadline = await getTransferDeadline(gwInfo.current);
    const now = new Date();

    if (!deadline) {
      return {
        isOpen: true,
        deadline: null,
        gameweek: gwInfo.current,
        message: 'Transfer window is open.',
      };
    }

    if (gwInfo.isLive) {
      // Find next gameweek deadline
      const nextGWDeadline = await getTransferDeadline(gwInfo.current + 1);
      return {
        isOpen: false,
        deadline: nextGWDeadline,
        gameweek: gwInfo.current,
        message: `Gameweek ${gwInfo.current} is live. Transfers are locked until after the gameweek ends.`,
      };
    }

    if (now.getTime() > deadline.getTime()) {
      return {
        isOpen: false,
        deadline,
        gameweek: gwInfo.current,
        message: `Transfer deadline for Gameweek ${gwInfo.current} has passed. Deadline was ${formatDeadline(deadline)}.`,
      };
    }

    return {
      isOpen: true,
      deadline,
      gameweek: gwInfo.current,
      message: `Transfer deadline: ${formatDeadline(deadline)}`,
    };
  } catch (error) {
    console.error('[GameweekManager] Failed to check transfer window:', error);
    // Fail-closed: default to closed when we can't determine deadline
    console.warn('Transfer window check failed, defaulting to CLOSED');
    return {
      isOpen: false,
      deadline: null,
      gameweek: 0,
      message: 'Transfer window status unavailable. Please try again later.',
    };
  }
}

/**
 * Format deadline date for user display.
 */
function formatDeadline(date: Date): string {
  return date.toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

// ──────────────────────────────────────────────
// Gameweek Advance Logic
// ──────────────────────────────────────────────

/**
 * MAIN FUNCTION: Advance the gameweek after all matches are complete.
 * 
 * This should be called after confirming a gameweek is finished.
 * It triggers scoring, resets transfers, clears chips, and handles Free Hit revert.
 * 
 * Steps:
 *   1. Run the scoring engine for the completed gameweek
 *   2. Update current_gameweek for all fantasy teams
 *   3. Reset/rollover free transfers
 *   4. Clear active_chip for all teams
 *   5. Handle Free Hit revert (restore pre-FH squad)
 * 
 * @param completedGameweek - The gameweek that just finished
 */
export async function advanceGameweek(completedGameweek: number): Promise<{
  success: boolean;
  message: string;
  scoringResult?: any;
}> {
  try {
    console.log(`[GameweekManager] Advancing from GW${completedGameweek} to GW${completedGameweek + 1}`);

    // Step 1: Run the scoring engine
    const scoringResult = await processGameweek(completedGameweek);
    console.log(`[GameweekManager] Scoring complete: ${scoringResult.teamsScored} teams scored`);

    // Step 2: Handle Free Hit reverts BEFORE advancing
    // Free Hit: team reverts to their pre-FH squad after the gameweek
    await handleFreeHitReverts(completedGameweek);

    // Step 3: Update current_gameweek and reset transfers for ALL teams
    const { data: allTeams, error: fetchError } = await supabase
      .from('fantasy_teams')
      .select('id, user_id, free_transfers, active_chip')
      .eq('season_id', SEASON_ID);

    if (fetchError || !allTeams) {
      throw new Error(`Failed to fetch teams for GW advance: ${fetchError?.message}`);
    }

    for (const team of allTeams) {
      // Free transfer logic:
      //   - If user didn't use their free transfer last GW, they bank it (max 2)
      //   - Otherwise, reset to 1
      //   - After a Wildcard or Free Hit, reset to 1
      const wasChipActive = team.active_chip === 'wildcard' || team.active_chip === 'free_hit';
      const currentFreeTransfers = team.free_transfers ?? 1;

      let newFreeTransfers: number;
      if (wasChipActive) {
        newFreeTransfers = 1; // Reset after chip usage
      } else {
        // Check if they used any transfers this GW
        const { count } = await supabase
          .from('fantasy_transfers')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', team.user_id)
          .eq('gameweek', completedGameweek)
          .eq('season_id', SEASON_ID);

        const transfersMade = count ?? 0;

        if (transfersMade === 0) {
          // Didn't use their FT — bank it (max 2)
          newFreeTransfers = Math.min(currentFreeTransfers + 1, 2);
        } else {
          // Used transfers — reset to 1
          newFreeTransfers = 1;
        }
      }

      // Update the team
      const { error: updateError } = await supabase
        .from('fantasy_teams')
        .update({
          current_gameweek: completedGameweek + 1,
          free_transfers: newFreeTransfers,
          active_chip: null, // Clear any active chip
          updated_at: new Date().toISOString(),
        })
        .eq('id', team.id);

      if (updateError) {
        console.error(`[GameweekManager] Failed to advance team ${team.id}:`, updateError.message);
      }
    }

    console.log(`[GameweekManager] Advanced ${allTeams.length} teams to GW${completedGameweek + 1}`);

    return {
      success: true,
      message: `Gameweek ${completedGameweek} processed. ${allTeams.length} teams advanced to GW${completedGameweek + 1}.`,
      scoringResult,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[GameweekManager] Advance failed:', errorMessage);
    return {
      success: false,
      message: `Failed to advance gameweek: ${errorMessage}`,
    };
  }
}

/**
 * Handle Free Hit revert.
 * 
 * When a user activates Free Hit, they get unlimited free transfers for one GW.
 * After the GW, their squad reverts to what it was BEFORE the Free Hit.
 * 
 * We detect this by:
 *   1. Finding teams with active_chip = 'free_hit'
 *   2. Looking at the previous GW's history to get the pre-FH squad
 *   3. Restoring player_ids, captain_id, vice_captain_id from that history
 */
async function handleFreeHitReverts(completedGameweek: number): Promise<void> {
  try {
    // Find all teams that had Free Hit active this gameweek
    const { data: fhTeams, error } = await supabase
      .from('fantasy_teams')
      .select('id, user_id')
      .eq('active_chip', 'free_hit')
      .eq('season_id', SEASON_ID);

    if (error || !fhTeams || fhTeams.length === 0) return;

    console.log(`[GameweekManager] Reverting ${fhTeams.length} Free Hit teams`);

    for (const team of fhTeams) {
      // Get the pre-Free Hit squad from the PREVIOUS gameweek's history
      const previousGW = completedGameweek - 1;
      const { data: history } = await supabase
        .from('fantasy_gameweek_history')
        .select('player_ids, captain_id')
        .eq('user_id', team.user_id)
        .eq('gameweek', previousGW)
        .eq('season_id', SEASON_ID)
        .single();

      if (history && history.player_ids) {
        // Restore the pre-FH squad
        const { error: revertError } = await supabase
          .from('fantasy_teams')
          .update({
            player_ids: history.player_ids,
            captain_id: history.captain_id,
          })
          .eq('id', team.id);

        if (revertError) {
          console.error(`[GameweekManager] Free Hit revert failed for team ${team.id}:`, revertError.message);
        } else {
          console.log(`[GameweekManager] Reverted Free Hit squad for team ${team.id}`);
        }
      } else {
        console.warn(`[GameweekManager] No previous GW history found for FH revert (team ${team.id})`);
      }
    }
  } catch (error) {
    console.error('[GameweekManager] Free Hit revert error:', error);
  }
}

// ──────────────────────────────────────────────
// Auto-check (for polling or CRON trigger)
// ──────────────────────────────────────────────

/**
 * Check if the current gameweek needs processing and auto-advance if ready.
 * This is the function to call from a CRON job or polling mechanism.
 * 
 * Returns a status indicating what action was taken (if any).
 */
export async function checkAndAdvance(): Promise<{
  action: 'none' | 'advanced' | 'error';
  message: string;
}> {
  try {
    const gwInfo = await getCurrentGameweek();

    // Check if the current gameweek is complete
    if (!gwInfo.isComplete && !gwInfo.isLive) {
      // Check if the previous gameweek is finished and needs scoring
      const previousGW = gwInfo.current - 1;
      if (previousGW >= 1) {
        const prevComplete = await isGameweekComplete(previousGW);
        if (prevComplete) {
          // Check if we already scored this GW
          const { count } = await supabase
            .from('fantasy_gameweek_history')
            .select('id', { count: 'exact', head: true })
            .eq('gameweek', previousGW)
            .eq('season_id', SEASON_ID);

          if ((count ?? 0) === 0) {
            // GW is complete but not scored yet — process it
            const result = await advanceGameweek(previousGW);
            return {
              action: result.success ? 'advanced' : 'error',
              message: result.message,
            };
          }
        }
      }
    }

    return {
      action: 'none',
      message: `GW${gwInfo.current}: ${gwInfo.isLive ? 'Live' : gwInfo.isComplete ? 'Complete' : 'Upcoming'}. No action needed.`,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return { action: 'error', message: msg };
  }
}
