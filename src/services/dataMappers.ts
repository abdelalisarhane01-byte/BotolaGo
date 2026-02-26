/**
 * Data mappers — convert SportMonks API v3 responses to app interfaces.
 *
 * SportMonks type IDs (standings details):
 *   129: Overall Matches Played   130: Overall Won   131: Overall Draw   132: Overall Lost
 *   133: Overall Goals Scored     134: Overall Goals Conceded
 *   179: Goal Difference          187: Overall Points
 *
 * Score descriptions: 'CURRENT' = final score, '1ST_HALF' = halftime
 * State developer_names: 'FT', 'NS' (not started), 'LIVE', 'HT', 'POSTPONED', 'CANCL', etc.
 * Event type_ids: 14=Goal, 15=OwnGoal, 16=Penalty, 17=MissedPenalty, 18=Substitution,
 *                 19=YellowCard, 20=RedCard, 21=YellowRedCard
 * Lineup type_ids: 11=Starting, 12=Bench
 * Position IDs: 24=GK, 25=DEF, 26=MID, 27=FWD
 */

import type { Team } from '../data/teams';
import type { Fixture } from '../data/mockData';
import type { FullStanding } from '../data/mockTableData';
import type {
  MatchDetail,
  MatchEvent,
  MatchStat,
  PlayerLineup,
} from '../data/mockMatchData';
import type { Player, Position, PlayerStats } from '../data/mockPlayerData';
import type { StatLeader } from '../data/mockStatsData';
import { getTeamEnrichment } from './teamLookup';

// ─── Helpers ───────────────────────────────────────────────────────────────

function getDetail(details: any[], typeId: number): number {
  return details?.find((d: any) => d.type_id === typeId)?.value ?? 0;
}

function positionFromId(positionId: number): Position {
  switch (positionId) {
    case 24: return 'Goalkeeper';
    case 25:
    case 148: // Centre Back
    case 154: // Right Back
    case 155: // Left Back
      return 'Defender';
    case 26:
    case 149: // Defensive Midfield
    case 150: // Attacking Midfield
    case 153: // Central Midfield
    case 157: // Left Midfield
    case 158: // Right Midfield
      return 'Midfielder';
    case 27:
    case 151: // Centre Forward
    case 152: // Left Wing
    case 156: // Right Wing
    case 163: // Secondary Striker
      return 'Forward';
    default: return 'Midfielder';
  }
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

function formatFullDate(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

function mapStatus(state: any): 'scheduled' | 'live' | 'finished' {
  if (!state) return 'scheduled';
  const dev = state.developer_name || state.state || '';
  if (dev === 'FT' || dev === 'AET' || dev === 'PEN_FT') return 'finished';
  if (['LIVE', 'HT', '1ST_HALF', '2ND_HALF', 'ET', 'PEN'].includes(dev)) return 'live';
  return 'scheduled';
}

// ─── Team ──────────────────────────────────────────────────────────────────

export function mapTeam(apiTeam: any): Team {
  const enrichment = getTeamEnrichment(apiTeam.id);
  return {
    id: String(apiTeam.id),
    name: apiTeam.name,
    shortName: apiTeam.short_code || enrichment.shortName,
    initials: enrichment.initials,
    color: enrichment.color,
    logoUrl: apiTeam.image_path,
  };
}

// ─── Standings ─────────────────────────────────────────────────────────────

export function mapStanding(apiStanding: any): FullStanding {
  const details = apiStanding.details || [];
  const team = apiStanding.participant
    ? mapTeam(apiStanding.participant)
    : { id: String(apiStanding.participant_id), name: '', ...getTeamEnrichment(apiStanding.participant_id) };

  const movement: 'up' | 'down' | 'same' =
    apiStanding.result === 'up' ? 'up' :
    apiStanding.result === 'down' ? 'down' : 'same';

  return {
    position: apiStanding.position,
    movement,
    team,
    played: getDetail(details, 129),
    won: getDetail(details, 130),
    drawn: getDetail(details, 131),
    lost: getDetail(details, 132),
    goalDifference: getDetail(details, 179),
    points: apiStanding.points ?? getDetail(details, 187),
  };
}

// ─── Fixtures ──────────────────────────────────────────────────────────────

export function mapFixture(apiFixture: any): Fixture {
  const participants = apiFixture.participants || [];
  const homeParticipant = participants.find((p: any) => p.meta?.location === 'home');
  const awayParticipant = participants.find((p: any) => p.meta?.location === 'away');

  const homeTeam = homeParticipant ? mapTeam(homeParticipant) : { id: '0', name: 'TBD', shortName: 'TBD', initials: 'TBD', color: '#666' };
  const awayTeam = awayParticipant ? mapTeam(awayParticipant) : { id: '0', name: 'TBD', shortName: 'TBD', initials: 'TBD', color: '#666' };

  const scores = apiFixture.scores || [];
  const homeScore = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'home');
  const awayScore = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'away');

  const status = mapStatus(apiFixture.state);

  return {
    id: String(apiFixture.id),
    homeTeam,
    awayTeam,
    date: formatDate(apiFixture.starting_at),
    kickoffTime: formatTime(apiFixture.starting_at),
    status,
    homeScore: homeScore?.score?.goals,
    awayScore: awayScore?.score?.goals,
  };
}

