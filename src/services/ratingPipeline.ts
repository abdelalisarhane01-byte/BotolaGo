/**
 * Post-match rating pipeline.
 *
 * Fetches finished Botola Pro matches, calculates per-player ratings
 * using the proprietary algorithm, and stores results in Supabase.
 */

import { fetchMatchDetail } from './footballService';
import { supabase } from './supabase';
import { BOTOLA_SEASON_ID } from '../config/env';
import { getTeamEnrichment } from './teamLookup';
import {
  calculateMatchRating,
  calculateSeasonRating,
  mapLineupToMatchStats,
  mapPositionToRating,
} from './ratingService';

// Position ID → name mapping (SportMonks)
function positionNameFromId(positionId: number): string {
  switch (positionId) {
    case 24: return 'Goalkeeper';
    case 25: case 148: case 154: case 155: return 'Defender';
    case 26: case 149: case 150: case 153: case 157: case 158: return 'Midfielder';
    case 27: case 151: case 152: case 156: case 163: return 'Forward';
    default: return 'Midfielder';
  }
}

/**
 * Process ratings for a single finished match.
 * Returns the number of players rated.
 *
 * @param fixtureId - SportMonks fixture ID
 * @param gameweek  - Optional gameweek number (stored alongside the rating)
 */
export async function processMatchRatings(fixtureId: number, gameweek?: number): Promise<number> {
  // 1. Fetch fixture with lineups
  const match = await fetchMatchDetail(fixtureId);
  if (!match) throw new Error(`Match ${fixtureId} not found`);

  const participants = match.participants || [];
  const homeParticipant = participants.find((p: any) => p.meta?.location === 'home');
  const awayParticipant = participants.find((p: any) => p.meta?.location === 'away');

  if (!homeParticipant || !awayParticipant) {
    throw new Error(`Match ${fixtureId}: missing participants`);
  }

  // 2. Determine goals conceded per team
  const scores = match.scores || [];
  const homeScoreEntry = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'home');
  const awayScoreEntry = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'away');
  const homeGoals = homeScoreEntry?.score?.goals ?? 0;
  const awayGoals = awayScoreEntry?.score?.goals ?? 0;

  // 2b. Cache fixture context for MOTM screen
  const homeEnrich = getTeamEnrichment(homeParticipant.id);
  const awayEnrich = getTeamEnrichment(awayParticipant.id);
  await supabase.from('cached_fixtures').upsert({
    fixture_id: fixtureId,
    home_team: homeEnrich.shortName || homeParticipant.name || 'Home',
    away_team: awayEnrich.shortName || awayParticipant.name || 'Away',
    home_score: homeGoals,
    away_score: awayGoals,
    round: gameweek ?? null,
    season_id: BOTOLA_SEASON_ID,
    starting_at: match.starting_at || null,
  }, { onConflict: 'fixture_id' });

  // 3. Rate each player in lineups
  const lineups = match.lineups || [];
  let rated = 0;

  for (const lineup of lineups) {
    // Only rate starting XI and subs who played
    if (lineup.type_id !== 11 && lineup.type_id !== 12) continue;

    const teamConceded = lineup.team_id === homeParticipant.id ? awayGoals : homeGoals;
    const posName = positionNameFromId(lineup.position_id);
    const position = mapPositionToRating(posName);
    const stats = mapLineupToMatchStats(lineup, teamConceded);

    // Skip players who didn't play (0 minutes)
    if (stats.minutesPlayed === 0 && lineup.type_id === 12) continue;

    const breakdown = calculateMatchRating(stats, position);

    // 4. Store in Supabase (upsert — player_id + match_id is UNIQUE)
    const { error } = await supabase.from('player_ratings').upsert({
      player_id: lineup.player_id,
      match_id: fixtureId,
      fixture_id: fixtureId,
      gameweek: gameweek ?? null,
      season_id: BOTOLA_SEASON_ID,
      rating: breakdown.total,
      components: {
        attacking: Math.round(breakdown.attacking * 10) / 10,
        defending: Math.round(breakdown.defending * 10) / 10,
        possession: Math.round(breakdown.possession * 10) / 10,
        discipline: Math.round(breakdown.discipline * 10) / 10,
      },
      calculated_at: new Date().toISOString(),
    }, { onConflict: 'player_id,match_id' });

    if (error) {
      console.warn(`Rating insert failed for player ${lineup.player_id}:`, error.message);
      continue;
    }

    rated++;
  }

  return rated;
}

/**
 * Update season ratings for all players who have been rated.
 * Fetches each player's match history and computes weighted average.
 */
export async function updateSeasonRatings(): Promise<number> {
  // Get distinct player_ids from player_ratings
  const { data: players, error } = await supabase
    .from('player_ratings')
    .select('player_id')
    .order('player_id');

  if (error || !players) return 0;

  // Deduplicate
  const uniqueIds = [...new Set(players.map((p: any) => p.player_id))];
  let updated = 0;

  for (const playerId of uniqueIds) {
    const { data: history } = await supabase
      .from('player_ratings')
      .select('rating')
      .eq('player_id', playerId)
      .order('calculated_at', { ascending: true })
      .limit(20);

    if (!history || history.length === 0) continue;

    const ratings = history.map((h: any) => h.rating);
    const seasonRating = calculateSeasonRating(ratings);

    if (seasonRating !== null) {
      updated++;
      // Season rating is available but we don't have a players table to update
      // It's computed on-demand when displaying the player profile
    }
  }

  return updated;
}

/**
 * Fetch a player's season rating from their match rating history.
 */
export async function getPlayerSeasonRating(playerId: number): Promise<number | null> {
  const { data: history } = await supabase
    .from('player_ratings')
    .select('rating')
    .eq('player_id', playerId)
    .order('calculated_at', { ascending: true })
    .limit(20);

  if (!history || history.length === 0) return null;

  return calculateSeasonRating(history.map((h: any) => h.rating));
}

/**
 * Fetch a player's latest match rating breakdown.
 */
export async function getPlayerLatestRating(playerId: number): Promise<{
  rating: number;
  components: { attacking: number; defending: number; possession: number; discipline: number };
} | null> {
  const { data } = await supabase
    .from('player_ratings')
    .select('rating, components')
    .eq('player_id', playerId)
    .order('calculated_at', { ascending: false })
    .limit(1)
    .single();

  return data as any ?? null;
}
