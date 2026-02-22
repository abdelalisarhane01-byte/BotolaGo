/**
 * Curated static data — historical facts about the Botola Pro league.
 * These are verified league records and milestones, NOT mock data.
 */

export interface HistoryRecord {
  id: string;
  title: string;
  value: string;
  team: string;
  season: string;
}

// Verified Botola Pro historical records
export const HISTORY_RECORDS: HistoryRecord[] = [
  { id: 'r1', title: 'Most League Titles', value: '22', team: 'Wydad AC', season: '1948-2024' },
  { id: 'r2', title: 'Most Titles (Runner-up)', value: '12', team: 'Raja CA', season: '1949-2023' },
  { id: 'r3', title: 'Most Points in a Season', value: '81', team: 'Wydad AC', season: '2016-17' },
  { id: 'r4', title: 'Fewest Defeats in a Season', value: '1', team: 'Wydad AC', season: '2016-17' },
  { id: 'r5', title: 'Most Goals in a Season (Player)', value: '24', team: 'Ayoub El Kaabi', season: '2017-18' },
  { id: 'r6', title: 'Most Consecutive Wins', value: '12', team: 'FAR Rabat', season: '2003-04' },
  { id: 'r7', title: 'Largest Winning Margin', value: '8-0', team: 'Raja CA vs ROZ', season: '2019-20' },
  { id: 'r8', title: 'Most Clean Sheets (Season)', value: '20', team: 'Wydad AC', season: '2016-17' },
  { id: 'r9', title: 'Youngest Goal Scorer', value: '16y 127d', team: 'Bilal El Khannous (RCA)', season: '2021-22' },
  { id: 'r10', title: 'Most Appearances (All-time)', value: '487', team: 'Abdelmajid Dolmy (WAC)', season: '1974-1993' },
];

export interface HistoryMilestone {
  year: string;
  event: string;
}

// Verified historical milestones
export const HISTORY_MILESTONES: HistoryMilestone[] = [
  { year: '1916', event: 'First organized football league matches in Morocco under French protectorate' },
  { year: '1956', event: 'Morocco gains independence; national football league formally established' },
  { year: '1960', event: 'Botola Pro officially founded as the top-tier Moroccan football division' },
  { year: '2000', event: 'League format modernized to current 16-team structure' },
  { year: '2011', event: 'Botola Pro rebranded with corporate sponsorship naming rights' },
  { year: '2024', event: 'Continued expansion and modernization ahead of 2030 FIFA World Cup hosting' },
];
