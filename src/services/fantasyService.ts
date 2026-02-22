/**
 * Fantasy Supabase service — handles all fantasy-related database operations.
 */

import { supabase } from './supabase';
import { BOTOLA_SEASON_ID } from '../config/env';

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
