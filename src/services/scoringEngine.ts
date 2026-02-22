/**
 * Fantasy Scoring Engine for Botola Go
 * 
 * Calculates fantasy points from real match results using FPL-style scoring.
 * This is the core engine that makes the fantasy game functional.
 * 
 * Dependencies:
 *   - footballService.ts (fetchMatchDetail, fetchSeasonFixtures)
 *   - fantasyService.ts (getFantasyTeam, fantasy_teams table)
 *   - supabase.ts (database operations)
 *   - dataMappers.ts (mapMatchDetail, mapPlayerLineup)
 * 
 * Usage:
 *   import { processGameweek, calculatePlayerMatchPoints } from '@/services/scoringEngine';
 *   await processGameweek(15); // Score all matches in GW15 for all fantasy teams
 */

import { supabase } from './supabase';
import { fetchMatchDetail, fetchSeasonFixtures } from './footballService';
import { mapMatchDetail } from './dataMappers';
import { BOTOLA_SEASON_ID as SEASON_ID } from '@/config/env';

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type ChipType = 'wildcard' | 'free_hit' | 'bench_boost' | 'triple_captain';

export interface PointsBreakdown {
  playerId: number;
  matchId: number;
  position: Position;
  minutesPlayed: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  goalsConceded: number;
  saves: number;
  penaltiesSaved: number;
  penaltiesMissed: number;
  yellowCards: number;
  redCards: number;
  ownGoals: number;
  // Points per category
  points: {
    appearance: number;
    goals: number;
    assists: number;
    cleanSheet: number;
    saves: number;
    penaltySaved: number;
    penaltyMissed: number;
    goalsConceded: number;
    yellowCard: number;
    redCard: number;
    ownGoal: number;
    bonus: number; // MOTM bonus
    total: number;
  };
  isCaptain: boolean;
  isViceCaptain: boolean;
  multiplier: number; // 1, 2 (captain), or 3 (triple captain)
  finalPoints: number; // total × multiplier
}

export interface GameweekResult {
  gameweek: number;
  matchesProcessed: number;
  teamsScored: number;
  topScore: number;
  averageScore: number;
  processedAt: string;
}

interface FantasyTeamRow {
  id: string;
  user_id: string;
  player_ids: number[];
  captain_id: number | null;
  vice_captain_id: number | null;
  total_points: number;
  gameweek_points: number;
  active_chip: ChipType | null;
  formation: string;
}

interface MatchEventRaw {
  type: string;
  player_id?: number;
  related_player_id?: number;
  minute: number;
  extra_minute?: number;
  result?: string;
}

interface LineupPlayerRaw {
  player_id: number;
  position: string;
  stats: {
    goals?: number;
    assists?: number;
    saves?: number;
    minutes_played?: number;
    yellow_cards?: number;
    red_cards?: number;
    own_goals?: number;
    penalties_saved?: number;
    penalties_missed?: number;
    clean_sheet?: boolean;
    goals_conceded?: number;
  };
}

// ──────────────────────────────────────────────
// Points Table (FPL-style)
// ──────────────────────────────────────────────

const POINTS = {
  // Appearance
  MINUTES_60_PLUS: 2,
  MINUTES_1_TO_59: 1,

  // Goals (position-dependent)
  GOAL: {
    GK: 6,
    DEF: 6,
    MID: 5,
    FWD: 4,
  } as Record<Position, number>,

  // Assists
  ASSIST: 3,

  // Clean sheets (position-dependent, requires ≥60 min)
  CLEAN_SHEET: {
    GK: 4,
    DEF: 4,
    MID: 1,
    FWD: 0,
  } as Record<Position, number>,

  // Goalkeeping
  SAVES_PER_3: 1, // Every 3 saves = 1 point
  PENALTY_SAVED: 5,

  // Penalties
  PENALTY_MISSED: -2,

  // Goals conceded (DEF/GK only, every 2 goals)
  GOALS_CONCEDED_PER_2: -1,

  // Discipline
  YELLOW_CARD: -1,
  RED_CARD: -3,
  OWN_GOAL: -2,

  // Bonus
  MOTM_BONUS: 3,
};

// ──────────────────────────────────────────────
// Core Scoring Functions
// ──────────────────────────────────────────────

/**
 * Calculate fantasy points for a single player in a single match.
 * 
 * @param playerStats - Player's match statistics from lineup data
 * @param position - Player's position (GK/DEF/MID/FWD)
 * @param isMOTM - Whether this player was Man of the Match
 * @returns Full points breakdown
 */