// ─── Match Detail ──────────────────────────────────────────────────────────

export function mapMatchDetail(apiFixture: any): MatchDetail {
  const participants = apiFixture.participants || [];
  const homeParticipant = participants.find((p: any) => p.meta?.location === 'home');
  const awayParticipant = participants.find((p: any) => p.meta?.location === 'away');

  const homeTeam = homeParticipant ? mapTeam(homeParticipant) : { id: '0', name: 'TBD', shortName: 'TBD', initials: 'TBD', color: '#666' };
  const awayTeam = awayParticipant ? mapTeam(awayParticipant) : { id: '0', name: 'TBD', shortName: 'TBD', initials: 'TBD', color: '#666' };
  const homeId = homeParticipant?.id;
  const awayId = awayParticipant?.id;

  // Scores
  const scores = apiFixture.scores || [];
  const homeCurrent = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'home');
  const awayCurrent = scores.find((s: any) => s.description === 'CURRENT' && s.score?.participant === 'away');
  const homeHT = scores.find((s: any) => s.description === '1ST_HALF' && s.score?.participant === 'home');
  const awayHT = scores.find((s: any) => s.description === '1ST_HALF' && s.score?.participant === 'away');

  // Events
  const events = (apiFixture.events || [])
    .map((e: any) => mapMatchEvent(e, homeId))
    .filter((e: MatchEvent | null) => e !== null) as MatchEvent[];

  // Statistics
  const stats = mapMatchStatistics(apiFixture.statistics || [], homeId, awayId);

  // Lineups
  const allLineups = apiFixture.lineups || [];
  const homeLineup = allLineups
    .filter((l: any) => l.team_id === homeId && l.type_id === 11)
    .map(mapPlayerLineup);
  const awayLineup = allLineups
    .filter((l: any) => l.team_id === awayId && l.type_id === 11)
    .map(mapPlayerLineup);

  // MOTM: highest rated player from lineups (if ratings exist), otherwise first goal scorer
  const allPlayers = [...homeLineup, ...awayLineup];
  const bestPlayer = allPlayers.length > 0
    ? allPlayers.reduce((best, p) => (p.rating > best.rating ? p : best), allPlayers[0])
    : null;
  const goalScorers = events.filter(e => e.type === 'goal');
  const motmName = bestPlayer && bestPlayer.rating > 0
    ? bestPlayer.name
    : goalScorers.length > 0
      ? goalScorers[0].playerName
      : homeTeam.shortName;
  const motmTeam: 'home' | 'away' = bestPlayer && bestPlayer.rating > 0
    ? (homeLineup.includes(bestPlayer) ? 'home' : 'away')
    : goalScorers.length > 0
      ? goalScorers[0].team
      : 'home';

  return {
    id: String(apiFixture.id),
    homeTeam,
    awayTeam,
    homeScore: homeCurrent?.score?.goals ?? 0,
    awayScore: awayCurrent?.score?.goals ?? 0,
    halfTimeScore: `${homeHT?.score?.goals ?? 0}-${awayHT?.score?.goals ?? 0}`,
    date: formatFullDate(apiFixture.starting_at),
    kickoffTime: formatTime(apiFixture.starting_at),
    stadium: apiFixture.venue?.name ?? 'Unknown Stadium',
    attendance: apiFixture.venue?.capacity ?? 0,
    referee: 'TBD',
    status: mapStatus(apiFixture.state),
    events,
    stats,
    homeLineup,
    awayLineup,
    motm: { name: motmName, team: motmTeam },
  };
}

function mapMatchEvent(apiEvent: any, homeTeamId: number): MatchEvent | null {
  const typeMap: Record<number, MatchEvent['type']> = {
    14: 'goal',
    15: 'goal', // own goal
    16: 'goal', // penalty scored
    18: 'substitution',
    19: 'yellowCard',
    20: 'redCard',
    21: 'redCard', // yellow-red
  };

  const type = typeMap[apiEvent.type_id];
  if (!type) return null;

  return {
    minute: apiEvent.minute ?? 0,
    type,
    playerName: apiEvent.player_name || 'Unknown',
    secondaryPlayerName: apiEvent.related_player_name || undefined,
    team: apiEvent.participant_id === homeTeamId ? 'home' : 'away',
    description: apiEvent.info || apiEvent.addition || undefined,
  };
}

