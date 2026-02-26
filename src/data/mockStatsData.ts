import type { Team } from './teams';

/* ─── Top Scorers / Assists / Clean Sheets ─── */

export interface StatLeader {
  playerId: string;
  playerName: string;
  team: Team;
  value: number;
  imagePath?: string;
}

/* ─── Man of the Match ─── */

export interface MOTMAward {
  id: string;
  matchweek: number;
  homeTeam: Team;
  awayTeam: Team;
  homeScore: number;
  awayScore: number;
  playerName: string;
  playerId: string;
  team: Team;
}

/* ─── Transfers ─── */

export type TransferType = 'In' | 'Out' | 'Loan In' | 'Loan Out' | 'Loan Recall' | 'Free Agent';

export interface Transfer {
  id: string;
  playerName: string;
  type: TransferType;
  fromTeam: Team | null;
  toTeam: Team | null;
  club: Team;
}

