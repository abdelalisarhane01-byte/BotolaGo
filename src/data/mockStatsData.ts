import type { Team } from './teams';

/* ─── Top Scorers / Assists / Clean Sheets ─── */

export interface StatLeader {
  playerId: string;
  playerName: string;
  team: Team;
  value: number;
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

/* ─── Quizzes ─── */

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
}

// Curated static quiz data — factual knowledge about Botola Pro
export const QUIZZES: Quiz[] = [
  {
    id: 'quiz1',
    title: 'Botola Pro Knowledge',
    description: 'Test your knowledge of the Botola Pro League!',
    questions: [
      { id: 'q1', question: 'Which team has won the most Botola Pro titles?', options: ['Wydad AC', 'Raja CA', 'FAR Rabat', 'RS Berkane'], correctIndex: 0 },
      { id: 'q2', question: 'How many teams compete in Botola Pro?', options: ['14', '16', '18', '20'], correctIndex: 1 },
      { id: 'q3', question: 'What city are both Wydad and Raja based in?', options: ['Rabat', 'Fes', 'Casablanca', 'Tangier'], correctIndex: 2 },
      { id: 'q4', question: 'Which stadium is the largest in Morocco?', options: ['Stade Mohammed V', 'Complexe Moulay Abdallah', 'Stade de Marrakech', 'Grand Stade de Tanger'], correctIndex: 1 },
      { id: 'q5', question: 'In what year was the Botola Pro first established?', options: ['1956', '1960', '1970', '1916'], correctIndex: 1 },
      { id: 'q6', question: 'Which team is known as "The Eagles"?', options: ['FUS Rabat', 'FAR Rabat', 'Raja CA', 'RS Berkane'], correctIndex: 1 },
      { id: 'q7', question: 'What color kit does Wydad AC primarily wear?', options: ['Green', 'Blue', 'Red & White', 'Yellow'], correctIndex: 2 },
      { id: 'q8', question: 'Which city is HUSA based in?', options: ['Agadir', 'Oujda', 'Kenitra', 'Meknes'], correctIndex: 0 },
      { id: 'q9', question: 'What is the derby between Wydad and Raja called?', options: ['El Clasico', 'The Casablanca Derby', 'Le Grand Derby', 'The Royal Derby'], correctIndex: 1 },
      { id: 'q10', question: 'How many points for a win in Botola Pro?', options: ['1', '2', '3', '4'], correctIndex: 2 },
    ],
  },
];
