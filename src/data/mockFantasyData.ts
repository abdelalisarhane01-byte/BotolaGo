import type { Team } from './teams';

/* ─── Fantasy Players ─── */

export type FantasyPosition = 'GKP' | 'DEF' | 'MID' | 'FWD';

export interface FantasyPlayer {
  id: string;
  firstName: string;
  lastName: string;
  position: FantasyPosition;
  team: Team;
  price: number;        // in millions (e.g. 8.5)
  totalPoints: number;
  gwPoints: number;     // gameweek points
  selected: number;     // % ownership
  rating: number;       // 0-100
  imagePath?: string;   // SportMonks player photo URL
  jerseyNumber?: number;
}

/* ─── Fixture Difficulty Rating ─── */

export type Difficulty = 1 | 2 | 3 | 4 | 5;
// 1 = very easy (green), 2 = easy, 3 = medium (gray), 4 = hard (red), 5 = very hard (dark red)

export interface FDREntry {
  opponent: string;   // short name
  home: boolean;
  difficulty: Difficulty;
}

export interface FDRRow {
  team: Team;
  fixtures: FDREntry[];  // next 6 gameweeks
}
