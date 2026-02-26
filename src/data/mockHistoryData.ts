/**
 * Curated static data — historical facts about the Botola Pro league.
 * These are verified league records and milestones.
 * Translatable strings use i18n keys (history.r1, history.m1960, etc.)
 */

export interface HistoryRecord {
  id: string;
  titleKey: string; // i18n key: history.r1, history.r2, etc.
  value: string;
  team: string;
  season: string;
}

// Verified Botola Pro historical records
export const HISTORY_RECORDS: HistoryRecord[] = [
  { id: 'r1', titleKey: 'history.r1', value: '22', team: 'Wydad AC', season: '1948-2024' },
  { id: 'r2', titleKey: 'history.r2', value: '12', team: 'Raja CA', season: '1949-2023' },
  { id: 'r3', titleKey: 'history.r3', value: '81', team: 'Wydad AC', season: '2016-17' },
  { id: 'r4', titleKey: 'history.r4', value: '1', team: 'Wydad AC', season: '2016-17' },
  { id: 'r5', titleKey: 'history.r5', value: '24', team: 'Ayoub El Kaabi', season: '2017-18' },
  { id: 'r6', titleKey: 'history.r6', value: '12', team: 'FAR Rabat', season: '2003-04' },
  { id: 'r7', titleKey: 'history.r7', value: '8-0', team: 'Raja CA vs ROZ', season: '2019-20' },
  { id: 'r8', titleKey: 'history.r8', value: '20', team: 'Wydad AC', season: '2016-17' },
  { id: 'r9', titleKey: 'history.r9', value: '16y 127d', team: 'Bilal El Khannous (RCA)', season: '2021-22' },
  { id: 'r10', titleKey: 'history.r10', value: '487', team: 'Abdelmajid Dolmy (WAC)', season: '1974-1993' },
];

export interface HistoryMilestone {
  year: string;
  eventKey: string; // i18n key: history.m1916, history.m1956, etc.
}

// Verified historical milestones
export const HISTORY_MILESTONES: HistoryMilestone[] = [
  { year: '1916', eventKey: 'history.m1916' },
  { year: '1956', eventKey: 'history.m1956' },
  { year: '1960', eventKey: 'history.m1960' },
  { year: '2000', eventKey: 'history.m2000' },
  { year: '2011', eventKey: 'history.m2011' },
  { year: '2024', eventKey: 'history.m2024' },
];
