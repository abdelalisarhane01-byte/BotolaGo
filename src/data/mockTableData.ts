import type { Team } from './teams';

export interface FullStanding {
  position: number;
  movement: 'up' | 'down' | 'same';
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDifference: number;
  points: number;
}
