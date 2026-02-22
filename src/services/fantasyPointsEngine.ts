/**
 * Fantasy Points Engine — calculates fantasy points from real match data.
 *
 * Uses SportMonks API match detail (lineups, events, stats) to determine
 * per-player points based on FPL-style scoring rules.
 */

import { fetchMatchDetail } from './footballService';
import { mapLineupToMatchStats, mapPositionToRating, calculateMatchRating } from './ratingService';
import type { MatchStats } from './ratingService';

// ─── Types ───────────────────────────────────────────────────────────────────

export type FantasyPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface PointsBreakdown {
  minutes: number;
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
  bonus: number;
  total: number;
}

export interface PlayerMatchPoints {
  playerId: number;
  playerName: string;
  matchId: number;
  position: FantasyPosition;
  minutesPlayed: number;
  breakdown: PointsBreakdown;
  total: number;
}

// ─── Position Mapping ────────────────────────────────────────────────────────

function positionFromId(positionId: number): FantasyPosition {
  switch (positionId) {
    case 24:
      return 'GK';
    case 25: case 148: case 154: case 155:
      return 'DEF';
    case 26: case 149: case 150: case 153: case 157: case 158:
      return 'MID';
    case 27: case 151: case 152: case 156: case 163:
      return 'FWD';
    default:
      return 'MID';
  }
}

// ─── Scoring Rules ───────────────────────────────────────────────────────────

function calculateMinutesPoints(minutes: number): number {
  // 1pt per 60 mins played (60+ = 1pt, <60 = 0)
  return minutes >= 60 ? 1 : 0;
}

function calculateGoalPoints(position: FantasyPosition): number {
  switch (position) {
    case 'GK': return 6;
    case 'DEF': return 6;
    case 'MID': return 5;
    case 'FWD': return 4;
  }
}

function calculateCleanSheetPoints(position: FantasyPosition, minutes: number, teamConceded: number): number {
  if (teamConceded > 0 || minutes < 60) return 0;
  switch (position) {
    case 'GK': return 4;
    case 'DEF': return 4;
    case 'MID': return 1;
    case 'FWD': return 0;
  }
}

function calculateGoalsConcededPoints(position: FantasyPosition, minutes: number, teamConceded: number): number {
  if (position !== 'GK' && position !== 'DEF') return 0;
  if (minutes < 1) return 0;
  // -1 for every 2 goals conceded
  return -Math.floor(teamConceded / 2);
}

// ─── Score a Single Player in a Match ────────────────────────────────────────

interface LineupEntry {
  player_id: number;
  player_name: string;
  team_id: number;
  position_id: number;
  type_id: number; // 11=starting, 12=bench
  jersey_number: number;
  stats?: Record<string, unknown>;
  details?: Record<string, unknown>;
}

interface MatchEvent {
  player_id: number;
  related_player_id?: number;
  participant_id: number;
  type_id: number;
  minute: number;
  info?: string;
  addition?: string;
}

interface ScoreEntry {
  description: string;
  score: { participant: string; goals: number };
}

/**
 * Calculate fantasy points for all players in a single match.
 * Returns an array of PlayerMatchPoints for every player who participated.
 */
