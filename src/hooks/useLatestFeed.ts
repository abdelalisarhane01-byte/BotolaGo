import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { useFixtures, useStandings, useArticles } from './useFootballData';
import { BOTOLA_TEAMS } from '../data/teams';
import type { Article, Fixture } from '../data/mockData';
import type { FullStanding } from '../data/mockTableData';

export interface TopRatedPlayer {
  player_id: number;
  player_name: string;
  team_short: string;
  team_color: string;
  photo_url: string | null;
  rating: number;
}

interface LatestFeedData {
  articles: Article[];
  fixtures: Fixture[];
  standings: FullStanding[];
  topRated: TopRatedPlayer[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useLatestFeed(): LatestFeedData {
  const { articles, loading: articlesLoading, error: articlesError, refresh: refreshArticles } = useArticles(5);
  const { fixtures, loading: fixturesLoading, error: fixturesError, refresh: refreshFixtures } = useFixtures();
  const { standings, loading: standingsLoading, error: standingsError, refresh: refreshStandings } = useStandings();

  const [topRated, setTopRated] = useState<TopRatedPlayer[]>([]);
  const [topRatedLoading, setTopRatedLoading] = useState(true);
  const [topRatedError, setTopRatedError] = useState<string | null>(null);

  const fetchTopRated = useCallback(async () => {
    try {
      setTopRatedLoading(true);
      setTopRatedError(null);

      // Find latest gameweek with ratings
      const { data: latest } = await supabase
        .from('player_ratings')
        .select('gameweek')
        .order('gameweek', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!latest) {
        setTopRated([]);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from('player_ratings')
        .select('player_id, rating, players!inner(name, firstname, lastname, team_id, photo_url)')
        .eq('gameweek', latest.gameweek)
        .order('rating', { ascending: false })
        .limit(5);

      if (fetchError) throw fetchError;

      const mapped: TopRatedPlayer[] = (data || []).map((row: any) => {
        const p = row.players;
        const team = BOTOLA_TEAMS.find((t) => String(t.id) === String(p.team_id));
        return {
          player_id: row.player_id,
          player_name: p.firstname && p.lastname ? `${p.firstname} ${p.lastname}` : p.name,
          team_short: team?.shortName || '???',
          team_color: team?.color || '#999',
          photo_url: p.photo_url,
          rating: Math.round(row.rating),
        };
      });

      setTopRated(mapped);
    } catch (e: any) {
      setTopRatedError(e.message || 'Failed to load top rated');
    } finally {
      setTopRatedLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTopRated();
  }, [fetchTopRated]);

  const loading = articlesLoading || fixturesLoading || standingsLoading || topRatedLoading;
  const error = articlesError || fixturesError || standingsError || topRatedError;

  const refresh = useCallback(async () => {
    await Promise.all([
      refreshArticles(),
      refreshFixtures(),
      refreshStandings(),
      fetchTopRated(),
    ]);
  }, [refreshArticles, refreshFixtures, refreshStandings, fetchTopRated]);

  return {
    articles,
    fixtures: fixtures.slice(0, 3),
    standings: standings.slice(0, 5),
    topRated,
    loading,
    error,
    refresh,
  };
}