function mapMatchStatistics(apiStats: any[], homeId: number, awayId: number): MatchStat[] {
  // SportMonks returns individual stat entries. Group by type_id, pair home/away.
  const statLabels: Record<number, string> = {
    45: 'Possession',
    42: 'Shots',
    86: 'Shots on Target',
    34: 'Corners',
    56: 'Fouls',
    84: 'Yellow Cards',
    80: 'Passes',
    82: 'Pass Accuracy',
    51: 'Offsides',
    55: 'Free Kicks',
    57: 'Saves',
  };

  const typeIds = Object.keys(statLabels).map(Number);
  const result: MatchStat[] = [];

  for (const typeId of typeIds) {
    const homeStat = apiStats.find((s: any) => s.type_id === typeId && s.participant_id === homeId);
    const awayStat = apiStats.find((s: any) => s.type_id === typeId && s.participant_id === awayId);
    if (homeStat || awayStat) {
      result.push({
        label: statLabels[typeId],
        home: homeStat?.data?.value ?? 0,
        away: awayStat?.data?.value ?? 0,
      });
    }
  }

  return result;
}

function mapPlayerLineup(apiLineup: any): PlayerLineup {
  return {
    jerseyNumber: apiLineup.jersey_number ?? 0,
    name: apiLineup.player_name || 'Unknown',
    position: positionFromId(apiLineup.position_id),
    nationality: '',
    rating: 0,
    imagePath: apiLineup.player?.image_path || undefined,
  };
}

// ─── Players ───────────────────────────────────────────────────────────────

export function mapPlayer(apiPlayer: any, teamOverride?: Team): Player {
  const posId = apiPlayer.position_id || apiPlayer.position?.id || 26;
  const position = positionFromId(posId);

  // Try to find current season stats
  const seasonStats = apiPlayer.statistics?.find((s: any) => s.season_id === 26027);
  const jerseyNumber = seasonStats?.jersey_number ?? apiPlayer.jersey_number ?? 0;

  // Build team from the teams relation or override
  let team: Team;
  if (teamOverride) {
    team = teamOverride;
  } else if (apiPlayer.teams && apiPlayer.teams.length > 0) {
    const teamId = apiPlayer.teams[0].team_id;
    const enrichment = getTeamEnrichment(teamId);
    team = {
      id: String(teamId),
      name: '',
      shortName: enrichment.shortName,
      initials: enrichment.initials,
      color: enrichment.color,
    };
  } else {
    team = { id: '0', name: 'Unknown', shortName: '???', initials: '???', color: '#666' };
  }

  const emptyStats: PlayerStats = {
    goals: 0, assists: 0, shots: 0, shotsOnTarget: 0, penalties: 0,
    bigChancesMissed: 0, cleanSheets: 0, tackles: 0, interceptions: 0,
    blockedShots: 0, clearances: 0, appearances: 0, minutesPlayed: 0,
    yellowCards: 0, redCards: 0,
  };

  return {
    id: String(apiPlayer.id),
    firstName: apiPlayer.firstname || apiPlayer.common_name?.split(' ')[0] || '',
    lastName: apiPlayer.lastname || apiPlayer.common_name?.split(' ').slice(1).join(' ') || '',
    position,
    jerseyNumber,
    nationality: apiPlayer.nationality?.name || apiPlayer.country?.name || '',
    team,
    stats: emptyStats,
    rating: 0,
    imagePath: apiPlayer.image_path || undefined,
  };
}

// ─── Squad Players ─────────────────────────────────────────────────────────

export function mapSquadPlayer(apiSquadEntry: any, teamId: number): Player {
  const player = apiSquadEntry.player || {};
  const posId = apiSquadEntry.position_id || apiSquadEntry.detailed_position_id || player.position_id || 26;
  const position = positionFromId(posId);
  const enrichment = getTeamEnrichment(teamId);

  const team: Team = {
    id: String(teamId),
    name: enrichment.shortName,
    shortName: enrichment.shortName,
    initials: enrichment.initials,
    color: enrichment.color,
    logoUrl: player.team?.image_path,
  };

  const emptyStats: PlayerStats = {
    goals: 0, assists: 0, shots: 0, shotsOnTarget: 0, penalties: 0,
    bigChancesMissed: 0, cleanSheets: 0, tackles: 0, interceptions: 0,
    blockedShots: 0, clearances: 0, appearances: 0, minutesPlayed: 0,
    yellowCards: 0, redCards: 0,
  };

  return {
    id: String(player.id || apiSquadEntry.player_id),
    firstName: player.firstname || player.display_name?.split(' ')[0] || '',
    lastName: player.lastname || player.display_name?.split(' ').slice(1).join(' ') || '',
    position,
    jerseyNumber: apiSquadEntry.jersey_number ?? 0,
    nationality: player.nationality?.name || player.country?.name || '',
    team,
    stats: emptyStats,
    rating: 0,
    imagePath: player.image_path || undefined,
  };
}

