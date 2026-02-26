import { useState, useEffect } from 'react';
import api from '../services/sportmonks';
import { getCachedOrFetch } from '../services/cacheService';

export interface SidelinedEntry {
  playerId: number;
  type: 'injury' | 'suspension' | 'other';
  category: string; // e.g. 'Hamstring', 'Red Card Suspension'
  startDate: string;
  endDate: string | null;
}

/**
 * Fetch sidelined (injured/suspended) players for a team.
 */
async function fetchSidelinedByTeam(teamId: number): Promise<SidelinedEntry[]> {
  try {
    const response = await api.get(`/sidelined/teams/${teamId}`);
    const raw = response.data?.data || [];
    return raw.map((s: any) => ({
      playerId: s.player_id,
      type: s.type?.developer_name === 'suspension' ? 'suspension' : 'injury',
      category: s.category || s.type?.name || 'Unknown',
      startDate: s.start_date || '',
      endDate: s.end_date || null,
    }));
  } catch {
    return [];
  }
}

/**
 * Hook: get sidelined players for a given team, cached for 6 hours.
 */
export function useSidelined(teamId?: number) {
  const [sidelined, setSidelined] = useState<SidelinedEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) return;
    setLoading(true);
    setError(null);
    getCachedOrFetch<SidelinedEntry[]>(
      `botola_sidelined_${teamId}`,
      () => fetchSidelinedByTeam(teamId),
      360,
    )
      .then(setSidelined)
      .catch((err: any) => {
        setError(err?.message || 'Failed to fetch sidelined players');
        setSidelined([]);
      })
      .finally(() => setLoading(false));
  }, [teamId]);

  return { sidelined, loading, error };
}

/**
 * Get the status of a specific player.
 * Returns null if healthy, or the sidelined entry.
 */
export function getPlayerStatus(
  playerId: string | number,
  sidelinedList: SidelinedEntry[],
): SidelinedEntry | null {
  const id = Number(playerId);
  const now = new Date();
  return (
    sidelinedList.find((s) => {
      if (s.playerId !== id) return false;
      // Still active if no end date or end date is in the future
      if (!s.endDate) return true;
      return new Date(s.endDate) >= now;
    }) || null
  );
}