export async function scoreMatch(matchId: number): Promise<PlayerMatchPoints[]> {
  const match = await fetchMatchDetail(matchId);
  if (!match) throw new Error(`[PointsEngine] Match ${matchId} not found`);

  const participants = (match.participants || []) as Array<{
    id: number;
    meta?: { location?: string };
  }>;
  const homeParticipant = participants.find((p) => p.meta?.location === 'home');
  const awayParticipant = participants.find((p) => p.meta?.location === 'away');
  if (!homeParticipant || !awayParticipant) {
    throw new Error(`[PointsEngine] Match ${matchId}: missing participants`);
  }

  const homeId = homeParticipant.id;
  const awayId = awayParticipant.id;

  // Scores
  const scores = (match.scores || []) as ScoreEntry[];
  const homeGoals = scores.find(
    (s) => s.description === 'CURRENT' && s.score?.participant === 'home'
  )?.score?.goals ?? 0;
  const awayGoals = scores.find(
    (s) => s.description === 'CURRENT' && s.score?.participant === 'away'
  )?.score?.goals ?? 0;

  // Events
  const events = (match.events || []) as MatchEvent[];

  // Lineups (starting + bench who came on)
  const lineups = (match.lineups || []) as LineupEntry[];

  // Build per-player stats using existing ratingService mapper
  const playerResults: PlayerMatchPoints[] = [];
  const playerRatings: Array<{ playerId: number; rating: number }> = [];

  for (const lineup of lineups) {
    if (lineup.type_id !== 11 && lineup.type_id !== 12) continue;

    const teamConceded = lineup.team_id === homeId ? awayGoals : homeGoals;
    const position = positionFromId(lineup.position_id);
    const stats: MatchStats = mapLineupToMatchStats(lineup, teamConceded);

    // Skip bench players who never came on
    if (stats.minutesPlayed === 0 && lineup.type_id === 12) continue;

    // Count events for this player
    const playerGoals = events.filter(
      (e) => e.player_id === lineup.player_id && (e.type_id === 14 || e.type_id === 16)
    ).length;
    const playerAssists = events.filter(
      (e) => e.related_player_id === lineup.player_id && (e.type_id === 14 || e.type_id === 16)
    ).length;
    const playerOwnGoals = events.filter(
      (e) => e.player_id === lineup.player_id && e.type_id === 15
    ).length;
    const playerMissedPens = events.filter(
      (e) => e.player_id === lineup.player_id && e.type_id === 17
    ).length;
    const playerYellowCards = events.filter(
      (e) => e.player_id === lineup.player_id && e.type_id === 19
    ).length;
    const playerRedCards = events.filter(
      (e) => e.player_id === lineup.player_id && (e.type_id === 20 || e.type_id === 21)
    ).length;

    // Use stats from lineup details where available, fall back to event counts
    const goalsScored = stats.goals > 0 ? stats.goals : playerGoals;
    const assists = stats.assists > 0 ? stats.assists : playerAssists;
    const ownGoals = stats.ownGoals > 0 ? stats.ownGoals : playerOwnGoals;
    const penMissed = stats.penMissed > 0 ? stats.penMissed : playerMissedPens;
    const yellowCards = stats.yellowCards > 0 ? stats.yellowCards : playerYellowCards;
    const redCards = (stats.redCards + stats.yellowRedCards) > 0
      ? stats.redCards + stats.yellowRedCards
      : playerRedCards;
    const saves = stats.saves;
    const penSaved = stats.penSaved;

    // Calculate each component
    const minutesPts = calculateMinutesPoints(stats.minutesPlayed);
    const goalsPts = goalsScored * calculateGoalPoints(position);
    const assistsPts = assists * 3;
    const cleanSheetPts = calculateCleanSheetPoints(position, stats.minutesPlayed, teamConceded);
    const savesPts = position === 'GK' ? Math.floor(saves / 3) : 0;
    const penSavedPts = position === 'GK' ? penSaved * 5 : 0;
    const penMissedPts = penMissed * -2;
    const goalsConcededPts = calculateGoalsConcededPoints(position, stats.minutesPlayed, teamConceded);
    const yellowCardPts = yellowCards * -1;
    const redCardPts = redCards * -3;
    const ownGoalPts = ownGoals * -2;

    const total = minutesPts + goalsPts + assistsPts + cleanSheetPts +
      savesPts + penSavedPts + penMissedPts + goalsConcededPts +
      yellowCardPts + redCardPts + ownGoalPts;
    // bonus will be added after we know all player ratings

    const breakdown: PointsBreakdown = {
      minutes: minutesPts,
      goals: goalsPts,
      assists: assistsPts,
      cleanSheet: cleanSheetPts,
      saves: savesPts,
      penaltySaved: penSavedPts,
      penaltyMissed: penMissedPts,
      goalsConceded: goalsConcededPts,
      yellowCard: yellowCardPts,
      redCard: redCardPts,
      ownGoal: ownGoalPts,
      bonus: 0,
      total,
    };

    playerResults.push({
      playerId: lineup.player_id,
      playerName: lineup.player_name || 'Unknown',
      matchId,
      position,
      minutesPlayed: stats.minutesPlayed,
      breakdown,
      total,
    });

    // Calculate rating for bonus points using existing algorithm
    const ratingPos = mapPositionToRating(
      position === 'GK' ? 'Goalkeeper' :
      position === 'DEF' ? 'Defender' :
      position === 'MID' ? 'Midfielder' : 'Forward'
    );
    const ratingBreakdown = calculateMatchRating(stats, ratingPos);
    playerRatings.push({ playerId: lineup.player_id, rating: ratingBreakdown.total });
  }

  // Apply bonus points: 3 to highest rated, 2 to second, 1 to third
  if (playerRatings.length >= 3) {
    const sorted = [...playerRatings].sort((a, b) => b.rating - a.rating);
    const bonusMap = new Map<number, number>();
    bonusMap.set(sorted[0].playerId, 3);
    bonusMap.set(sorted[1].playerId, 2);
    bonusMap.set(sorted[2].playerId, 1);

    for (const result of playerResults) {
      const bonus = bonusMap.get(result.playerId) ?? 0;
      if (bonus > 0) {
        result.breakdown.bonus = bonus;
        result.breakdown.total += bonus;
        result.total += bonus;
      }
    }
  }

  return playerResults;
}

/**
 * Get the points breakdown for a specific player in a specific match.
 */
export async function getPlayerPointsBreakdown(
  playerId: number,
  matchId: number,
): Promise<PointsBreakdown | null> {
  try {
    const matchResults = await scoreMatch(matchId);
    const player = matchResults.find((p) => p.playerId === playerId);
    return player?.breakdown ?? null;
  } catch {
    return null;
  }
}

// ─── Utility: Convert player IDs safely ──────────────────────────────────────

/**
 * Ensure an array of IDs is integer[]. Handles mixed string/number input.
 */
export function ensureIntArray(ids: (string | number)[]): number[] {
  return ids.map((id) => {
    const n = typeof id === 'number' ? id : parseInt(String(id), 10);
    return isNaN(n) ? 0 : n;
  }).filter((n) => n > 0);
}
