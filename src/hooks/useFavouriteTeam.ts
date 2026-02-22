import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import type { Fixture } from '../data/mockData';
import type { FullStanding } from '../data/mockTableData';

/**
 * Returns the user's favourite team ID from their profile.
 */
export function useFavouriteTeamId(): string | undefined {
  const { profile } = useAuth();
  return profile?.favourite_team_id ?? undefined;
}

/**
 * Sort fixtures to show the user's favourite team first.
 */
export function usePrioritizedFixtures(fixtures: Fixture[]): Fixture[] {
  const favId = useFavouriteTeamId();

  return useMemo(() => {
    if (!favId || fixtures.length === 0) return fixtures;
    const favIdStr = String(favId);

    return [...fixtures].sort((a, b) => {
      const aIsFav = a.homeTeam.id === favIdStr || a.awayTeam.id === favIdStr;
      const bIsFav = b.homeTeam.id === favIdStr || b.awayTeam.id === favIdStr;
      if (aIsFav && !bIsFav) return -1;
      if (!aIsFav && bIsFav) return 1;
      return 0;
    });
  }, [fixtures, favId]);
}

/**
 * Sort results to show the user's favourite team first.
 */
export function usePrioritizedResults(results: Fixture[]): Fixture[] {
  const favId = useFavouriteTeamId();

  return useMemo(() => {
    if (!favId || results.length === 0) return results;
    const favIdStr = String(favId);

    return [...results].sort((a, b) => {
      const aIsFav = a.homeTeam.id === favIdStr || a.awayTeam.id === favIdStr;
      const bIsFav = b.homeTeam.id === favIdStr || b.awayTeam.id === favIdStr;
      if (aIsFav && !bIsFav) return -1;
      if (!aIsFav && bIsFav) return 1;
      return 0;
    });
  }, [results, favId]);
}

/**
 * Get the user's favourite team standing from standings data.
 */
export function useFavouriteTeamStanding(standings: FullStanding[]): FullStanding | null {
  const favId = useFavouriteTeamId();

  return useMemo(() => {
    if (!favId || standings.length === 0) return null;
    const favIdStr = String(favId);
    return standings.find((s) => s.team.id === favIdStr) ?? null;
  }, [standings, favId]);
}

/**
 * Check if a given team ID matches the user's favourite team.
 */
export function useIsFavouriteTeam(teamId?: string | number): boolean {
  const favId = useFavouriteTeamId();
  if (!favId || !teamId) return false;
  return String(teamId) === String(favId);
}