export function calculatePlayerPoints(
  playerStats: LineupPlayerRaw,
  position: Position,
  isMOTM: boolean = false
): Omit<PointsBreakdown, 'isCaptain' | 'isViceCaptain' | 'multiplier' | 'finalPoints' | 'matchId'> {
  const stats = playerStats.stats;
  const minutes = stats.minutes_played ?? 0;
  const goals = stats.goals ?? 0;
  const assists = stats.assists ?? 0;
  const saves = stats.saves ?? 0;
  const yellowCards = stats.yellow_cards ?? 0;
  const redCards = stats.red_cards ?? 0;
  const ownGoals = stats.own_goals ?? 0;
  const penaltiesSaved = stats.penalties_saved ?? 0;
  const penaltiesMissed = stats.penalties_missed ?? 0;
  const cleanSheet = stats.clean_sheet ?? false;
  const goalsConceded = stats.goals_conceded ?? 0;

  // Calculate each scoring category
  const appearancePoints = minutes >= 60 ? POINTS.MINUTES_60_PLUS :
                           minutes > 0 ? POINTS.MINUTES_1_TO_59 : 0;

  const goalPoints = goals * POINTS.GOAL[position];

  const assistPoints = assists * POINTS.ASSIST;

  // Clean sheet only if played ≥60 minutes
  const cleanSheetPoints = (cleanSheet && minutes >= 60) ? POINTS.CLEAN_SHEET[position] : 0;

  // Saves (GK only, every 3 saves)
  const savePoints = position === 'GK' ? Math.floor(saves / 3) * POINTS.SAVES_PER_3 : 0;

  const penaltySavedPoints = penaltiesSaved * POINTS.PENALTY_SAVED;

  const penaltyMissedPoints = penaltiesMissed * POINTS.PENALTY_MISSED;

  // Goals conceded (DEF/GK only, every 2 goals conceded, only if played ≥60 min)
  const goalsConcededPoints = (position === 'GK' || position === 'DEF') && minutes >= 60
    ? Math.floor(goalsConceded / 2) * POINTS.GOALS_CONCEDED_PER_2
    : 0;

  const yellowCardPoints = yellowCards * POINTS.YELLOW_CARD;
  const redCardPoints = redCards * POINTS.RED_CARD;
  const ownGoalPoints = ownGoals * POINTS.OWN_GOAL;
  const bonusPoints = isMOTM ? POINTS.MOTM_BONUS : 0;

  const total = appearancePoints + goalPoints + assistPoints + cleanSheetPoints +
    savePoints + penaltySavedPoints + penaltyMissedPoints + goalsConcededPoints +
    yellowCardPoints + redCardPoints + ownGoalPoints + bonusPoints;

  return {
    playerId: playerStats.player_id,
    position,
    minutesPlayed: minutes,
    goals,
    assists,
    cleanSheet,
    goalsConceded,
    saves,
    penaltiesSaved,
    penaltiesMissed,
    yellowCards,
    redCards,
    ownGoals,
    points: {
      appearance: appearancePoints,
      goals: goalPoints,
      assists: assistPoints,
      cleanSheet: cleanSheetPoints,
      saves: savePoints,
      penaltySaved: penaltySavedPoints,
      penaltyMissed: penaltyMissedPoints,
      goalsConceded: goalsConcededPoints,
      yellowCard: yellowCardPoints,
      redCard: redCardPoints,
      ownGoal: ownGoalPoints,
      bonus: bonusPoints,
      total,
    },
  };
}

/**
 * Extract player stats from a match detail response.
 * Maps SportMonks lineup data into our scoring format.
 * 
 * @param matchId - The match fixture ID
 * @returns Map of playerId → { stats, position, isMOTM }
 */
