/**
 * Map team_id (SportMonks) to team logo URL.
 *
 * SportMonks does not provide jersey images for Botola Pro teams,
 * so we use team logos as the visual inside a shirt-shaped View.
 * URLs verified against SportMonks API /v3/football/teams/seasons/26027.
 */

const SM_CDN = 'https://cdn.sportmonks.com/images/soccer/teams';

export const TEAM_JERSEYS: Record<number, string> = {
  2846:   `${SM_CDN}/30/2846.png`,   // Wydad AC
  306:    `${SM_CDN}/18/306.png`,     // Raja CA
  16851:  `${SM_CDN}/19/16851.png`,   // FAR Rabat
  6856:   `${SM_CDN}/8/6856.png`,     // FUS Rabat
  9535:   `${SM_CDN}/31/9535.png`,    // RS Berkane
  16850:  `${SM_CDN}/18/16850.png`,   // Hassania Agadir
  16853:  `${SM_CDN}/21/16853.png`,   // Ittihad Tanger
  16845:  `${SM_CDN}/13/16845.png`,   // Difaa El Jadidi
  16849:  `${SM_CDN}/17/16849.png`,   // Olympic Safi
  9369:   `${SM_CDN}/25/9369.png`,    // Kawkab Marrakech
  16858:  `${SM_CDN}/26/16858.png`,   // Maghreb Fes
  16847:  `${SM_CDN}/15/16847.png`,   // UTS Rabat
  16937:  `${SM_CDN}/9/16937.png`,    // Olympique Dcheira
  270260: `${SM_CDN}/20/270260.png`,  // CODM Meknes
  // 274759: YEM — no logo on SportMonks, falls back to initials
  227263: `${SM_CDN}/31/227263.png`,  // CR Khemis Zemamra
};
