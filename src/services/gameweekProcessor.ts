/**
 * Gameweek Processor — manages gameweek lifecycle and scoring.
 *
 * Handles: gameweek detection, transfer deadlines, scoring all fantasy teams,
 * rank recalculation, history snapshots, and gameweek advancement.
 */

import { fetchSeasonFixtures, fetchFixturesBetween } from './footballService';
import { scoreMatch } from './fantasyPointsEngine';
import type { PlayerMatchPoints } from './fantasyPointsEngine';
import { supabase } from './supabase';
import { BOTOLA_SEASON_ID } from '../config/env';
import type { ChipType } from './fantasyService';

// ─── Types ───────────────────────────────────────────────────────────────────

interface FixtureRound {
  id: number;
  round_id: number;
  starting_at: string;
  state?: { developer_name?: string; state?: string };
}

interface GameweekInfo {
  gameweek: number;
  roundId: number;
  fixtures: FixtureRound[];
  firstKickoff: Date;
  lastKickoff: Date;
  allFinished: boolean;
  hasLive: boolean;
}

interface ProcessResult {
  gameweek: number;
  matchesScored: number;
  teamsProcessed: number;
  topScorer: { teamName: string; points: number } | null;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const MAX_FREE_TRANSFERS = 5;
const DEADLINE_MINUTES_BEFORE_KICKOFF = 90;

// ─── Gameweek Detection ──────────────────────────────────────────────────────

/**
 * Group season fixtures by round_id, sorted chronologically.
 * Each group = one gameweek.
 */
async function getGameweekMap(): Promise<GameweekInfo[]> {
  const fixtures = await fetchSeasonFixtures();
  if (!fixtures || fixtures.length === 0) return [];

  // Group by round_id
  const roundMap = new Map<number, FixtureRound[]>();
  for (const f of fixtures) {
    const roundId = f.round_id || f.round?.id;
    if (!roundId) continue;
    const existing = roundMap.get(roundId) || [];
    existing.push({
      id: f.id,
      round_id: roundId,
      starting_at: f.starting_at || f.starting_at_timestamp,
      state: f.state,
    });
    roundMap.set(roundId, existing);
  }

  // Sort rounds by earliest fixture date
  const rounds = Array.from(roundMap.entries())
    .map(([roundId, roundFixtures]) => {
      const sorted = roundFixtures.sort(
        (a, b) => new Date(a.starting_at).getTime() - new Date(b.starting_at).getTime()
      );
      const allFinished = sorted.every(
        (f) => f.state?.developer_name === 'FT' || f.state?.state === 'FT'
      );
      const hasLive = sorted.some((f) => {
        const s = f.state?.developer_name || f.state?.state || '';
        return ['LIVE', '1H', '2H', 'HT', 'ET', 'PEN'].includes(s);
      });
      return {
        roundId,
        fixtures: sorted,
        firstKickoff: new Date(sorted[0].starting_at),
        lastKickoff: new Date(sorted[sorted.length - 1].starting_at),
        allFinished,
        hasLive,
      };
    })
    .sort((a, b) => a.firstKickoff.getTime() - b.firstKickoff.getTime());

  // Assign sequential gameweek numbers
  return rounds.map((r, i) => ({ ...r, gameweek: i + 1 }));
}

/**
 * Determine the current gameweek number from fixture data.
 * - If live matches exist → that gameweek
 * - If a GW just finished and next hasn't started → the finished GW
 * - Otherwise → the next upcoming GW
 */
export async function getCurrentGameweek(): Promise<number> {
  const gameweeks = await getGameweekMap();
  if (gameweeks.length === 0) return 1;

  const now = new Date();

  // Check for live matches
  const liveGW = gameweeks.find((gw) => gw.hasLive);
  if (liveGW) return liveGW.gameweek;

  // Find latest finished GW where next GW hasn't started
  for (let i = gameweeks.length - 1; i >= 0; i--) {
    if (gameweeks[i].allFinished) {
      const nextGW = gameweeks[i + 1];
      if (!nextGW || nextGW.firstKickoff > now) {
        return gameweeks[i].gameweek;
      }
    }
  }

  // Find next upcoming GW
  const upcomingGW = gameweeks.find((gw) => gw.firstKickoff > now);
  if (upcomingGW) return upcomingGW.gameweek;

  // Fallback: last gameweek
  return gameweeks[gameweeks.length - 1].gameweek;
}

/**
 * Check if all matches in a gameweek are finished.
 */
export async function isGameweekComplete(gameweekNumber: number): Promise<boolean> {
  const gameweeks = await getGameweekMap();
  const gw = gameweeks.find((g) => g.gameweek === gameweekNumber);
  if (!gw) return false;
  return gw.allFinished;
}

// ─── Transfer Deadline ───────────────────────────────────────────────────────

/**
 * Get the transfer deadline for a gameweek.
 * Deadline = 90 minutes before first kickoff of the gameweek.
 */
export async function getTransferDeadline(gameweekNumber: number): Promise<Date | null> {
  const gameweeks = await getGameweekMap();
  const gw = gameweeks.find((g) => g.gameweek === gameweekNumber);
  if (!gw) return null;

  const deadline = new Date(gw.firstKickoff.getTime() - DEADLINE_MINUTES_BEFORE_KICKOFF * 60 * 1000);
  return deadline;
}

/**
 * Check if the transfer window is currently open for the next gameweek.
 */
export async function isTransferWindowOpen(): Promise<{
  open: boolean;
  deadline: Date | null;
  gameweek: number;
}> {
  const currentGW = await getCurrentGameweek();
  const gameweeks = await getGameweekMap();

  // Find the next GW that hasn't finished yet
  const targetGW = gameweeks.find((g) => g.gameweek >= currentGW && !g.allFinished)
    || gameweeks.find((g) => g.gameweek > currentGW);

  if (!targetGW) {
    return { open: false, deadline: null, gameweek: currentGW };
  }

  const deadline = new Date(
    targetGW.firstKickoff.getTime() - DEADLINE_MINUTES_BEFORE_KICKOFF * 60 * 1000
  );
  const now = new Date();

  return {
    open: now < deadline,
    deadline,
    gameweek: targetGW.gameweek,
  };
}

// ─── Score a Gameweek ────────────────────────────────────────────────────────

/**
 * Process an entire gameweek: score all matches, update all fantasy teams,
 * recalculate ranks, save history, advance gameweek.
 */
export async function processGameweek(gameweekNumber: number): Promise<ProcessResult> {
  const gameweeks = await getGameweekMap();
  const gw = gameweeks.find((g) => g.gameweek === gameweekNumber);
  if (!gw) throw new Error(`[GameweekProcessor] Gameweek ${gameweekNumber} not found`);
  if (!gw.allFinished) throw new Error(`[GameweekProcessor] Gameweek ${gameweekNumber} is not complete`);

  // Step 1: Score all matches in this gameweek
  const allPlayerPoints = new Map<number, PlayerMatchPoints>();
  let matchesScored = 0;

  for (const fixture of gw.fixtures) {
    try {
      const matchPoints = await scoreMatch(fixture.id);
      for (const pp of matchPoints) {
        // If a player has points from multiple matches (shouldn't happen in one GW normally),
        // keep the one with higher total
        const existing = allPlayerPoints.get(pp.playerId);
        if (!existing || pp.total > existing.total) {
          allPlayerPoints.set(pp.playerId, pp);
        }
      }
      matchesScored++;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[GameweekProcessor] Failed to score fixture ${fixture.id}:`, msg);
    }
  }

  // Step 2: Fetch all fantasy teams
  const { data: teams, error: teamsError } = await supabase
    .from('fantasy_teams')
    .select('*')
    .eq('season_id', BOTOLA_SEASON_ID);

  if (teamsError || !teams) {
    throw new Error(`[GameweekProcessor] Failed to fetch teams: ${teamsError?.message}`);
  }

  // Step 3: For each team, calculate gameweek points
  let topScorer: { teamName: string; points: number } | null = null;

  for (const team of teams) {
    const playerIds: number[] = team.player_ids || [];
    const captainId: number | null = team.captain_id;
    const viceCaptainId: number | null = team.vice_captain_id;
    const activeChip: ChipType | null = team.active_chip;

    // Determine which players score
    // Default: first 11 players score (bench = last 4)
    // Bench Boost: all 15 score
    const scoringPlayerIds = activeChip === 'bench_boost'
      ? playerIds
      : playerIds.slice(0, 11);

    let gwPoints = 0;

    // Calculate points for each scoring player
    for (const playerId of scoringPlayerIds) {
      const pp = allPlayerPoints.get(playerId);
      if (!pp) continue;

      let playerPoints = pp.total;

      // Apply captain multiplier
      if (playerId === captainId) {
        if (pp.minutesPlayed > 0) {
          const multiplier = getCaptainMultiplier(activeChip);
          playerPoints = pp.total * multiplier;
        } else if (viceCaptainId) {
          // Captain didn't play — vice captain gets the multiplier instead
          // (handled below in vice captain check)
        }
      }

      // Vice captain gets multiplier if captain didn't play
      if (playerId === viceCaptainId && captainId) {
        const captainPP = allPlayerPoints.get(captainId);
        if (!captainPP || captainPP.minutesPlayed === 0) {
          const multiplier = getCaptainMultiplier(activeChip);
          playerPoints = pp.total * multiplier;
        }
      }

      gwPoints += playerPoints;
    }

    // Step 4: Update fantasy_teams
    const newTotalPoints = (team.total_points || 0) + gwPoints;

    const { error: updateError } = await supabase
      .from('fantasy_teams')
      .update({
        gameweek_points: gwPoints,
        gw_points: gwPoints,
        total_points: newTotalPoints,
        updated_at: new Date().toISOString(),
      })
      .eq('id', team.id);

    if (updateError) {
      console.warn(`[GameweekProcessor] Failed to update team ${team.id}:`, updateError.message);
    }

    // Step 5: Save gameweek history snapshot
    const { error: historyError } = await supabase
      .from('fantasy_gameweek_history')
      .upsert({
        user_id: team.user_id,
        gameweek: gameweekNumber,
        points: gwPoints,
        player_ids: playerIds,
        captain_id: captainId,
        chip_used: activeChip,
        season_id: BOTOLA_SEASON_ID,
      }, { onConflict: 'user_id,gameweek,season_id' });

    if (historyError) {
      console.warn(`[GameweekProcessor] Failed to save history for ${team.user_id}:`, historyError.message);
    }

    // Track top scorer
    if (!topScorer || gwPoints > topScorer.points) {
      topScorer = { teamName: team.team_name, points: gwPoints };
    }
  }

  // Step 6: Recalculate overall_rank for all teams
  await recalculateRanks();

  // Step 7: Advance gameweek, reset transfers, clear chips
  await advanceGameweek(gameweekNumber, teams);

  return {
    gameweek: gameweekNumber,
    matchesScored,
    teamsProcessed: teams.length,
    topScorer,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getCaptainMultiplier(activeChip: ChipType | null): number {
  switch (activeChip) {
    case 'triple_captain': return 3;
    case 'power_captain': return 4;
    default: return 2;
  }
}

async function recalculateRanks(): Promise<void> {
  // Fetch all teams ordered by total_points descending
  const { data: teams, error } = await supabase
    .from('fantasy_teams')
    .select('id, total_points')
    .eq('season_id', BOTOLA_SEASON_ID)
    .order('total_points', { ascending: false });

  if (error || !teams) return;

  // Assign ranks (handle ties by giving same rank)
  let currentRank = 1;
  for (let i = 0; i < teams.length; i++) {
    if (i > 0 && teams[i].total_points < teams[i - 1].total_points) {
      currentRank = i + 1;
    }
    await supabase
      .from('fantasy_teams')
      .update({ overall_rank: currentRank })
      .eq('id', teams[i].id);
  }
}

async function advanceGameweek(
  completedGW: number,
  teams: Array<{ id: string; user_id: string; free_transfers: number; active_chip: string | null }>
): Promise<void> {
  const nextGW = completedGW + 1;

  for (const team of teams) {
    // Reset free transfers: +1 if unused, max 5
    // If they used transfers this GW, reset to 1
    // If they didn't, bank +1 (max 5)
    const { data: gwTransfers } = await supabase
      .from('fantasy_transfers')
      .select('id')
      .eq('user_id', team.user_id)
      .eq('gameweek', completedGW)
      .eq('season_id', BOTOLA_SEASON_ID);

    const transfersMade = gwTransfers?.length || 0;
    const newFreeTransfers = transfersMade === 0
      ? Math.min(team.free_transfers + 1, MAX_FREE_TRANSFERS)
      : 1;

    await supabase
      .from('fantasy_teams')
      .update({
        current_gameweek: nextGW,
        free_transfers: newFreeTransfers,
        active_chip: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', team.id);
  }
}
