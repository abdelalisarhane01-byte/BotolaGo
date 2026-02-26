import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { BOTOLA_SEASON_ID } from '../config/env';
import { BOTOLA_TEAMS } from '../data/teams';
import type { FantasyPlayer, FantasyPosition } from '../data/mockFantasyData';
import type { Team } from '../data/teams';

const POS_MAP: Record<string, FantasyPosition> = {
  Goalkeeper: 'GKP',
  Defender: 'DEF',
  Midfielder: 'MID',
  Forward: 'FWD',
};

const teamLookup = new Map<string, Team>();
BOTOLA_TEAMS.forEach((t) => teamLookup.set(t.id, t));

function getTeam(teamId: number): Team {
  const t = teamLookup.get(String(teamId));
  if (t) return t;
  return { id: String(teamId), name: 'Unknown', shortName: '???', initials: '???', color: '#666' };
}

export function useFantasyPlayers() {
  const [players, setPlayers] = useState<FantasyPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPlayers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Fetch players
      const { data, error: queryError } = await supabase
        .from('players')
        .select('id, firstname, lastname, name, position, team_id, number, rating, fantasy_price, photo_url')
        .not('fantasy_price', 'is', null);

      if (queryError) throw queryError;

      // 2. Fetch total points per player from ratings
      const totalPointsMap = new Map<number, number>();
      const { data: ratingTotals } = await supabase
        .from('player_ratings')
        .select('player_id, rating');
      if (ratingTotals) {
        for (const r of ratingTotals) {
          const prev = totalPointsMap.get(r.player_id) || 0;
          totalPointsMap.set(r.player_id, prev + Math.round(r.rating || 0));
        }
      }

      // 3. Fetch latest GW points per player
      const gwPointsMap = new Map<number, number>();
      const { data: latestRatings } = await supabase
        .from('player_ratings')
        .select('player_id, rating, gameweek')
        .order('gameweek', { ascending: false })
        .limit(500);
      if (latestRatings && latestRatings.length > 0) {
        const maxGw = latestRatings[0].gameweek;
        for (const r of latestRatings) {
          if (r.gameweek === maxGw) {
            gwPointsMap.set(r.player_id, Math.round(r.rating || 0));
          }
        }
      }

      // 4. Calculate ownership % from fantasy_teams
      const ownershipMap = new Map<number, number>();
      const { data: teams } = await supabase
        .from('fantasy_teams')
        .select('player_ids')
        .eq('season_id', BOTOLA_SEASON_ID);
      if (teams && teams.length > 0) {
        const totalTeams = teams.length;
        for (const team of teams) {
          const ids: number[] = team.player_ids || [];
          for (const pid of ids) {
            ownershipMap.set(pid, (ownershipMap.get(pid) || 0) + 1);
          }
        }
        // Convert counts to percentages
        for (const [pid, count] of ownershipMap) {
          ownershipMap.set(pid, Math.round((count / totalTeams) * 100));
        }
      }

      const mapped: FantasyPlayer[] = (data || []).map((row) => {
        const pos = POS_MAP[row.position] || 'MID';
        const team = getTeam(row.team_id);
        const firstName = row.firstname || row.name?.split(' ')[0] || '';
        const lastName = row.lastname || row.name?.split(' ').slice(1).join(' ') || '';

        return {
          id: String(row.id),
          firstName,
          lastName,
          position: pos,
          team,
          price: row.fantasy_price,
          totalPoints: totalPointsMap.get(row.id) || 0,
          gwPoints: gwPointsMap.get(row.id) || 0,
          selected: ownershipMap.get(row.id) || 0,
          rating: row.rating || 0,
          imagePath: row.photo_url || undefined,
          jerseyNumber: row.number || undefined,
        };
      });

      setPlayers(mapped);
    } catch (err: any) {
      console.error('useFantasyPlayers error:', err);
      setError(err?.message || 'Failed to load players');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlayers();
  }, [fetchPlayers]);

  return { players, loading, error, refresh: fetchPlayers };
}
