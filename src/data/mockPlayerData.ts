import type { Team } from './teams';

export type Position = 'Goalkeeper' | 'Defender' | 'Midfielder' | 'Forward';

export interface PlayerStats {
  // Attack
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  penalties: number;
  bigChancesMissed: number;
  // Defence
  cleanSheets: number;
  tackles: number;
  interceptions: number;
  blockedShots: number;
  clearances: number;
  // General
  appearances: number;
  minutesPlayed: number;
  yellowCards: number;
  redCards: number;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  jerseyNumber: number;
  nationality: string;
  team: Team;
  stats: PlayerStats;
  rating: number; // 0-100
  imagePath?: string; // SportMonks player image URL
}
