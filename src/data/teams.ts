/**
 * Botola Pro teams (2025-26) + General Botola Go Fan option.
 * SportMonks IDs mapped for all 16 teams.
 * Logo URLs sourced from SportMonks API (image_path field).
 * YEM uses the generic placeholder — SportMonks has no real logo for them.
 */

export interface Team {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  color: string; // for placeholder circle (team color)
  logoUrl?: string; // real logo from SportMonks CDN
}

const SM_CDN = 'https://cdn.sportmonks.com/images/soccer/teams';

export const GENERAL_FAN_ID = 'general-fan';

/**
 * All 16 Botola Pro 2025-26 teams.
 * IDs match SportMonks numeric IDs (as strings) for cross-referencing.
 * logoUrl values verified against SportMonks API /v3/football/teams/seasons/26027.
 */
export const BOTOLA_TEAMS: Team[] = [
  { id: '2846',   name: 'Wydad AC',              shortName: 'WAC',  initials: 'WAC',  color: '#C41E3A', logoUrl: `${SM_CDN}/30/2846.png` },
  { id: '306',    name: 'Raja CA',               shortName: 'RCA',  initials: 'RCA',  color: '#00A651', logoUrl: `${SM_CDN}/18/306.png` },
  { id: '16851',  name: 'FAR Rabat',             shortName: 'FAR',  initials: 'FAR',  color: '#FFD700', logoUrl: `${SM_CDN}/19/16851.png` },
  { id: '6856',   name: 'FUS Rabat',             shortName: 'FUS',  initials: 'FUS',  color: '#1E90FF', logoUrl: `${SM_CDN}/8/6856.png` },
  { id: '9535',   name: 'RS Berkane',            shortName: 'RSB',  initials: 'RSB',  color: '#FF8C00', logoUrl: `${SM_CDN}/31/9535.png` },
  { id: '16850',  name: 'Hassania Agadir',       shortName: 'HUSA', initials: 'HUSA', color: '#FF6347', logoUrl: `${SM_CDN}/18/16850.png` },
  { id: '16853',  name: 'Ittihad Tanger',        shortName: 'IRT',  initials: 'IRT',  color: '#DC143C', logoUrl: `${SM_CDN}/21/16853.png` },
  { id: '16845',  name: 'Difaa El Jadidi',       shortName: 'DIF',  initials: 'DIF',  color: '#20B2AA', logoUrl: `${SM_CDN}/13/16845.png` },
  { id: '16849',  name: 'Olympic Safi',          shortName: 'OCS',  initials: 'OCS',  color: '#228B22', logoUrl: `${SM_CDN}/17/16849.png` },
  { id: '9369',   name: 'Kawkab Marrakech',      shortName: 'KAC',  initials: 'KAC',  color: '#CD853F', logoUrl: `${SM_CDN}/25/9369.png` },
  { id: '16858',  name: 'Maghreb Fes',           shortName: 'MAS',  initials: 'MAS',  color: '#9370DB', logoUrl: `${SM_CDN}/26/16858.png` },
  { id: '16847',  name: 'UTS Rabat',             shortName: 'UTS',  initials: 'UTS',  color: '#4682B4', logoUrl: `${SM_CDN}/15/16847.png` },
  { id: '16937',  name: 'Olympique Dcheira',     shortName: 'OD',   initials: 'OD',   color: '#32CD32', logoUrl: `${SM_CDN}/9/16937.png` },
  { id: '270260', name: 'CODM Meknes',           shortName: 'CODM', initials: 'CODM', color: '#2F4F4F', logoUrl: `${SM_CDN}/20/270260.png` },
  { id: '274759', name: 'Yacoub El Mansour',     shortName: 'YEM',  initials: 'YEM',  color: '#4169E1' },
  { id: '227263', name: 'CR Khemis Zemamra',     shortName: 'CRK',  initials: 'CRK',  color: '#8B008B', logoUrl: `${SM_CDN}/31/227263.png` },
];

export const GENERAL_FAN_TEAM: Team = {
  id: GENERAL_FAN_ID,
  name: 'General Botola Go Fan',
  shortName: 'Botola',
  initials: 'BG',
  color: '#0055FF',
};

export const ALL_TEAMS_FOR_PICKER: Team[] = [GENERAL_FAN_TEAM, ...BOTOLA_TEAMS];
