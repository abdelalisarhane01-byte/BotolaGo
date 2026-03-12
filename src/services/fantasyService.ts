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

// ─── Player Detail ────────────────────────────────────────────────────────

export interface PlayerDetailRow {
  id: number;
  name: string;
  common_name: string | null;
  position: string;
  nationality: string | null;
  date_of_birth: string | null;
  height: number | null;
  weight: number | null;
  photo_url: string | null;
  fantasy_price: number | null;
  total_points: number;
  team_id: number;
  teams: { id: number; name: string; short_name: string | null; logo_url: string | null } | null;
}

export async function getPlayerDetail(playerId: number): Promise<PlayerDetailRow | null> {
  const { data, error } = await supabase
    .from('players')
    .select('*, teams(id, name, short_name, logo_url)')
    .eq('id', playerId)
    .single();
  if (error) return null;
  return data;
}

export interface PlayerGwPoints {
  gameweek: number;
  total_points: number;
  minutes_played: number;
  goals_scored: number;
  assists: number;
  clean_sheets: number;
  goals_conceded: number;
  yellow_cards: number;
  red_cards: number;
  saves: number;
  bonus: number;
  points_breakdown: Record<string, number> | null;
}

export async function getPlayerGameweekPoints(
  playerId: number,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<PlayerGwPoints[]> {
  const { data, error } = await supabase
    .from('player_gameweek_points')
    .select('gameweek, total_points, minutes_played, goals_scored, assists, clean_sheets, goals_conceded, yellow_cards, red_cards, saves, bonus, points_breakdown')
    .eq('player_id', playerId)
    .eq('season_id', seasonId)
    .order('gameweek', { ascending: true });
  if (error) return [];
  return data || [];
}

export interface PlayerPriceEntry {
  gameweek: number;
  price: number;
}

export async function getPlayerPriceHistory(
  playerId: number,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<PlayerPriceEntry[]> {
  const { data, error } = await supabase
    .from('player_price_history')
    .select('gameweek, price')
    .eq('player_id', playerId)
    .eq('season_id', seasonId)
    .order('gameweek', { ascending: true });
  if (error) return [];
  return data || [];
}

export async function getPlayerOwnership(
  playerId: number,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<{ ownershipCount: number; totalTeams: number }> {
  const { count: totalTeams } = await supabase
    .from('fantasy_teams')
    .select('id', { count: 'exact', head: true })
    .eq('season_id', seasonId);

  const { count: ownershipCount } = await supabase
    .from('fantasy_teams')
    .select('id', { count: 'exact', head: true })
    .eq('season_id', seasonId)
    .contains('player_ids', [playerId]);

  return {
    ownershipCount: ownershipCount || 0,
    totalTeams: totalTeams || 0,
  };
}

// ─── Gameweek History ─────────────────────────────────────────────────────

export interface GameweekHistoryRow {
  id: string;
  user_id: string;
  gameweek: number;
  points: number;
  player_ids: number[];
  captain_id: number | null;
  vice_captain_id: number | null;
  formation: string | null;
  chip_used: string | null;
  transfers_made: number;
  bench_points: number;
  overall_rank: number | null;
}

export async function getGameweekHistory(
  userId: string,
  gameweek: number,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<GameweekHistoryRow | null> {
  const { data, error } = await supabase
    .from('fantasy_gameweek_history')
    .select('*')
    .eq('user_id', userId)
    .eq('gameweek', gameweek)
    .eq('season_id', seasonId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function getAllGameweekHistory(
  userId: string,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<GameweekHistoryRow[]> {
  const { data, error } = await supabase
    .from('fantasy_gameweek_history')
    .select('*')
    .eq('user_id', userId)
    .eq('season_id', seasonId)
    .order('gameweek', { ascending: true });
  if (error) return [];
  return data || [];
}

export async function getGameweekTransfers(
  userId: string,
  gameweek: number,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<FantasyTransferRow[]> {
  const { data, error } = await supabase
    .from('fantasy_transfers')
    .select('*')
    .eq('user_id', userId)
    .eq('gameweek', gameweek)
    .eq('season_id', seasonId)
    .order('transferred_at', { ascending: false });
  if (error) return [];
  return data || [];
}

// ─── Head-to-Head ─────────────────────────────────────────────────────────

export interface UserFantasyProfile {
  userId: string;
  username: string;
  avatarUrl: string | null;
  teamName: string;
  totalPoints: number;
  gwPoints: number;
  overallRank: number | null;
  bank: number;
  playerIds: number[];
  captainId: number | null;
  formation: string | null;
}

export async function getUserFantasyProfile(
  userId: string,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<UserFantasyProfile | null> {
  const { data: team } = await supabase
    .from('fantasy_teams')
    .select('*')
    .eq('user_id', userId)
    .eq('season_id', seasonId)
    .maybeSingle();

  const { data: profile } = await supabase
    .from('profiles')
    .select('username, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (!team) return null;

  return {
    userId,
    username: profile?.username || 'Unknown',
    avatarUrl: profile?.avatar_url || null,
    teamName: team.team_name,
    totalPoints: team.total_points || 0,
    gwPoints: team.gw_points || 0,
    overallRank: team.overall_rank,
    bank: team.bank || 0,
    playerIds: team.player_ids || [],
    captainId: team.captain_id,
    formation: team.formation,
  };
}

// ─── League Detail ────────────────────────────────────────────────────────

export interface LeagueInfo {
  id: string;
  name: string;
  code: string | null;
  league_type: string;
  max_members: number;
  created_by: string;
  created_at: string;
}

export async function getLeagueInfo(leagueId: string): Promise<LeagueInfo | null> {
  const { data, error } = await supabase
    .from('fantasy_leagues')
    .select('*')
    .eq('id', leagueId)
    .single();
  if (error) return null;
  return data;
}

export interface LeagueStandingEntry {
  userId: string;
  username: string;
  avatarUrl: string | null;
  teamName: string;
  totalPoints: number;
  gwPoints: number;
  overallRank: number | null;
}

export async function getLeagueStandings(
  leagueId: string,
  seasonId: number = BOTOLA_SEASON_ID,
): Promise<LeagueStandingEntry[]> {
  const { data: members } = await supabase
    .from('fantasy_league_members')
    .select('user_id')
    .eq('league_id', leagueId);

  if (!members || members.length === 0) return [];

  const userIds = members.map((m: any) => m.user_id);

  const { data: teams } = await supabase
    .from('fantasy_teams')
    .select('user_id, team_name, total_points, gw_points, overall_rank')
    .eq('season_id', seasonId)
    .in('user_id', userIds);

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, avatar_url')
    .in('id', userIds);

  const profileMap = new Map(
    (profiles || []).map((p: any) => [p.id, p]),
  );

  return (teams || [])
    .map((t: any) => {
      const profile = profileMap.get(t.user_id);
      return {
        userId: t.user_id,
        username: profile?.username || 'Unknown',
        avatarUrl: profile?.avatar_url || null,
        teamName: t.team_name,
        totalPoints: t.total_points || 0,
        gwPoints: t.gw_points || 0,
        overallRank: t.overall_rank,
      };
    })
    .sort((a: LeagueStandingEntry, b: LeagueStandingEntry) => b.totalPoints - a.totalPoints);
}

// ─── Utilities ────────────────────────────────────────────────────────────

/** Ensure player_ids are consistently number[] at the DB boundary. */
export function ensureNumberIds(ids: (string | number)[]): number[] {
  return ids.map((id) => (typeof id === 'string' ? parseInt(id, 10) : id)).filter((id) => !isNaN(id));
}
