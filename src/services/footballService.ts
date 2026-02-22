import api from './sportmonks';
import { supabase } from './supabase';
import { BOTOLA_LEAGUE_ID, BOTOLA_SEASON_ID } from '../config/env';

// ============ LEAGUES ============

export async function searchLeague(name: string) {
  const response = await api.get(`/leagues/search/${name}`);
  return response.data.data;
}

export async function getLeagueWithSeason(leagueId: number) {
  const response = await api.get(`/leagues/${leagueId}`, {
    params: { include: 'currentSeason' },
  });
  return response.data.data;
}

// ============ TEAMS ============

export async function fetchTeams() {
  const response = await api.get(`/teams/seasons/${BOTOLA_SEASON_ID}`, {
    params: { include: 'venue' },
  });
  return response.data.data;
}

export async function fetchTeam(teamId: number) {
  const response = await api.get(`/teams/${teamId}`, {
    params: { include: 'venue;players;coach' },
  });
  return response.data.data;
}

// ============ STANDINGS ============

export async function fetchStandings() {
  const response = await api.get(`/standings/seasons/${BOTOLA_SEASON_ID}`, {
    params: { include: 'participant;details' },
  });
  return response.data.data;
}

export async function fetchLiveStandings() {
  const response = await api.get(`/standings/live/leagues/${BOTOLA_LEAGUE_ID}`);
  return response.data.data;
}

// ============ FIXTURES ============

export async function fetchFixturesByDate(date: string) {
  const response = await api.get(`/fixtures/date/${date}`, {
    params: {
      include: 'participants;scores;venue;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
    },
  });
  return response.data.data;
}

export async function fetchFixturesBetween(startDate: string, endDate: string) {
  const response = await api.get(`/fixtures/between/${startDate}/${endDate}`, {
    params: {
      include: 'participants;scores;venue;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
    },
  });
  return response.data.data;
}

export async function fetchSeasonFixtures() {
  const response = await api.get(`/fixtures`, {
    params: {
      include: 'participants;scores;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
      per_page: 50,
    },
  });
  return response.data.data;
}

// ============ SINGLE MATCH DETAIL ============

export async function fetchMatchDetail(fixtureId: number) {
  const response = await api.get(`/fixtures/${fixtureId}`, {
    params: {
      include: 'participants;scores;events;statistics;lineups;venue;state',
    },
  });
  return response.data.data;
}

// ============ LIVE SCORES ============

export async function fetchLiveScores() {
  const response = await api.get(`/livescores/latest`, {
    params: {
      include: 'participants;scores;events;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
    },
  });
  return response.data.data;
}

export async function fetchInplayMatches() {
  const response = await api.get(`/livescores/inplay`, {
    params: {
      include: 'participants;scores;events;statistics;state',
      filters: `fixtureLeagues:${BOTOLA_LEAGUE_ID}`,
    },
  });
  return response.data.data;
}

// ============ PLAYERS ============

export async function fetchPlayersByTeam(teamId: number) {
  const response = await api.get(`/players`, {
    params: {
      include: 'statistics;position;nationality',
      filters: `playerTeams:${teamId}`,
      per_page: 50,
    },
  });
  return response.data.data;
}

export async function fetchPlayer(playerId: number) {
  const response = await api.get(`/players/${playerId}`, {
    params: { include: 'teams;statistics;position;nationality' },
  });
  return response.data.data;
}

export async function searchPlayers(query: string) {
  const response = await api.get(`/players/search/${query}`, {
    params: { include: 'teams;position' },
  });
  return response.data.data;
}

// ============ TOP SCORERS / ASSISTS / CARDS ============

export async function fetchTopScorers() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: {
      include: 'player;participant',
      filters: 'topscorerTypes:208',
    },
  });
  return response.data.data;
}

export async function fetchTopAssists() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: {
      include: 'player;participant',
      filters: 'topscorerTypes:209',
    },
  });
  return response.data.data;
}

export async function fetchTopCards() {
  const response = await api.get(`/topscorers/seasons/${BOTOLA_SEASON_ID}`, {
    params: {
      include: 'player;participant',
      filters: 'topscorerTypes:210',
    },
  });
  return response.data.data;
}

// ============ SQUADS ============

export async function fetchSquad(teamId: number) {
  const response = await api.get(`/squads/teams/${teamId}`, {
    params: { include: 'player' },
  });
  return response.data.data;
}

// ============ TRANSFERS ============

export async function fetchTransfersByTeam(teamId: number) {
  const response = await api.get(`/transfers/teams/${teamId}`, {
    params: { include: 'player' },
  });
  return response.data.data;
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
  const response = await api.get(`/coaches/teams/${teamId}`);
  return response.data.data;
}
