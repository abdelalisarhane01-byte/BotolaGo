/**
 * Fantasy Scoring Engine — Client-Side Wrapper
 *
 * Production scoring happens in the Edge Function (process-gameweek).
 * This module provides:
 *   - Type exports for UI components
 *   - DB query wrappers for fetching pre-calculated scores
 *   - isGameweekComplete() for checking fixture status
 *   - processGameweek() that invokes the Edge Function
 */

import { supabase } from './supabase';
import { fetchSeasonFixtures } from './footballService';
import { BOTOLA_SEASON_ID as SEASON_ID } from '@/config/env';

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type ChipType = 'wildcard' | 'free_hit' | 'bench_boost' | 'triple_captain' | 'power_captain';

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
    bonus: number;
    total: number;
  };
  isCaptain: boolean;
  isViceCaptain: boolean;
  multiplier: number;
  finalPoints: number;
}

export interface GameweekResult {
  gameweek: number;
  matchesProcessed: number;
  teamsScored: number;
  topScore: number;
  averageScore: number;
  processedAt: string;
}

// ──────────────────────────────────────────────
// Gameweek Status Check
// ──────────────────────────────────────────────

/**
 * Check if all matches in a gameweek are finished.
 */
export async function isGameweekComplete(gameweek: number): Promise<boolean> {
  try {
    const allFixtures = await fetchSeasonFixtures();
    if (!allFixtures || allFixtures.length === 0) return false;

    const finishedStatuses = ['FT', 'AET', 'FT_PEN', 'FINISHED', 'ended'];

    const gwFixtures = allFixtures.filter((f: any) => {
      const roundNumber = f.round?.data?.name ?? f.round_id ?? f.matchweek ?? f.gameweek;
      const roundNum = typeof roundNumber === 'string'
        ? parseInt(roundNumber.replace(/\D/g, ''), 10)
        : roundNumber;
      return roundNum === gameweek;
    });

    if (gwFixtures.length === 0) return false;

    return gwFixtures.every((f: any) => {
      const status = (f.status ?? f.state ?? '').toUpperCase();
      return finishedStatuses.some(s => status.includes(s));
    });
  } catch {
    return false;
  }
}

// ──────────────────────────────────────────────
// Process Gameweek (invokes Edge Function)
// ──────────────────────────────────────────────

/**
 * Trigger gameweek processing via the Edge Function.
 * The Edge Function handles all scoring, logging, and DB writes.
 */
export async function processGameweek(gameweek?: number): Promise<GameweekResult> {
  const { data, error } = await supabase.functions.invoke('process-gameweek', {
    body: gameweek ? { gameweek } : {},
  });

  if (error) throw new Error(`Edge Function error: ${error.message}`);
  if (!data?.success) throw new Error(data?.error ?? 'Scoring failed');

  return {
    gameweek: data.gameweek,
    matchesProcessed: data.matchesScored ?? 0,
    teamsScored: data.teamsProcessed ?? 0,
    topScore: data.topScore ?? 0,
    averageScore: data.averageScore ?? 0,
    processedAt: data.processedAt ?? new Date().toISOString(),
  };
}

// ──────────────────────────────────────────────
// Player Points Queries (from pre-calculated DB data)
// ──────────────────────────────────────────────

/**
 * Get total fantasy points for a player across the entire season.
 * Queries the player_gameweek_points table.
 */
export async function getPlayerSeasonPoints(playerId: number): Promise<number> {
  const { data, error } = await supabase
    .from('player_gameweek_points')
    .select('total_points')
    .eq('player_id', playerId)
    .eq('season_id', SEASON_ID);

  if (error || !data) return 0;
  return data.reduce((sum, row) => sum + (row.total_points ?? 0), 0);
}

/**
 * Get points breakdown for a player in a specific match.
 * Queries the score_calculation_log table.
 */
export async function calculatePlayerMatchPoints(
  playerId: number,
  matchId: number,
): Promise<PointsBreakdown | null> {
  const { data, error } = await supabase
    .from('score_calculation_log')
    .select('*')
    .eq('player_id', playerId)
    .eq('fixture_id', matchId)
    .eq('season_id', SEASON_ID)
    .single();

  if (error || !data) return null;

  const breakdown = data.points_breakdown as any;
  const rawStats = data.raw_stats as any;

  return {
    playerId: data.player_id,
    matchId,
    position: data.position as Position,
    minutesPlayed: rawStats?.minutesPlayed ?? 0,
    goals: rawStats?.goals ?? 0,
    assists: rawStats?.assists ?? 0,
    cleanSheet: rawStats?.cleanSheet ?? false,
    goalsConceded: rawStats?.goalsConceded ?? 0,
    saves: rawStats?.saves ?? 0,
    penaltiesSaved: rawStats?.penaltiesSaved ?? 0,
    penaltiesMissed: rawStats?.penaltiesMissed ?? 0,
    yellowCards: rawStats?.yellowCards ?? 0,
    redCards: rawStats?.redCards ?? 0,
    ownGoals: rawStats?.ownGoals ?? 0,
    points: {
      appearance: breakdown?.appearance ?? 0,
      goals: breakdown?.goals ?? 0,
      assists: breakdown?.assists ?? 0,
      cleanSheet: breakdown?.cleanSheet ?? 0,
      saves: breakdown?.saves ?? 0,
      penaltySaved: breakdown?.penaltySaved ?? 0,
      penaltyMissed: breakdown?.penaltyMissed ?? 0,
      goalsConceded: breakdown?.goalsConceded ?? 0,
      yellowCard: breakdown?.yellowCard ?? 0,
      redCard: breakdown?.redCard ?? 0,
      ownGoal: breakdown?.ownGoal ?? 0,
      bonus: breakdown?.bonus ?? 0,
      total: data.total_points,
    },
    isCaptain: false,
    isViceCaptain: false,
    multiplier: 1,
    finalPoints: data.total_points,
  };
}
