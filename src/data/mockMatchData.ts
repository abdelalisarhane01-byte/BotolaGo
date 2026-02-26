import type { Team } from './teams';

// --- Match Events ---

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'assist' | 'yellowCard' | 'redCard' | 'substitution' | 'halfTime' | 'fullTime';
  playerName: string;
  secondaryPlayerName?: string;
  team: 'home' | 'away';
  description?: string;
}

export interface MatchStat {
  label: string;
  home: number;
  away: number;
}

export interface PlayerLineup {
  jerseyNumber: number;
  name: string;
  position: 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward';
  nationality: string;
  rating: number; // 0-100
  imagePath?: string;
  isCaptain?: boolean;
  substitutedOut?: number;
  substitutedIn?: number;
  yellowCard?: boolean;
  redCard?: boolean;
}

export interface MatchDetail {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  halfTimeScore: string;
  date: string;
  kickoffTime: string;
  stadium: string;
  attendance: number;
  referee: string;
  status: 'finished' | 'live' | 'scheduled';
  events: MatchEvent[];
  stats: MatchStat[];
  homeLineup: PlayerLineup[];
  awayLineup: PlayerLineup[];
  motm: { name: string; team: 'home' | 'away' };
}

export interface CommentaryEntry {
  minute: number | string;
  text: string;
  type: 'comment' | 'goal' | 'card' | 'substitution' | 'kickoff' | 'halftime' | 'fulltime';
}
