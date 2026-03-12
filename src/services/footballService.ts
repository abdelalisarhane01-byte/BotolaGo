import api from './sportmonks';
import { supabase } from './supabase';
import { BOTOLA_LEAGUE_ID, BOTOLA_SEASON_ID } from '../config/env';
import { validateSportMonksResponse, encodeSearchQuery, logApiError } from './apiHelpers';

// ============ PAGINATION HELPER ============

/** Fetch all pages from a SportMonks paginated endpoint */
async function fetchAllPages(url: string, params: Record<string, any> = {}): Promise<any[]> {
  const allData: any[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    try {
      const response = await api.get(url, {
        params: { ...params, page, per_page: 50 },
      });
      const data = validateSportMonksResponse(response);
      if (Array.isArray(data)) allData.push(...data);

      const pagination = response.data.pagination;
      hasMore = pagination?.has_more === true;
      page++;

      // Safety: max 10 pages (500 items) to prevent infinite loops
      if (page > 10) break;
    } catch (error) {
      logApiError(`${url}?page=${page}`, error);
      break;
    }
  }

  return allData;
}

// ============ LEAGUES ============

export async function searchLeague(name: string) {
  try {
    const response = await api.get(`/leagues/search/${encodeSearchQuery(name)}`);
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError('/leagues/search', error);
    return [];
  }
}

