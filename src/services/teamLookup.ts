/**
 * Team enrichment lookup — maps SportMonks numeric team IDs
 * to app-specific fields the API doesn't provide.
 *
 * Discovered via: fetchTeams() → 16 Botola Pro 2025/26 teams.
 */

interface TeamEnrichment {
  shortName: string;
  initials: string;
  color: string;
}

const TEAM_LOOKUP: Record<number, TeamEnrichment> = {
  2846:   { shortName: 'WAC',  initials: 'WAC',  color: '#C41E3A' },   // Wydad AC
  306:    { shortName: 'RCA',  initials: 'RCA',  color: '#00A651' },   // Raja CA
  16851:  { shortName: 'FAR',  initials: 'FAR',  color: '#FFD700' },   // FAR Rabat
  6856:   { shortName: 'FUS',  initials: 'FUS',  color: '#1E90FF' },   // FUS Rabat
  9535:   { shortName: 'RSB',  initials: 'RSB',  color: '#8B4513' },   // RS Berkane
  16850:  { shortName: 'HUSA', initials: 'HUSA', color: '#FF6347' },   // Hassania Agadir
  16853:  { shortName: 'IRT',  initials: 'IRT',  color: '#DC143C' },   // Ittihad Tanger
  16845:  { shortName: 'DIF',  initials: 'DIF',  color: '#20B2AA' },   // Difaa El Jadida
  16849:  { shortName: 'OCS',  initials: 'OCS',  color: '#228B22' },   // Olympic Safi
  9369:   { shortName: 'KAC',  initials: 'KAC',  color: '#CD853F' },   // Kawkab Marrakech
  16858:  { shortName: 'MAS',  initials: 'MAS',  color: '#9370DB' },   // Maghreb Fes
  16847:  { shortName: 'UTS',  initials: 'UTS',  color: '#4682B4' },   // UTS Rabat
  16937:  { shortName: 'OD',   initials: 'OD',   color: '#32CD32' },   // Olympique Dcheira
  270260: { shortName: 'CODM', initials: 'CODM', color: '#2F4F4F' },   // CODM Meknes
  274759: { shortName: 'YEM',  initials: 'YEM',  color: '#4169E1' },   // Yacoub El Mansour
  227263: { shortName: 'CRK',  initials: 'CRK',  color: '#8B008B' },   // CR Khemis Zemamra
};

const FALLBACK: TeamEnrichment = {
  shortName: '???',
  initials: '???',
  color: '#666666',
};

export function getTeamEnrichment(sportmonksId: number): TeamEnrichment {
  return TEAM_LOOKUP[sportmonksId] ?? FALLBACK;
}
