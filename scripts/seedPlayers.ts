/**
 * seedPlayers.ts — Seed Botola Pro players from SportMonks into Supabase
 *
 * Usage:  npx tsx scripts/seedPlayers.ts
 *
 * This is a standalone Node script — no React Native deps.
 */
import 'dotenv/config';
import axios from 'axios';
import { createClient } from '@supabase/supabase-js';

// ─── Config from .env ──────────────────────────────────────────────────────

const SPORTMONKS_TOKEN = process.env.SPORTMONKS_API_TOKEN;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

if (!SPORTMONKS_TOKEN || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing env vars. Ensure .env has SPORTMONKS_API_TOKEN, SUPABASE_URL, SUPABASE_ANON_KEY');
  process.exit(1);
}

const api = axios.create({
  baseURL: 'https://api.sportmonks.com/v3/football',
  params: { api_token: SPORTMONKS_TOKEN },
});

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ─── Botola Pro 2025-26 teams (SportMonks IDs) ────────────────────────────

const TEAMS = [
  { id: 2846,   name: 'Wydad AC',              shortName: 'WAC'  },
  { id: 306,    name: 'Raja CA',               shortName: 'RCA'  },
  { id: 16851,  name: 'FAR Rabat',             shortName: 'FAR'  },
  { id: 6856,   name: 'FUS Rabat',             shortName: 'FUS'  },
  { id: 9535,   name: 'RS Berkane',            shortName: 'RSB'  },
  { id: 16850,  name: 'Hassania Agadir',       shortName: 'HUSA' },
  { id: 16853,  name: 'Ittihad Tanger',        shortName: 'IRT'  },
  { id: 16845,  name: 'Difaa El Jadidi',       shortName: 'DIF'  },
  { id: 16849,  name: 'Olympic Safi',          shortName: 'OCS'  },
  { id: 9369,   name: 'Kawkab Marrakech',      shortName: 'KAC'  },
  { id: 16858,  name: 'Maghreb Fes',           shortName: 'MAS'  },
  { id: 16847,  name: 'UTS Rabat',             shortName: 'UTS'  },
  { id: 16937,  name: 'Olympique Dcheira',     shortName: 'OD'   },
  { id: 270260, name: 'CODM Meknes',           shortName: 'CODM' },
  { id: 274759, name: 'Yacoub El Mansour',     shortName: 'YEM'  },
  { id: 227263, name: 'CR Khemis Zemamra',     shortName: 'CRK'  },
];

// ─── Position mapping (SportMonks position_id → fantasy position) ─────────

function positionFromId(posId: number): string {
  switch (posId) {
    case 24: return 'Goalkeeper';
    case 25:
    case 148: // Centre Back
    case 154: // Right Back
    case 155: // Left Back
      return 'Defender';
    case 26:
    case 149: // Defensive Midfield
    case 150: // Attacking Midfield
    case 153: // Central Midfield
    case 157: // Left Midfield
    case 158: // Right Midfield
      return 'Midfielder';
    case 27:
    case 151: // Centre Forward
    case 152: // Left Wing
    case 156: // Right Wing
    case 163: // Secondary Striker
      return 'Forward';
    default: return 'Midfielder';
  }
}

function toFantasyPos(position: string): 'GKP' | 'DEF' | 'MID' | 'FWD' {
  switch (position) {
    case 'Goalkeeper': return 'GKP';
    case 'Defender': return 'DEF';
    case 'Midfielder': return 'MID';
    case 'Forward': return 'FWD';
    default: return 'MID';
  }
}

// ─── Fantasy price calculation ─────────────────────────────────────────────

function calculateFantasyPrice(fantasyPos: string, rating: number): number {
  // If no rating data, use full random spread so prices cover the whole range
  const factor = rating > 0 ? rating / 100 : Math.random();

  let price: number;
  switch (fantasyPos) {
    case 'GKP':
      price = 4.0 + factor * 2.0;   // range 4.0 - 6.0M
      break;
    case 'DEF':
      price = 4.0 + factor * 2.5;   // range 4.0 - 6.5M
      break;
    case 'MID':
      price = 5.0 + factor * 3.0;   // range 5.0 - 8.0M
      break;
    case 'FWD':
      price = 5.5 + factor * 4.5;   // range 5.5 - 10.0M
      break;
    default:
      price = 5.0 + factor * 3.0;
  }

  // Round to nearest 0.5M
  return Math.round(price * 2) / 2;
}

// ─── Seed teams table (FK constraint) ──────────────────────────────────────

async function seedTeams() {
  console.log('Checking teams table...');
  const { count } = await supabase.from('teams').select('id', { count: 'exact', head: true });

  if (count && count >= 16) {
    console.log(`  Teams table already has ${count} rows — skipping.`);
    return;
  }

  console.log('  Seeding teams...');
  const teamRows = TEAMS.map((t) => ({
    id: t.id,
    name: t.name,
    short_name: t.shortName,
  }));

  const { error } = await supabase.from('teams').upsert(teamRows, { onConflict: 'id' });
  if (error) {
    console.error('  Failed to seed teams:', error.message);
    throw error;
  }
  console.log(`  Seeded ${teamRows.length} teams.`);
}

// ─── Fetch squad for one team ──────────────────────────────────────────────

async function fetchSquad(teamId: number): Promise<any[]> {
  try {
    const response = await api.get(`/squads/teams/${teamId}`, {
      params: { include: 'player' },
    });
    return response.data.data || [];
  } catch (err: any) {
    console.warn(`  Failed to fetch squad for team ${teamId}:`, err?.response?.status || err.message);
    return [];
  }
}

// ─── Main seed function ────────────────────────────────────────────────────

async function main() {
  console.log('=== Botola Go Player Seeder ===\n');

  // 1. Ensure teams exist
  await seedTeams();

  // 2. Fetch squads for all 16 teams
  let totalPlayers = 0;

  for (const team of TEAMS) {
    console.log(`\nFetching squad: ${team.name} (${team.id})...`);
    const squadEntries = await fetchSquad(team.id);

    if (squadEntries.length === 0) {
      console.log(`  No players found for ${team.shortName}.`);
      continue;
    }

    const playerRows = squadEntries.map((entry: any) => {
      const player = entry.player || {};
      const posId = entry.position_id || entry.detailed_position_id || player.position_id || 26;
      const position = positionFromId(posId);
      const fantasyPos = toFantasyPos(position);
      const rating = 0; // no live rating from squad endpoint
      const fantasyPrice = calculateFantasyPrice(fantasyPos, rating);

      return {
        id: player.id || entry.player_id,
        name: player.display_name || player.common_name || `${player.firstname || ''} ${player.lastname || ''}`.trim(),
        firstname: player.firstname || null,
        lastname: player.lastname || null,
        team_id: team.id,
        position,
        number: entry.jersey_number ?? null,
        nationality: player.nationality?.name || player.country?.name || null,
        photo_url: player.image_path || null,
        rating: rating,
        fantasy_price: fantasyPrice,
      };
    }).filter((p: any) => p.id); // skip entries without a player ID

    if (playerRows.length === 0) {
      console.log(`  No valid players for ${team.shortName}.`);
      continue;
    }

    const { error } = await supabase
      .from('players')
      .upsert(playerRows, { onConflict: 'id' });

    if (error) {
      console.error(`  Error upserting ${team.shortName}:`, error.message);
    } else {
      console.log(`  Upserted ${playerRows.length} players for ${team.shortName}.`);
      totalPlayers += playerRows.length;
    }

    // Small delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`\n=== Done! Total players seeded: ${totalPlayers} ===`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