export async function getLeagueWithSeason(leagueId: number) {
  try {
    const response = await api.get(`/leagues/${leagueId}`, {
      params: { include: 'currentSeason' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/leagues/${leagueId}`, error);
    return [];
  }
}

// ============ TEAMS ============

export async function fetchTeams() {
  try {
    const response = await api.get(`/teams/seasons/${BOTOLA_SEASON_ID}`, {
      params: { include: 'venue' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/teams/seasons/${BOTOLA_SEASON_ID}`, error);
    return [];
  }
}

export async function fetchTeam(teamId: number) {
  try {
    const response = await api.get(`/teams/${teamId}`, {
      params: { include: 'venue;players;coach' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/teams/${teamId}`, error);
    return [];
  }
}

// ============ STANDINGS ============

export async function fetchStandings() {
  try {
    const response = await api.get(`/standings/seasons/${BOTOLA_SEASON_ID}`, {
      params: { include: 'participant;details' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/standings/seasons/${BOTOLA_SEASON_ID}`, error);
    return [];
  }
}

export async function fetchLiveStandings() {
  try {
    const response = await api.get(`/standings/live/leagues/${BOTOLA_LEAGUE_ID}`);
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/standings/live/leagues/${BOTOLA_LEAGUE_ID}`, error);
    return [];
  }
}

// ============ FIXTURES ============

export async function fetchFixturesByDate(date: string) {
  try {
    const response = await api.get(`/fixtures/date/${date}`, {
      params: {
        include: 'participants;scores;venue;state',
        filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
      },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/fixtures/date/${date}`, error);
    return [];
  }
}

export async function fetchFixturesBetween(startDate: string, endDate: string) {
  try {
    // SportMonks limits date range to ~3 months per request
    // Split into chunks to cover full season range
    const chunks = splitDateRange(startDate, endDate, 90);
    const allResults: any[] = [];

    for (const [chunkStart, chunkEnd] of chunks) {
      try {
        const data = await fetchAllPages(`/fixtures/between/${chunkStart}/${chunkEnd}`, {
          include: 'participants;scores;venue;state',
          filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
        });
        allResults.push(...data);
      } catch (error) {
        logApiError(`/fixtures/between/${chunkStart}/${chunkEnd}`, error);
      }
    }

    return allResults;
  } catch (error) {
    logApiError('/fixtures/between', error);
    return [];
  }
}

/** Split a date range into chunks of maxDays each */
function splitDateRange(start: string, end: string, maxDays: number): [string, string][] {
  const chunks: [string, string][] = [];
  let current = new Date(start);
  const endDate = new Date(end);

  while (current < endDate) {
    const chunkEnd = new Date(current);
    chunkEnd.setDate(chunkEnd.getDate() + maxDays);
    if (chunkEnd > endDate) chunkEnd.setTime(endDate.getTime());

    chunks.push([
      current.toISOString().split('T')[0],
      chunkEnd.toISOString().split('T')[0],
    ]);

    current = new Date(chunkEnd);
    current.setDate(current.getDate() + 1);
  }

  return chunks;
}

export async function fetchSeasonFixtures() {
  try {
    return await fetchAllPages('/fixtures', {
      include: 'participants;scores;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
    });
  } catch (error) {
    logApiError('/fixtures', error);
    return [];
  }
}

// ============ SINGLE MATCH DETAIL ============

export async function fetchMatchDetail(fixtureId: number) {
  try {
    const response = await api.get(`/fixtures/${fixtureId}`, {
      params: {
        include: 'participants;scores;events;statistics;lineups;venue;state',
      },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/fixtures/${fixtureId}`, error);
    return [];
  }
}

// ============ LIVE SCORES ============

export async function fetchLiveScores() {
  try {
    const response = await api.get(`/livescores/latest`, {
      params: {
        include: 'participants;scores;events;state',
        filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
      },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError('/livescores/latest', error);
    return [];
  }
}

export async function fetchInplayMatches() {
  try {
    const response = await api.get(`/livescores/inplay`, {
      params: {
        include: 'participants;scores;events;statistics;state',
        filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
      },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError('/livescores/inplay', error);
    return [];
  }
}

// ============ PLAYERS ============

export async function fetchPlayersByTeam(teamId: number) {
  try {
    const response = await api.get(`/players`, {
      params: {
        include: 'statistics;position;nationality',
        filters: `playerTeams:${teamId}`,
        per_page: 50,
      },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError('/players', error);
    return [];
  }
}

export async function fetchPlayer(playerId: number) {
  try {
    const response = await api.get(`/players/${playerId}`, {
      params: { include: 'teams;statistics;position;nationality' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/players/${playerId}`, error);
    return [];
  }
}

export async function searchPlayers(query: string) {
  try {
    const response = await api.get(`/players/search/${encodeSearchQuery(query)}`, {
      params: { include: 'teams;position' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError('/players/search', error);
    return [];
  }
}

// ============ TOP SCORERS / ASSISTS / CARDS ============

/**
 * Fetch all topscorer entries and aggregate per player.
 * SportMonks returns per-round entries, so we sum totals by player_id.
 * Botola Pro type IDs: 83 = Goals, 84 = Assists (different from generic 208/209)
 */
async function fetchAndAggregateTopScorers(typeId: number): Promise<any[]> {
  try {
    // Fetch ALL pages (no topscorerTypes filter — we filter by type_id in code)
    const data = await fetchAllPages(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
      include: 'player;participant',
    });

    // Filter by type_id and aggregate per player
    const playerMap = new Map<number, any>();
    for (const entry of data) {
      if (entry.type_id !== typeId) continue;
      const existing = playerMap.get(entry.player_id);
      if (existing) {
        existing.total = (existing.total ?? 0) + (entry.total ?? 0);
      } else {
        playerMap.set(entry.player_id, { ...entry, total: entry.total ?? 0 });
      }
    }
    return Array.from(playerMap.values()).sort((a: any, b: any) => (b.total ?? 0) - (a.total ?? 0));
  } catch (error) {
    logApiError(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, error);
    return [];
  }
}

export async function fetchTopScorers() {
  try {
    return await fetchAndAggregateTopScorers(83); // type_id 83 = Goals
  } catch (error) {
    logApiError('/topscorers', error);
    return [];
  }
}

export async function fetchTopAssists() {
  try {
    return await fetchAndAggregateTopScorers(84); // type_id 84 = Assists
  } catch (error) {
    logApiError('/topscorers', error);
    return [];
  }
}

export async function fetchTopCards() {
  try {
    const data = await fetchAllPages(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
      include: 'player;participant',
      filters: 'topscorerTypes:210',
    });
    return data;
  } catch (error) {
    logApiError(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, error);
    return [];
  }
}

// ============ SQUADS ============

export async function fetchSquad(teamId: number) {
  try {
    const response = await api.get(`/squads/teams/${teamId}`, {
      params: { include: 'player' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/squads/teams/${teamId}`, error);
    return [];
  }
}

// ============ TRANSFERS ============

export async function fetchTransfersByTeam(teamId: number) {
  try {
    const response = await api.get(`/transfers/teams/${teamId}`, {
      params: { include: 'player' },
    });
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/transfers/teams/${teamId}`, error);
    return [];
  }
}

// ============ ARTICLES (Supabase) ============

export async function fetchArticles(limit: number = 10) {
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}

// ============ COACHES ============

export async function fetchCoachesByTeam(teamId: number) {
  try {
    const response = await api.get(`/coaches/teams/${teamId}`);
    return validateSportMonksResponse(response);
  } catch (error) {
    logApiError(`/coaches/teams/${teamId}`, error);
    return [];
  }
}
