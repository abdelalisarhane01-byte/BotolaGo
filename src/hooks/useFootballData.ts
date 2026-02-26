import { useState, useEffect, useCallback } from 'react';
import type { Team } from '../data/teams';
import type { Article, Fixture } from '../data/mockData';
import type { FullStanding } from '../data/mockTableData';
import type { MatchDetail } from '../data/mockMatchData';
import type { Player } from '../data/mockPlayerData';
import type { StatLeader } from '../data/mockStatsData';
import type { FantasyPlayer, FantasyPosition } from '../data/mockFantasyData';
import {
  fetchTeams as apiFetchTeams,
  fetchStandings as apiFetchStandings,
  fetchFixturesBetween,
  fetchMatchDetail as apiFetchMatchDetail,
  fetchTopScorers as apiFetchTopScorers,
  fetchTopAssists as apiFetchTopAssists,
  fetchPlayersByTeam,
  fetchPlayer as apiFetchPlayer,
  fetchSquad as apiFetchSquad,
  fetchTransfersByTeam,
  fetchArticles as apiFetchArticles,
  fetchSeasonFixtures as apiFetchSeasonFixtures,
} from '../services/footballService';
import { getCachedOrFetch } from '../services/cacheService';
import { throttledBatch } from '../services/sportmonks';
import {
  mapTeam,
  mapStanding,
  mapFixture,
  mapMatchDetail,
  mapTopScorer,
  mapPlayer,
  mapSquadPlayer,
  mapTransfer,
} from '../services/dataMappers';
import { getTeamEnrichment as getTeamEnrichmentImport } from '../services/teamLookup';

// ─── Generic hook helper ───────────────────────────────────────────────────

function useFetch<T>(
  fetchFn: () => Promise<T>,
  deps: unknown[] = [],
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn();
      setData(result);
    } catch (e: any) {
      setError(e.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, refresh: load };
}

// ─── Date helpers ──────────────────────────────────────────────────────────

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

function addDays(d: Date, days: number): Date {
  const result = new Date(d);
  result.setDate(result.getDate() + days);
  return result;
}

// Season start date for Botola Pro 2025-26
const SEASON_START = '2025-08-01';

// ─── useTeams ──────────────────────────────────────────────────────────────

export function useTeams() {
  const { data, loading, error, refresh } = useFetch(
    () => getCachedOrFetch<any[]>('botola_teams', apiFetchTeams, 10080).then(
      (raw) => (raw || []).map(mapTeam)
    ),
  );
  return { teams: (data ?? []) as Team[], loading, error, refresh };
}

// ─── useArticles ──────────────────────────────────────────────────────────

