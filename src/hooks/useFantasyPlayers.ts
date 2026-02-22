import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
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

      const { data, error: queryError } = await supabase
        .from('players')
        .select('id, firstname, lastname, name, position, team_id, number, rating, fantasy_price, photo_url')
        .not('fantasy_price', 'is', null);

      if (queryError) throw queryError;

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
          totalPoints: 0,
          gwPoints: 0,
          selected: 0,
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
