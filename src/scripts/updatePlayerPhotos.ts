/**
 * updatePlayerPhotos.ts
 *
 * Fetches player photo URLs from SportMonks squads endpoint and updates
 * the Supabase `players` table `photo_url` column.
 *
 * Usage:
 *   npx ts-node src/scripts/updatePlayerPhotos.ts
 *
 * Requires .env with SPORTMONKS_API_TOKEN, SUPABASE_URL, SUPABASE_ANON_KEY.
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const SPORTMONKS_TOKEN = process.env.SPORTMONKS_API_TOKEN!;
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY!;
const SEASON_ID = 26027; // Botola Pro 2025-26

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ALL_TEAM_IDS = [
  2846, 306, 16851, 6856, 9535, 16850, 16853, 16845,
  16849, 9369, 16858, 16847, 16937, 270260, 274759, 227263,
];

interface PlayerPhoto {
  id: number;
  name: string;
  image_path: string | null;
}

async function fetchSquadPhotos(teamId: number): Promise<PlayerPhoto[]> {
  const url = `https://api.sportmonks.com/v3/football/squads/teams/${teamId}?api_token=${SPORTMONKS_TOKEN}&include=player`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`Failed to fetch squad for team ${teamId}: ${res.status}`);
    return [];
  }
  const json = await res.json();
  const entries = json.data || [];
  return entries.map((entry: any) => ({
    id: entry.player?.id || entry.player_id,
    name: entry.player?.display_name || entry.player?.common_name || 'Unknown',
    image_path: entry.player?.image_path || null,
  }));
}

async function main() {
  console.log('=== Updating Player Photos from SportMonks ===\n');

  // Collect all player photos from all 16 teams
  const allPhotos: PlayerPhoto[] = [];

  for (const teamId of ALL_TEAM_IDS) {
    const photos = await fetchSquadPhotos(teamId);
    allPhotos.push(...photos);
    console.log(`Fetched team ${teamId}: ${photos.length} players`);
    // Small delay to respect rate limits
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log(`\nTotal players fetched: ${allPhotos.length}`);
  console.log('Updating Supabase...\n');

  let updated = 0;
  let skipped = 0;

  for (const player of allPhotos) {
    if (!player.image_path) {
      skipped++;
      continue;
    }

    const { error } = await supabase
      .from('players')
      .update({ photo_url: player.image_path })
      .eq('id', player.id);

    if (error) {
      console.error(`Failed to update ${player.name} (${player.id}): ${error.message}`);
    } else {
      updated++;
      console.log(`Updated ${updated}/${allPhotos.length}: ${player.name} - ${player.image_path}`);
    }
  }

  console.log(`\n=== Done ===`);
  console.log(`Updated: ${updated}`);
  console.log(`Skipped (no photo): ${skipped}`);
  console.log(`Total: ${allPhotos.length}`);
}

main().catch(console.error);