export function useArticles(limit: number = 10) {
  const { data, loading, error, refresh } = useFetch(
    () => apiFetchArticles(limit).then(
      (raw) => (raw || []).map((a: any): Article => ({
        id: a.id,
        title: a.title,
        subtitle: a.subtitle || undefined,
        category: a.category || 'News',
        imageColor: a.image_color || '#0055FF',
        imageUrl: a.image_url || undefined,
        publishedAt: a.published_at ? new Date(a.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
        content: a.content || undefined,
      }))
    ),
  );
  return { articles: (data ?? []) as Article[], loading, error, refresh };
}

// ─── useStandings ──────────────────────────────────────────────────────────

export function useStandings() {
  const { data, loading, error, refresh } = useFetch(
    () => getCachedOrFetch<any[]>('botola_standings', apiFetchStandings, 120).then(
      (raw) => (raw || []).map(mapStanding).sort((a, b) => a.position - b.position)
    ),
  );
  return { standings: (data ?? []) as FullStanding[], loading, error, refresh };
}

// ─── useFixtures (upcoming from today) ────────────────────────────────────

export function useFixtures() {
  const { data, loading, error, refresh } = useFetch(
    () => {
      const today = new Date();
      const start = toDateStr(today);
      const end = toDateStr(addDays(today, 60));
      return getCachedOrFetch<any[]>(
        `botola_fixtures_${start}_${end}`,
        () => fetchFixturesBetween(start, end),
        360,
      ).then((raw) =>
        (raw || [])
          .map(mapFixture)
          .filter((f) => f.status === 'scheduled' || f.status === 'live')
          .sort((a, b) => a.date.localeCompare(b.date))
      );
    },
  );
  return { fixtures: (data ?? []) as Fixture[], loading, error, refresh };
}

// ─── useAllFixtures (FULL season from matchweek 1) ────────────────────────

export function useAllFixtures() {
  const { data, loading, error, refresh } = useFetch(
    () => {
      const today = new Date();
      const end = toDateStr(addDays(today, 60));
      return getCachedOrFetch<any[]>(
        `botola_all_fixtures_${SEASON_START}_${end}`,
        () => fetchFixturesBetween(SEASON_START, end),
        360,
      ).then((raw) =>
        (raw || [])
          .map(mapFixture)
          .sort((a, b) => a.date.localeCompare(b.date))
      );
    },
  );
  return { fixtures: (data ?? []) as Fixture[], loading, error, refresh };
}

// ─── useResults (FULL season from matchweek 1) ───────────────────────────

export function useResults() {
  const { data, loading, error, refresh } = useFetch(
    () => {
      const today = new Date();
      const end = toDateStr(today);
      return getCachedOrFetch<any[]>(
        `botola_results_${SEASON_START}_${end}`,
        () => fetchFixturesBetween(SEASON_START, end),
        360,
      ).then((raw) =>
        (raw || [])
          .map(mapFixture)
          .filter((f) => f.status === 'finished')
          .sort((a, b) => b.date.localeCompare(a.date))
      );
    },
  );
  return { results: (data ?? []) as Fixture[], loading, error, refresh };
}

// ─── useMatchDetail ────────────────────────────────────────────────────────

export function useMatchDetail(fixtureId: string) {
  const { data, loading, error, refresh } = useFetch(
    () => apiFetchMatchDetail(Number(fixtureId)).then(mapMatchDetail),
    [fixtureId],
  );
  return { match: data as MatchDetail | null, loading, error, refresh };
}

// ─── useTopScorers ─────────────────────────────────────────────────────────

export function useTopScorers() {
  const { data, loading, error, refresh } = useFetch(
    () => getCachedOrFetch<any[]>('botola_topscorers_v2', apiFetchTopScorers, 360).then(
      (raw) => (raw || []).map(mapTopScorer)
    ),
  );
  return { scorers: (data ?? []) as StatLeader[], loading, error, refresh };
}

// ─── useTopAssists ────────────────────────────────────────────────────────

export function useTopAssists() {
  const { data, loading, error, refresh } = useFetch(
    () => getCachedOrFetch<any[]>('botola_topassists_v2', apiFetchTopAssists, 360).then(
      (raw) => (raw || []).map(mapTopScorer)
    ),
  );
  return { assists: (data ?? []) as StatLeader[], loading, error, refresh };
}

// ─── usePlayers ────────────────────────────────────────────────────────────

export function usePlayers(teamId?: number) {
  const { data, loading, error, refresh } = useFetch(
    () => {
      if (!teamId) return Promise.resolve([]);
      return getCachedOrFetch<any[]>(
        `botola_players_${teamId}`,
        () => fetchPlayersByTeam(teamId),
        1440,
      ).then((raw) => (raw || []).map((p: any) => mapPlayer(p)));
    },
    [teamId],
  );
  return { players: (data ?? []) as Player[], loading, error, refresh };
}

// ─── useSquad (single team, via /squads endpoint) ─────────────────────────

export function useSquad(teamId?: number) {
  const { data, loading, error, refresh } = useFetch(
    () => {
      if (!teamId) return Promise.resolve([]);
      return getCachedOrFetch<any[]>(
        `botola_squad_${teamId}`,
        () => apiFetchSquad(teamId),
        1440,
      ).then((raw) => (raw || []).map((entry: any) => mapSquadPlayer(entry, teamId)));
    },
    [teamId],
  );
  return { players: (data ?? []) as Player[], loading, error, refresh };
}

// ─── usePlayerDetail (single player via /players/:id) ─────────────────────

export function usePlayerDetail(playerId?: string) {
  const { data, loading, error, refresh } = useFetch(
    () => {
      if (!playerId) return Promise.resolve(null);
      return apiFetchPlayer(Number(playerId)).then((raw: any) => mapPlayer(raw));
    },
    [playerId],
  );
  return { player: data as Player | null, loading, error, refresh };
}

// ─── All 16 Botola Pro team SportMonks IDs ────────────────────────────────

const ALL_TEAM_IDS = [2846, 306, 16851, 6856, 9535, 16850, 16853, 16845, 16849, 9369, 16858, 16847, 16937, 270260, 274759, 227263];

// ─── useAllSquads (all 16 teams — for fantasy player pool) ───────────────

export function useAllSquads() {
  const { data, loading, error, refresh } = useFetch(
    () => {
      const tasks = ALL_TEAM_IDS.map((tid) => () =>
        getCachedOrFetch<any[]>(
          `botola_squad_${tid}`,
          () => apiFetchSquad(tid),
          1440,
        ).then((raw) => (raw || []).map((entry: any) => mapSquadPlayer(entry, tid)))
      );
      return throttledBatch(tasks, 4, 300).then((results) => results.flat());
    },
  );
  return { players: (data ?? []) as Player[], loading, error, refresh };
}

// ─── useAllPlayers (all teams via /players endpoint) ──────────────────────

export function useAllPlayers(teamIds: number[]) {
  const { data, loading, error, refresh } = useFetch(
    () => {
      if (teamIds.length === 0) return Promise.resolve([]);
      return Promise.all(
        teamIds.map((tid) =>
          getCachedOrFetch<any[]>(
            `botola_players_${tid}`,
            () => fetchPlayersByTeam(tid),
            1440,
          )
        )
      ).then((results) => {
        const allPlayers: Player[] = [];
        results.forEach((raw, i) => {
          const enrichment = { id: String(teamIds[i]), name: '', shortName: '', initials: '', color: '#666' };
          (raw || []).forEach((p: any) => allPlayers.push(mapPlayer(p, enrichment)));
        });
        return allPlayers;
      });
    },
    [teamIds.join(',')],
  );
  return { players: (data ?? []) as Player[], loading, error, refresh };
}

// ─── useAllTransfers (all teams, grouped) ─────────────────────────────────

export function useAllTransfers() {
  const { data, loading, error, refresh } = useFetch(
    () => {
      const tasks = ALL_TEAM_IDS.map((tid) => () =>
        getCachedOrFetch<any[]>(
          `botola_transfers_${tid}`,
          () => fetchTransfersByTeam(tid),
          360,
        ).then((raw) => {
          const enrichment = getTeamEnrichmentImport(tid);
          const clubTeam: Team = { id: String(tid), name: enrichment.shortName, ...enrichment };
          const transfers = (raw || [])
            .filter((t: any) => {
              if (!t.date) return true;
              const tDate = new Date(t.date);
              const twoYearsAgo = new Date();
              twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
              return tDate >= twoYearsAgo;
            })
            .map((t: any) => mapTransfer(t, clubTeam));
          return { team: clubTeam, transfers };
        })
      );
      return throttledBatch(tasks, 4, 300).then((results) => results.filter((r) => r.transfers.length > 0));
    },
  );
  return { groups: data ?? [], loading, error, refresh };
}

// ─── useTransfers (single team) ───────────────────────────────────────────

export function useTransfers(teamId: number, clubTeam: Team) {
  const { data, loading, error, refresh } = useFetch(
    () => fetchTransfersByTeam(teamId).then(
      (raw) => (raw || [])
        .filter((t: any) => {
          if (!t.date) return true;
          const tDate = new Date(t.date);
          const twoYearsAgo = new Date();
          twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
          return tDate >= twoYearsAgo;
        })
        .map((t: any) => mapTransfer(t, clubTeam))
    ),
    [teamId],
  );
  return { transfers: data ?? [], loading, error, refresh };
}

// ─── Fantasy Player Pool helper ───────────────────────────────────────────

/** Convert a real Player from API into a FantasyPlayer with calculated price */
export function playerToFantasyPlayer(player: Player): FantasyPlayer {
  const posMap: Record<string, FantasyPosition> = {
    Goalkeeper: 'GKP',
    Defender: 'DEF',
    Midfielder: 'MID',
    Forward: 'FWD',
  };

  // Pricing algorithm based on position + stats
  const basePrice: Record<FantasyPosition, number> = { GKP: 4.5, DEF: 4.5, MID: 5.5, FWD: 6.0 };
  const pos = posMap[player.position] || 'MID';
  let price = basePrice[pos];

  // Add price based on goals, assists, minutes
  price += (player.stats.goals || 0) * 0.5;
  price += (player.stats.assists || 0) * 0.3;
  price += Math.min((player.stats.minutesPlayed || 0) / 900, 2.0); // max +2.0 for playing time
  price = Math.round(price * 10) / 10; // round to 0.1

  return {
    id: player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    position: pos,
    team: player.team,
    price: Math.max(4.0, Math.min(price, 13.0)), // clamp 4.0 - 13.0
    totalPoints: 0,
    gwPoints: 0,
    selected: 0,
    rating: player.rating || 0,
    imagePath: player.imagePath,
    jerseyNumber: player.jerseyNumber,
  };
}
