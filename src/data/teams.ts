/**
 * Botola Pro teams (2025-26) + General Botola Go Fan option.
 * SportMonks IDs mapped for all 16 teams.
 * Logos are fetched from SportMonks API at runtime via mapTeam().
 */

export interface Team {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  color: string; // for placeholder circle (team color)
  logoUrl?: string; // real logo from SportMonks API
}

export const GENERAL_FAN_ID = 'general-fan';

/**
 * All 16 Botola Pro 2025-26 teams.
 * IDs match SportMonks numeric IDs (as strings) for cross-referencing.
 */
export const BOTOLA_TEAMS: Team[] = [
  { id: '2846',   name: 'Wydad AC',              shortName: 'WAC',  initials: 'WAC',  color: '#C41E3A' },
  { id: '306',    name: 'Raja CA',               shortName: 'RCA',  initials: 'RCA',  color: '#00A651' },
  { id: '16851',  name: 'FAR Rabat',             shortName: 'FAR',  initials: 'FAR',  color: '#FFD700' },
  { id: '6856',   name: 'FUS Rabat',             shortName: 'FUS',  initials: 'FUS',  color: '#1E90FF' },
  { id: '9535',   name: 'RS Berkane',            shortName: 'RSB',  initials: 'RSB',  color: '#FF8C00' },
  { id: '16850',  name: 'Hassania Agadir',       shortName: 'HUSA', initials: 'HUSA', color: '#FF6347' },
  { id: '16853',  name: 'Ittihad Tanger',        shortName: 'IRT',  initials: 'IRT',  color: '#DC143C' },
  { id: '16845',  name: 'Difaa El Jadidi',       shortName: 'DIF',  initials: 'DIF',  color: '#20B2AA' },
  { id: '16849',  name: 'Olympic Safi',          shortName: 'OCS',  initials: 'OCS',  color: '#228B22' },
  { id: '9369',   name: 'Kawkab Marrakech',      shortName: 'KAC',  initials: 'KAC',  color: '#CD853F' },
  { id: '16858',  name: 'Maghreb Fes',           shortName: 'MAS',  initials: 'MAS',  color: '#9370DB' },
  { id: '16847',  name: 'UTS Rabat',             shortName: 'UTS',  initials: 'UTS',  color: '#4682B4' },
  { id: '16937',  name: 'Olympique Dcheira',     shortName: 'OD',   initials: 'OD',   color: '#32CD32' },
  { id: '270260', name: 'CODM Meknes',           shortName: 'CODM', initials: 'CODM', color: '#2F4F4F' },
  { id: '274759', name: 'Yacoub El Mansour',     shortName: 'YEM',  initials: 'YEM',  color: '#4169E1' },
  { id: '227263', name: 'CR Khemis Zemamra',     shortName: 'CRK',  initials: 'CRK',  color: '#8B008B' },
];

export const GENERAL_FAN_TEAM: Team = {
  id: GENERAL_FAN_ID,
  name: 'General Botola Go Fan',
  shortName: 'Botola',
  initials: 'BG',
  color: '#003399',
};

export const ALL_TEAMS_FOR_PICKER: Team[] = [GENERAL_FAN_TEAM, ...BOTOLA_TEAMS];
