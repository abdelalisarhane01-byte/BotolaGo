/**
 * Fantasy Supabase service — handles all fantasy-related database operations.
 */

import { supabase } from './supabase';
import { BOTOLA_SEASON_ID } from '../config/env';
import { isTransferWindowOpen } from './gameweekManager';

// ─── Fantasy Team ──────────────────────────────────────────────────────────

export interface FantasyTeamRow {
  id: string;
  user_id: string;
  team_name: string;
  player_ids: number[];
  formation: string;
  captain_id: number | null;
  vice_captain_id: number | null;
  total_points: number;
  gameweek_points: number;
  overall_rank: number | null;
  season_id: number;
  bank: number;
  free_transfers: number;
  // Migration columns (fantasy_migration.sql)
  manager_name: string | null;
  gw_points: number;
  current_gameweek: number;
  wildcard_used: number;
  free_hit_used: number;
  bench_boost_used: number;
  triple_captain_used: number;
  active_chip: ChipType | null;
  created_at: string;
  updated_at: string;
}

export async function getFantasyTeam(userId: string): Promise<FantasyTeamRow | null> {
  const { data, error } = await supabase
    .from('fantasy_teams')
    .select('*')
    .eq('user_id', userId)
    .eq('season_id', BOTOLA_SEASON_ID)
    .single();
  if (error) return null;
  return data;
}

export async function createFantasyTeam(userId: string, teamName: string): Promise<FantasyTeamRow | null> {
  const { data, error } = await supabase
    .from('fantasy_teams')
    .insert({
      user_id: userId,
      team_name: teamName,
      season_id: BOTOLA_SEASON_ID,
      player_ids: [],
      bank: 100.0,
      free_transfers: 1,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateFantasyTeam(
  userId: string,
  updates: Partial<Pick<FantasyTeamRow, 'team_name' | 'player_ids' | 'formation' | 'captain_id' | 'vice_captain_id' | 'bank' | 'free_transfers'>>
): Promise<void> {
  const { error } = await supabase
    .from('fantasy_teams')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('season_id', BOTOLA_SEASON_ID);
  if (error) throw error;
}

// ─── Fantasy Chips ─────────────────────────────────────────────────────────

export type ChipType = 'wildcard' | 'free_hit' | 'bench_boost' | 'triple_captain' | 'power_captain';

export interface ChipUsage {
  id: string;
  chip_type: ChipType;
  gameweek: number;
  activated_at: string;
}

export async function getChipUsages(userId: string): Promise<ChipUsage[]> {
  const { data, error } = await supabase
    .from('fantasy_chips')
    .select('*')
    .eq('user_id', userId)
    .eq('season_id', BOTOLA_SEASON_ID)
    .order('activated_at', { ascending: true });
  if (error) return [];
  return data || [];
}

/** Count chip usages from fantasy_chips (source of truth). */
export async function getChipCounts(userId: string): Promise<Record<string, number>> {
  const usages = await getChipUsages(userId);
  const counts: Record<string, number> = {};
  for (const row of usages) {
    counts[row.chip_type] = (counts[row.chip_type] || 0) + 1;
  }
  return counts;
}

/** Sync chip counts back to fantasy_teams columns for quick reads. */
async function syncChipCountsToTeam(userId: string): Promise<void> {
  const counts = await getChipCounts(userId);
  await supabase
    .from('fantasy_teams')
    .update({
      wildcard_used: counts['wildcard'] || 0,
      free_hit_used: counts['free_hit'] || 0,
      bench_boost_used: counts['bench_boost'] || 0,
      triple_captain_used: counts['triple_captain'] || 0,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('season_id', BOTOLA_SEASON_ID);
}

export async function activateChip(userId: string, chipType: ChipType, gameweek: number): Promise<void> {
  // Check usage count
  const existing = await getChipUsages(userId);
  const used = existing.filter((c) => c.chip_type === chipType).length;
  if (used >= 2) throw new Error(`${chipType} has already been used twice this season`);

  const { error } = await supabase
    .from('fantasy_chips')
    .insert({
      user_id: userId,
      chip_type: chipType,
      gameweek,
      season_id: BOTOLA_SEASON_ID,
    });
  if (error) throw error;

  // Sync counts back to fantasy_teams for quick reads
  await syncChipCountsToTeam(userId);
}

// ─── Fantasy Transfers ─────────────────────────────────────────────────────

export interface FantasyTransferRow {
  id: string;
  player_in_id: number;
  player_out_id: number;
  gameweek: number;
  is_free: boolean;
  transferred_at: string;
  // Migration columns (fantasy_migration.sql)
  player_out_name: string | null;
  player_in_name: string | null;
  cost: number;
}

export async function getTransferHistory(userId: string): Promise<FantasyTransferRow[]> {
  const { data, error } = await supabase
    .from('fantasy_transfers')
    .select('*')
    .eq('user_id', userId)
    .eq('season_id', BOTOLA_SEASON_ID)
    .order('transferred_at', { ascending: false });
  if (error) return [];
  return data || [];
}

export async function makeTransfer(
  userId: string,
  playerInId: number,
  playerOutId: number,
  gameweek: number,
  isFree: boolean,
): Promise<void> {
  // Transfer deadline enforcement
  const windowStatus = await isTransferWindowOpen();
  if (!windowStatus.isOpen) {
    throw new Error(windowStatus.message);
  }

  const { error } = await supabase
    .from('fantasy_transfers')
    .insert({
      user_id: userId,
      player_in_id: playerInId,
      player_out_id: playerOutId,
      gameweek,
      is_free: isFree,
      season_id: BOTOLA_SEASON_ID,
    });
  if (error) throw error;
}

// ─── Leaderboard ───────────────────────────────────────────────────────────

export interface LeaderboardEntry {
  user_id: string;
  team_name: string;
  manager_name: string | null;
  total_points: number;
  gameweek_points: number;
  overall_rank: number | null;
}

export async function getLeaderboard(limit: number = 50): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from('fantasy_teams')
    .select('user_id, team_name, manager_name, total_points, gameweek_points, overall_rank')
    .eq('season_id', BOTOLA_SEASON_ID)
    .order('total_points', { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data || []).map((row, i) => ({ ...row, overall_rank: row.overall_rank ?? i + 1 }));
}

// ─── Utilities ────────────────────────────────────────────────────────────

/** Ensure player_ids are consistently number[] at the DB boundary. */
export function ensureNumberIds(ids: (string | number)[]): number[] {
  return ids.map((id) => (typeof id === 'string' ? parseInt(id, 10) : id)).filter((id) => !isNaN(id));
}