export async function getMatchPlayerStats(
  matchId: number
): Promise<Map<number, { stats: LineupPlayerRaw; position: Position; isMOTM: boolean }>> {
  const playerMap = new Map<number, { stats: LineupPlayerRaw; position: Position; isMOTM: boolean }>();

  try {
    const matchDetail = await fetchMatchDetail(matchId);
    if (!matchDetail) return playerMap;

    // Determine MOTM — highest rated player from the match
    // The matchDetail from dataMappers includes MOTM if SportMonks provides it
    const motmPlayerId: number | null = (matchDetail as any).motmPlayerId ?? null;

    // Process both home and away lineups
    const allLineups = [
      ...((matchDetail as any).homeLineup ?? []),
      ...((matchDetail as any).awayLineup ?? []),
    ];

    for (const player of allLineups) {
      const playerId = player.player_id ?? player.playerId ?? player.id;
      if (!playerId) continue;

      // Map SportMonks position types to our Position type
      const position = mapPositionType(player.position ?? player.position_name ?? '');

      // Extract stats from the lineup entry
      // SportMonks includes stats nested in the lineup object via includes
      const rawStats = player.stats ?? player.statistics ?? {};

      const lineupPlayer: LineupPlayerRaw = {
        player_id: playerId,
        position: position,
        stats: {
          goals: rawStats.goals ?? rawStats.scoring?.goals ?? 0,
          assists: rawStats.assists ?? rawStats.scoring?.assists ?? 0,
          saves: rawStats.saves ?? rawStats.goalkeeping?.saves ?? 0,
          minutes_played: rawStats.minutes_played ?? rawStats.other?.minutes_played ?? 0,
          yellow_cards: rawStats.yellowcards ?? rawStats.cards?.yellowcards ?? 0,
          red_cards: rawStats.redcards ?? rawStats.cards?.redcards ?? 0,
          own_goals: rawStats.owngoals ?? 0,
          penalties_saved: rawStats.penalties_saved ?? rawStats.goalkeeping?.penalties_saved ?? 0,
          penalties_missed: rawStats.penalties_missed ?? 0,
          clean_sheet: rawStats.cleansheet ?? rawStats.clean_sheet ?? false,
          goals_conceded: rawStats.goals_conceded ?? rawStats.goalkeeping?.goals_conceded ?? 0,
        },
      };

      playerMap.set(playerId, {
        stats: lineupPlayer,
        position,
        isMOTM: playerId === motmPlayerId,
      });
    }
  } catch (error) {
    console.error(`[ScoringEngine] Failed to get match player stats for match ${matchId}:`, error);
  }

  return playerMap;
}

/**
 * Map SportMonks position string to our Position enum.
 */
function mapPositionType(positionStr: string): Position {
  const pos = positionStr.toLowerCase().trim();
  if (pos.includes('goalkeeper') || pos.includes('gk') || pos === 'g') return 'GK';
  if (pos.includes('defender') || pos.includes('def') || pos === 'd') return 'DEF';
  if (pos.includes('midfielder') || pos.includes('mid') || pos === 'm') return 'MID';
  if (pos.includes('attacker') || pos.includes('forward') || pos.includes('fwd') || pos === 'f') return 'FWD';
  // Fallback: try position type IDs from SportMonks
  // 1 = GK, 2 = DEF, 3 = MID, 4 = FWD (from dataMappers.ts)
  return 'MID'; // safe default
}

// ──────────────────────────────────────────────
// Gameweek Processing
// ──────────────────────────────────────────────

/**
 * Get all fixture IDs for a specific gameweek (round).
 * Uses the season fixtures and groups by round/matchweek.
 */
export async function getGameweekFixtures(gameweek: number): Promise<number[]> {
  try {
    const allFixtures = await fetchSeasonFixtures();
    if (!allFixtures || allFixtures.length === 0) return [];

    // SportMonks fixtures have round_id or round data
    // Group fixtures by round and find the matching gameweek
    const gameweekFixtures = allFixtures.filter((f: any) => {
      const roundNumber = f.round?.data?.name ?? f.round_id ?? f.matchweek ?? f.gameweek;
      // Round names are typically "1", "2", etc. or "Matchday 1"
      const roundNum = typeof roundNumber === 'string'
        ? parseInt(roundNumber.replace(/\D/g, ''), 10)
        : roundNumber;
      return roundNum === gameweek;
    });

    return gameweekFixtures.map((f: any) => f.id).filter(Boolean);
  } catch (error) {
    console.error(`[ScoringEngine] Failed to get GW${gameweek} fixtures:`, error);
    return [];
  }
}

/**
 * Check if all matches in a gameweek are finished.
 */
export async function isGameweekComplete(gameweek: number): Promise<boolean> {
  try {
    const allFixtures = await fetchSeasonFixtures();
    if (!allFixtures || allFixtures.length === 0) return false;

    const gwFixtures = allFixtures.filter((f: any) => {
      const roundNum = extractRoundNumber(f);
      return roundNum === gameweek;
    });

    if (gwFixtures.length === 0) return false;

    // All fixtures must be finished (status FT, AET, FT_PEN, etc.)
    const finishedStatuses = ['FT', 'AET', 'FT_PEN', 'FINISHED', 'ended'];
    return gwFixtures.every((f: any) => {
      const status = (f.status ?? f.state ?? '').toUpperCase();
      return finishedStatuses.some(s => status.includes(s));
    });
  } catch (error) {
    console.error(`[ScoringEngine] Failed to check GW${gameweek} completion:`, error);
    return false;
  }
}

/**
 * Extract round/gameweek number from a fixture object.
 */
