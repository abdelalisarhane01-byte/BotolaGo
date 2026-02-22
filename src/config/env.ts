import {
  SPORTMONKS_API_TOKEN as _SPORTMONKS_API_TOKEN,
  SUPABASE_URL as _SUPABASE_URL,
  SUPABASE_ANON_KEY as _SUPABASE_ANON_KEY,
} from '@env';

export const SPORTMONKS_API_TOKEN = _SPORTMONKS_API_TOKEN;
export const SPORTMONKS_BASE_URL = 'https://api.sportmonks.com/v3/football';

export const SUPABASE_URL = _SUPABASE_URL;
export const SUPABASE_ANON_KEY = _SUPABASE_ANON_KEY;

// Botola Pro league and current season (discovered via API)
export const BOTOLA_LEAGUE_ID = 860;
export const BOTOLA_SEASON_ID = 26027; // 2025/2026
export const BOTOLA_SEASON_LABEL = '2025-26';
export const BOTOLA_LEAGUE_LABEL = 'Botola Pro';