// ─── Top Scorers ───────────────────────────────────────────────────────────

export function mapTopScorer(apiScorer: any): StatLeader {
  const player = apiScorer.player;
  const participant = apiScorer.participant;

  let team: Team;
  if (participant) {
    team = mapTeam(participant);
  } else {
    const enrichment = getTeamEnrichment(apiScorer.participant_id);
    team = {
      id: String(apiScorer.participant_id),
      name: '',
      shortName: enrichment.shortName,
      initials: enrichment.initials,
      color: enrichment.color,
    };
  }

  return {
    playerId: String(apiScorer.player_id),
    playerName: player?.display_name || player?.common_name || 'Unknown',
    team,
    value: apiScorer.total ?? 0,
    imagePath: player?.image_path || undefined,
  };
}

// ─── Transfers ─────────────────────────────────────────────────────────────

export function mapTransfer(apiTransfer: any, clubTeam: Team): {
  id: string;
  playerName: string;
  type: 'In' | 'Out' | 'Loan In' | 'Loan Out';
  fromTeam: Team | null;
  toTeam: Team | null;
  club: Team;
} {
  const typeMap: Record<number, 'In' | 'Out' | 'Loan In' | 'Loan Out'> = {
    218: apiTransfer.to_team_id === Number(clubTeam.id) ? 'Loan In' : 'Loan Out',
    219: apiTransfer.to_team_id === Number(clubTeam.id) ? 'In' : 'Out',
    220: apiTransfer.to_team_id === Number(clubTeam.id) ? 'In' : 'Out',
  };

  const playerName = apiTransfer.player?.display_name
    || apiTransfer.player?.common_name
    || apiTransfer.player_name
    || 'Unknown Player';

  const fromTeam = apiTransfer.from_team_id
    ? { id: String(apiTransfer.from_team_id), name: '', ...getTeamEnrichment(apiTransfer.from_team_id) }
    : null;
  const toTeam = apiTransfer.to_team_id
    ? { id: String(apiTransfer.to_team_id), name: '', ...getTeamEnrichment(apiTransfer.to_team_id) }
    : null;

  return {
    id: String(apiTransfer.id),
    playerName,
    type: typeMap[apiTransfer.type_id] ?? 'In',
    fromTeam,
    toTeam,
    club: clubTeam,
  };
}

// ─── Events → Commentary Timeline ─────────────────────────────────────────

import type { CommentaryEntry } from '../data/mockMatchData';

export function buildCommentaryFromEvents(
  events: MatchEvent[],
  homeTeam: string,
  awayTeam: string,
  status: string,
): CommentaryEntry[] {
  const entries: CommentaryEntry[] = [];

  // Kick off
  entries.push({ minute: 0, text: 'Kick Off! The match is underway.', type: 'kickoff' });

  // Sort events by minute
  const sorted = [...events].sort((a, b) => a.minute - b.minute);

  for (const e of sorted) {
    const teamName = e.team === 'home' ? homeTeam : awayTeam;

    switch (e.type) {
      case 'goal':
        entries.push({
          minute: e.minute,
          text: `GOAL! ${e.playerName} scores for ${teamName}!${e.secondaryPlayerName ? ` Assisted by ${e.secondaryPlayerName}.` : ''}`,
          type: 'goal',
        });
        break;
      case 'yellowCard':
        entries.push({
          minute: e.minute,
          text: `Yellow card shown to ${e.playerName} (${teamName}).`,
          type: 'card',
        });
        break;
      case 'redCard':
        entries.push({
          minute: e.minute,
          text: `Red card! ${e.playerName} (${teamName}) is sent off.`,
          type: 'card',
        });
        break;
      case 'substitution':
        entries.push({
          minute: e.minute,
          text: `Substitution for ${teamName}: ${e.secondaryPlayerName || '?'} comes on for ${e.playerName}.`,
          type: 'substitution',
        });
        break;
    }
  }

  // Half time
  entries.push({ minute: 'HT', text: 'Half Time.', type: 'halftime' });

  // Full time if finished
  if (status === 'finished') {
    entries.push({ minute: 'FT', text: 'Full Time! The match has ended.', type: 'fulltime' });
  }

  // Sort: special entries by their position, regular by minute descending (most recent first)
  return entries.sort((a, b) => {
    const aMin = typeof a.minute === 'number' ? a.minute : a.minute === 'FT' ? 999 : a.minute === 'HT' ? 45.5 : 0;
    const bMin = typeof b.minute === 'number' ? b.minute : b.minute === 'FT' ? 999 : b.minute === 'HT' ? 45.5 : 0;
    return (bMin as number) - (aMin as number);
  });
}