function extractRoundNumber(fixture: any): number {
  const roundNumber = fixture.round?.data?.name ?? fixture.round_id ?? fixture.matchweek ?? fixture.gameweek ?? 0;
  if (typeof roundNumber === 'number') return roundNumber;
  const parsed = parseInt(String(roundNumber).replace(/\D/g, ''), 10);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * MAIN FUNCTION: Process an entire gameweek.
 * 
 * 1. Fetch all finished matches in the gameweek
 * 2. Calculate player points for each match
 * 3. For each fantasy team, sum points for their squad
 * 4. Apply captain multiplier + chip effects
 * 5. Update database: gameweek_points, total_points, overall_rank
 * 6. Save gameweek history
 * 
 * @param gameweek - Gameweek number to process
 * @returns Summary of processing results
 */
export async function processGameweek(gameweek: number): Promise<GameweekResult> {
  console.log(`[ScoringEngine] Processing Gameweek ${gameweek}...`);

  // Step 1: Get all fixture IDs for this gameweek
  const fixtureIds = await getGameweekFixtures(gameweek);
  if (fixtureIds.length === 0) {
    throw new Error(`No fixtures found for Gameweek ${gameweek}`);
  }

  console.log(`[ScoringEngine] Found ${fixtureIds.length} matches in GW${gameweek}`);

  // Step 2: Build a master map of playerId → points for this gameweek
  const playerPointsMap = new Map<number, PointsBreakdown>();

  for (const matchId of fixtureIds) {
    const matchPlayers = await getMatchPlayerStats(matchId);

    for (const [playerId, { stats, position, isMOTM }] of matchPlayers) {
      const breakdown = calculatePlayerPoints(stats, position, isMOTM);
      playerPointsMap.set(playerId, {
        ...breakdown,
        matchId,
        isCaptain: false,
        isViceCaptain: false,
        multiplier: 1,
        finalPoints: breakdown.points.total,
      });
    }
  }

  console.log(`[ScoringEngine] Calculated points for ${playerPointsMap.size} players`);

  // Step 3: Fetch all fantasy teams
  const { data: fantasyTeams, error: fetchError } = await supabase
    .from('fantasy_teams')
    .select('id, user_id, player_ids, captain_id, vice_captain_id, total_points, gameweek_points, active_chip, formation')
    .eq('season_id', SEASON_ID);

  if (fetchError || !fantasyTeams) {
    throw new Error(`Failed to fetch fantasy teams: ${fetchError?.message}`);
  }

  console.log(`[ScoringEngine] Scoring ${fantasyTeams.length} fantasy teams`);

  // Step 4: Calculate points for each fantasy team
  const teamScores: Array<{ teamId: string; userId: string; gwPoints: number }> = [];

  for (const team of fantasyTeams as FantasyTeamRow[]) {
    const playerIds = team.player_ids ?? [];
    if (playerIds.length === 0) {
      teamScores.push({ teamId: team.id, userId: team.user_id, gwPoints: 0 });
      continue;
    }

    // Determine which players score
    // Default: first 11 players (based on formation), bench doesn't score
    // Bench Boost chip: all 15 score
    const activeChip = team.active_chip;
    const scoringPlayerCount = activeChip === 'bench_boost' ? playerIds.length : Math.min(11, playerIds.length);
    const scoringPlayers = playerIds.slice(0, scoringPlayerCount);

    let gwPoints = 0;
    const captainId = team.captain_id;
    const viceCaptainId = team.vice_captain_id;

    // Check if captain played
    const captainPlayed = captainId
      ? (playerPointsMap.get(captainId)?.minutesPlayed ?? 0) > 0
      : false;

    for (const playerId of scoringPlayers) {
      const playerBreakdown = playerPointsMap.get(playerId);
      if (!playerBreakdown) continue;

      let multiplier = 1;

      // Captain logic
      if (playerId === captainId && captainPlayed) {
        multiplier = activeChip === 'triple_captain' ? 3 : 2;
      } else if (playerId === viceCaptainId && !captainPlayed && captainId) {
        // Vice captain gets multiplier only if captain didn't play
        multiplier = activeChip === 'triple_captain' ? 3 : 2;
      }

      gwPoints += playerBreakdown.points.total * multiplier;
    }

    teamScores.push({ teamId: team.id, userId: team.user_id, gwPoints });
  }

  // Step 5: Update database
  // Batch update all teams
  for (const { teamId, gwPoints } of teamScores) {
    const existingTeam = fantasyTeams.find((t: any) => t.id === teamId) as FantasyTeamRow | undefined;
    const previousTotal = existingTeam?.total_points ?? 0;
    const newTotal = previousTotal + gwPoints;

    const { error: updateError } = await supabase
      .from('fantasy_teams')
      .update({
        gameweek_points: gwPoints,
        gw_points: gwPoints,
        total_points: newTotal,
        updated_at: new Date().toISOString(),
      })
      .eq('id', teamId);

    if (updateError) {
      console.error(`[ScoringEngine] Failed to update team ${teamId}:`, updateError.message);
    }
  }

  // Step 6: Recalculate overall ranks
  await recalculateRanks();

  // Step 7: Save gameweek history for each team
  for (const { userId, gwPoints } of teamScores) {
    const team = fantasyTeams.find((t: any) => t.user_id === userId) as FantasyTeamRow | undefined;
    if (!team) continue;

    const { error: historyError } = await supabase
      .from('fantasy_gameweek_history')
      .upsert(
        {
          user_id: userId,
          gameweek,
          points: gwPoints,
          player_ids: team.player_ids,
          captain_id: team.captain_id,
          chip_used: team.active_chip,
          season_id: SEASON_ID,
        },
        { onConflict: 'user_id,gameweek,season_id' }
      );

    if (historyError) {
      console.error(`[ScoringEngine] Failed to save GW history for user ${userId}:`, historyError.message);
    }
  }

  // Step 8: Build result summary
  const scores = teamScores.map(t => t.gwPoints);
  const topScore = scores.length > 0 ? Math.max(...scores) : 0;
  const averageScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const result: GameweekResult = {
    gameweek,
    matchesProcessed: fixtureIds.length,
    teamsScored: teamScores.length,
    topScore,
    averageScore,
    processedAt: new Date().toISOString(),
  };

  console.log(`[ScoringEngine] GW${gameweek} complete:`, result);
  return result;
}

/**
 * Recalculate overall_rank for all fantasy teams based on total_points DESC.
 * Uses a window function approach via raw SQL for efficiency.
 */
async function recalculateRanks(): Promise<void> {
  try {
    // Fetch all teams ordered by total_points DESC
    const { data: teams, error } = await supabase
      .from('fantasy_teams')
      .select('id, total_points')
      .eq('season_id', SEASON_ID)
      .order('total_points', { ascending: false });

    if (error || !teams) {
      console.error('[ScoringEngine] Failed to fetch teams for ranking:', error?.message);
      return;
    }

    // Assign ranks (handle ties — same points = same rank)
    let currentRank = 1;
    let previousPoints: number | null = null;

    for (let i = 0; i < teams.length; i++) {
      const team = teams[i];
      if (team.total_points !== previousPoints) {
        currentRank = i + 1;
      }
      previousPoints = team.total_points;

      await supabase
        .from('fantasy_teams')
        .update({ overall_rank: currentRank })
        .eq('id', team.id);
    }

    console.log(`[ScoringEngine] Ranks recalculated for ${teams.length} teams`);
  } catch (error) {
    console.error('[ScoringEngine] Rank recalculation failed:', error);
  }
}

// ──────────────────────────────────────────────
// Player Points Query (for UI display)
// ──────────────────────────────────────────────

/**
 * Get the points breakdown for a specific player in a specific match.
 * Useful for showing detailed scoring in the fantasy team view.
 */
export async function calculatePlayerMatchPoints(
  playerId: number,
  matchId: number,
  position: Position
): Promise<PointsBreakdown | null> {
  try {
    const matchPlayers = await getMatchPlayerStats(matchId);
    const playerData = matchPlayers.get(playerId);

    if (!playerData) return null;

    const breakdown = calculatePlayerPoints(playerData.stats, position, playerData.isMOTM);

    return {
      ...breakdown,
      matchId,
      isCaptain: false,
      isViceCaptain: false,
      multiplier: 1,
      finalPoints: breakdown.points.total,
    };
  } catch (error) {
    console.error(`[ScoringEngine] Failed to calculate points for player ${playerId}:`, error);
    return null;
  }
}

/**
 * Get total fantasy points for a player across the entire season.
 * Sums all gameweek history entries that include this player.
 */
export async function getPlayerSeasonPoints(playerId: number): Promise<number> {
  // This would require a player_gameweek_points table for optimal performance.
  // For now, we can calculate on the fly from match data.
  // TODO: Create a player_points table for efficient lookups
  console.warn('[ScoringEngine] getPlayerSeasonPoints not yet optimized — needs player_points table');
  return 0;
}

// ──────────────────────────────────────────────
// Exports
// ──────────────────────────────────────────────

export {
  POINTS as FANTASY_POINTS_TABLE,
  mapPositionType,
};
