import type { Team } from './teams';

// --- Article types ---

export interface Article {
  id: number;
  title: string;
  subtitle?: string;
  category: string;
  imageColor: string;
  imageUrl?: string;
  publishedAt: string;
  content?: string;
}

// --- Fixture types ---

export interface Fixture {
  id: string;
  homeTeam: Team;
  awayTeam: Team;
  date: string;
  kickoffTime: string;
  status: 'scheduled' | 'live' | 'finished';
  homeScore?: number;
  awayScore?: number;
}

// --- Standings types ---

export interface Standing {
  position: number;
  movement: 'up' | 'down' | 'same';
  team: Team;
  played: number;
  goalDifference: number;
  points: number;
}

// --- Video types ---

export interface Video {
  id: string;
  title: string;
  duration: string;
  thumbnailColor: string;
  category: string;
}
