// Supabase Edge Function: process-gameweek
// ==========================================
// Self-contained Deno edge function that runs the fantasy scoring engine.
// Can be triggered by Supabase CRON or manual webhook POST/GET.
//
// Environment variables required:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SPORTMONKS_TOKEN
//
// Returns: { gameweek, teamsProcessed, matchesScored }

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// ──────────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────────

const SPORTMONKS_BASE_URL = "https://api.sportmonks.com/v3/football";
const LEAGUE_ID = 860;
const SEASON_ID = 26027;

// SportMonks position type IDs mapped to fantasy positions
const POSITION_MAP: Record<number, Position> = {
  24: "GK",
  25: "DEF", 148: "DEF", 154: "DEF", 155: "DEF",
  26: "MID", 149: "MID", 150: "MID", 153: "MID", 157: "MID", 158: "MID",
  27: "FWD", 151: "FWD", 152: "FWD", 156: "FWD", 163: "FWD",
};

// SportMonks event type IDs
const EVENT_TYPES = {
  GOAL: 14,
  OWN_GOAL: 15,
  PENALTY_GOAL: 16,
  MISSED_PENALTY: 17,
  YELLOW_CARD: 19,
  RED_CARD: 20,
  YELLOW_RED: 21,
} as const;

// SportMonks lineup type IDs
const LINEUP_TYPES = {
  STARTING: 11,
  BENCH: 12,
} as const;

// Finished fixture state short names from SportMonks
const FINISHED_STATES = ["FT", "AET", "FT_PEN"];

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

type Position = "GK" | "DEF" | "MID" | "FWD";

type ChipType = "wildcard" | "free_hit" | "bench_boost" | "triple_captain" | "power_captain";

interface FantasyTeamRow {
  id: string;
  user_id: string;
  player_ids: number[];
  captain_id: number | null;
  vice_captain_id: number | null;
  total_points: number;
  gameweek_points: number;
  active_chip: ChipType | null;
  formation: string;
  free_transfers: number;
}

interface PlayerPointsResult {
  playerId: number;
  position: Position;
  minutesPlayed: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  goalsConceded: number;
  saves: number;
  penaltiesSaved: number;
  penaltiesMissed: number;
  yellowCards: number;
  redCards: number;
  ownGoals: number;
  totalPoints: number;
}

interface SportMonksFixture {
  id: number;
  round_id: number;
  starting_at: string;
  state: {
    id: number;
    short_name: string;
  };
  participants: Array<{
    id: number;
    name: string;
    meta: { location: "home" | "away" };
  }>;
  scores: Array<{
    participant_id: number;
    score: { goals: number };
    description: string;
  }>;
}

interface SportMonksEvent {
  id: number;
  type_id: number;
  player_id: number;
  related_player_id: number | null;
  minute: number;
  section: string;
  participant_id: number;
}

interface SportMonksLineup {
  id: number;
  player_id: number;
  type_id: number;
  position_id: number;
  team_id: number;
  player_name: string;
}

interface SportMonksStatistic {
  player_id: number;
  team_id: number;
  type_id: number;
  data: {
    value: number | boolean | null;
  };
}

interface FixtureDetail {
  id: number;
  round_id: number;
  state: { short_name: string };
  participants: Array<{
    id: number;
    name: string;
    meta: { location: "home" | "away" };
  }>;
  scores: Array<{
    participant_id: number;
    score: { goals: number };
    description: string;
  }>;
  events: SportMonksEvent[];
  lineups: SportMonksLineup[];
}

interface ProcessResult {
  gameweek: number;
  teamsProcessed: number;
  matchesScored: number;
  topScore: number;
  averageScore: number;
  processedAt: string;
}

// ──────────────────────────────────────────────
// Points Table (FPL-style, matching scoringEngine.ts)
// ──────────────────────────────────────────────

const POINTS = {
  MINUTES_60_PLUS: 2,
  MINUTES_1_TO_59: 1,

  GOAL: { GK: 6, DEF: 6, MID: 5, FWD: 4 } as Record<Position, number>,

  ASSIST: 3,

  CLEAN_SHEET: { GK: 4, DEF: 4, MID: 1, FWD: 0 } as Record<Position, number>,

  SAVES_PER_3: 1,
  PENALTY_SAVED: 5,
  PENALTY_MISSED: -2,
  GOALS_CONCEDED_PER_2: -1,

  YELLOW_CARD: -1,
  RED_CARD: -3,
  OWN_GOAL: -2,
};

// ──────────────────────────────────────────────
// SportMonks API Client
// ──────────────────────────────────────────────

function getApiToken(): string {
  const token = Deno.env.get("SPORTMONKS_TOKEN");
  if (!token) {
    throw new Error("SPORTMONKS_TOKEN environment variable is not set");
  }
  return token;
}

async function sportmonksFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = getApiToken();
  const url = new URL(`${SPORTMONKS_BASE_URL}${path}`);
  url.searchParams.set("api_token", token);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url.toString());
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SportMonks API error (${response.status}): ${text}`);
  }

  const json = await response.json();
  return json.data as T;
}

/**
 * Fetch all season fixtures with pagination support.
 * SportMonks paginates at 50 per page by default.
 */
async function fetchAllSeasonFixtures(): Promise<SportMonksFixture[]> {
  const token = getApiToken();
  const allFixtures: SportMonksFixture[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const url = new URL(`${SPORTMONKS_BASE_URL}/fixtures`);
    url.searchParams.set("api_token", token);
    url.searchParams.set("filters", `fixtureLeagues:${LEAGUE_ID}`);
    url.searchParams.set("include", "participants;scores;state");
    url.searchParams.set("per_page", "50");
    url.searchParams.set("page", String(page));

    const response = await fetch(url.toString());
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`SportMonks fixtures fetch error (${response.status}): ${text}`);
    }

    const json = await response.json();
    const fixtures = json.data as SportMonksFixture[];

    if (!fixtures || fixtures.length === 0) {
      hasMore = false;
    } else {
      allFixtures.push(...fixtures);
      // Check if there are more pages
      const pagination = json.pagination;
      if (pagination && pagination.has_more) {
        page++;
      } else {
        hasMore = false;
      }
    }
  }

  return allFixtures;
}

/**
 * Fetch detailed fixture data including lineups, events, and stats.
 */
async function fetchFixtureDetail(fixtureId: number): Promise<FixtureDetail> {
  return sportmonksFetch<FixtureDetail>(
    `/fixtures/${fixtureId}`,
    { include: "participants;scores;events;lineups;state" }
  );
}

// ──────────────────────────────────────────────
// Gameweek Detection
// ──────────────────────────────────────────────

interface GameweekGroup {
  roundId: number;
  fixtures: SportMonksFixture[];
  allFinished: boolean;
}

/**
 * Group fixtures by round_id and determine which gameweeks are complete.
 */
function groupFixturesByRound(fixtures: SportMonksFixture[]): GameweekGroup[] {
  const grouped = new Map<number, SportMonksFixture[]>();

  for (const fixture of fixtures) {
    const roundId = fixture.round_id;
    if (!roundId) continue;
    if (!grouped.has(roundId)) {
      grouped.set(roundId, []);
    }
    grouped.get(roundId)!.push(fixture);
  }

  const result: GameweekGroup[] = [];
  for (const [roundId, roundFixtures] of grouped) {
    const allFinished = roundFixtures.every((f) => {
      const shortName = f.state?.short_name ?? "";
      return FINISHED_STATES.includes(shortName);
    });

    result.push({ roundId, fixtures: roundFixtures, allFinished });
  }

  // Sort by round ID ascending (round IDs are sequential within a season)
  result.sort((a, b) => a.roundId - b.roundId);
  return result;
}

/**
 * Determine the current gameweek that needs scoring.
 *
 * Strategy:
 *   1. Find the last round where ALL fixtures are finished
 *   2. Check if that round has already been scored in fantasy_gameweek_history
 *   3. If not scored, that is the gameweek to process
 *   4. The gameweek number = 1-based index of the round within the season
 *
 * Returns { gameweekNumber, roundId, fixtures } or null if nothing to score.
 */
async function findGameweekToScore(
  supabase: SupabaseClient,
  fixtures: SportMonksFixture[]
): Promise<{ gameweekNumber: number; roundId: number; fixtures: SportMonksFixture[] } | null> {
  const rounds = groupFixturesByRound(fixtures);
  if (rounds.length === 0) return null;

  // Build a mapping from round index (1-based) to round data
  // Since rounds are sorted by round_id, index+1 = gameweek number
  for (let i = 0; i < rounds.length; i++) {
    const round = rounds[i];
    const gameweekNumber = i + 1;

    if (!round.allFinished) {
      // This round is not done yet; earlier rounds should already be scored
      continue;
    }

    // Check if this gameweek is already scored
    const { count, error } = await supabase
      .from("fantasy_gameweek_history")
      .select("id", { count: "exact", head: true })
      .eq("gameweek", gameweekNumber)
      .eq("season_id", SEASON_ID);

    if (error) {
      console.error(`Error checking GW${gameweekNumber} history:`, error.message);
      continue;
    }

    if ((count ?? 0) === 0) {
      // This GW is complete but not yet scored
      return {
        gameweekNumber,
        roundId: round.roundId,
        fixtures: round.fixtures,
      };
    }
  }

  return null; // All completed gameweeks are already scored
}

// ──────────────────────────────────────────────
// Player Position Resolution
// ──────────────────────────────────────────────

/**
 * Resolve a SportMonks position_id to our Position type.
 * Falls back to querying the players table in Supabase.
 */
function resolvePosition(positionId: number): Position {
  return POSITION_MAP[positionId] ?? "MID"; // default to MID if unknown
}

/**
 * Resolve positions for players from the Supabase players table as a fallback.
 */
async function resolvePlayerPositionsFromDb(
  supabase: SupabaseClient,
  playerIds: number[]
): Promise<Map<number, Position>> {
  const posMap = new Map<number, Position>();
  if (playerIds.length === 0) return posMap;

  const { data, error } = await supabase
    .from("players")
    .select("id, position")
    .in("id", playerIds);

  if (error || !data) return posMap;

  for (const row of data) {
    const pos = mapPositionString(row.position ?? "");
    posMap.set(row.id, pos);
  }

  return posMap;
}

function mapPositionString(pos: string): Position {
  const p = pos.toLowerCase().trim();
  if (p.includes("goalkeeper") || p === "gk" || p === "g") return "GK";
  if (p.includes("defender") || p === "def" || p === "d") return "DEF";
  if (p.includes("midfielder") || p === "mid" || p === "m") return "MID";
  if (p.includes("attacker") || p.includes("forward") || p === "fwd" || p === "f") return "FWD";
  return "MID";
}

// ──────────────────────────────────────────────
// Per-Match Scoring
// ──────────────────────────────────────────────

/**
 * Process a single match fixture and return per-player points.
 *
 * Uses SportMonks events + lineups to build player stats, then
 * applies the fantasy scoring rules.
 */
async function scoreMatch(
  supabase: SupabaseClient,
  fixtureId: number
): Promise<Map<number, PlayerPointsResult>> {
  const playerPoints = new Map<number, PlayerPointsResult>();

  let detail: FixtureDetail;
  try {
    detail = await fetchFixtureDetail(fixtureId);
  } catch (err) {
    console.error(`Failed to fetch fixture ${fixtureId} detail:`, err);
    return playerPoints;
  }

  const lineups = detail.lineups ?? [];
  const events = detail.events ?? [];
  const participants = detail.participants ?? [];
  const scores = detail.scores ?? [];

  if (lineups.length === 0) {
    console.warn(`Fixture ${fixtureId}: No lineup data available, skipping.`);
    return playerPoints;
  }

  // Determine final score for each team to calculate clean sheets / goals conceded
  const teamGoals = new Map<number, number>();
  for (const participant of participants) {
    const teamId = participant.id;
    // Find the "current" or fulltime score for this team
    const scoreEntry = scores.find(
      (s) =>
        s.participant_id === teamId &&
        (s.description === "CURRENT" || s.description === "2ND_HALF")
    );
    teamGoals.set(teamId, scoreEntry?.score?.goals ?? 0);
  }

  // Build a map of player_id -> team_id and position from lineups
  const playerTeamMap = new Map<number, number>();
  const playerPositionMap = new Map<number, Position>();
  const startingPlayerIds = new Set<number>();

  // Collect all player IDs for potential DB lookup
  const allPlayerIds: number[] = [];

  for (const lineup of lineups) {
    playerTeamMap.set(lineup.player_id, lineup.team_id);
    allPlayerIds.push(lineup.player_id);

    if (lineup.position_id) {
      playerPositionMap.set(lineup.player_id, resolvePosition(lineup.position_id));
    }

    if (lineup.type_id === LINEUP_TYPES.STARTING) {
      startingPlayerIds.add(lineup.player_id);
    }
  }

  // For players without position_id in lineup, try the DB
  const missingPositionIds = allPlayerIds.filter((id) => !playerPositionMap.has(id));
  if (missingPositionIds.length > 0) {
    const dbPositions = await resolvePlayerPositionsFromDb(supabase, missingPositionIds);
    for (const [pid, pos] of dbPositions) {
      if (!playerPositionMap.has(pid)) {
        playerPositionMap.set(pid, pos);
      }
    }
  }

  // Tally events per player
  const playerGoals = new Map<number, number>();
  const playerAssists = new Map<number, number>();
  const playerOwnGoals = new Map<number, number>();
  const playerYellowCards = new Map<number, number>();
  const playerRedCards = new Map<number, number>();
  const playerPenaltiesMissed = new Map<number, number>();
  const playerPenaltiesSaved = new Map<number, number>();

  // Track minutes: We estimate from events. If a player started, they played
  // until substituted off. If subbed on, from that minute to end (90).
  // We also track substitution events to determine minutes played.
  const playerSubbedOffMinute = new Map<number, number>();
  const playerSubbedOnMinute = new Map<number, number>();

  for (const event of events) {
    const pid = event.player_id;
    if (!pid) continue;

    switch (event.type_id) {
      case EVENT_TYPES.GOAL:
        playerGoals.set(pid, (playerGoals.get(pid) ?? 0) + 1);
        // Check for assist (related_player_id)
        if (event.related_player_id) {
          playerAssists.set(
            event.related_player_id,
            (playerAssists.get(event.related_player_id) ?? 0) + 1
          );
        }
        break;

      case EVENT_TYPES.PENALTY_GOAL:
        // Penalty goal counts as a regular goal
        playerGoals.set(pid, (playerGoals.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.OWN_GOAL:
        playerOwnGoals.set(pid, (playerOwnGoals.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.MISSED_PENALTY:
        playerPenaltiesMissed.set(pid, (playerPenaltiesMissed.get(pid) ?? 0) + 1);
        // If the GK is known (related_player_id), credit a penalty save
        if (event.related_player_id) {
          playerPenaltiesSaved.set(
            event.related_player_id,
            (playerPenaltiesSaved.get(event.related_player_id) ?? 0) + 1
          );
        }
        break;

      case EVENT_TYPES.YELLOW_CARD:
        playerYellowCards.set(pid, (playerYellowCards.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.RED_CARD:
        playerRedCards.set(pid, (playerRedCards.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.YELLOW_RED:
        // Second yellow leading to red: count as yellow + red
        playerYellowCards.set(pid, (playerYellowCards.get(pid) ?? 0) + 1);
        playerRedCards.set(pid, (playerRedCards.get(pid) ?? 0) + 1);
        break;

      default:
        break;
    }

    // Substitution events (type_id 18 in SportMonks = substitution)
    // The player_id is the player going OFF, related_player_id is coming ON
    if (event.type_id === 18) {
      playerSubbedOffMinute.set(pid, event.minute);
      if (event.related_player_id) {
        playerSubbedOnMinute.set(event.related_player_id, event.minute);
      }
    }
  }

  // Calculate minutes played for each player in the lineup
  const calculateMinutes = (playerId: number): number => {
    const isStarter = startingPlayerIds.has(playerId);

    if (isStarter) {
      const subbedOff = playerSubbedOffMinute.get(playerId);
      if (subbedOff !== undefined) {
        return subbedOff;
      }
      // Red card: player stays on field record-wise until end but we still
      // give them full minutes (FPL convention)
      return 90;
    }

    // Substitute: came on at some minute
    const subbedOn = playerSubbedOnMinute.get(playerId);
    if (subbedOn !== undefined) {
      const subbedOff = playerSubbedOffMinute.get(playerId);
      if (subbedOff !== undefined) {
        return subbedOff - subbedOn;
      }
      return 90 - subbedOn;
    }

    // Bench player who never came on
    return 0;
  };

  // Now calculate points for each player in the lineup
  for (const lineup of lineups) {
    const pid = lineup.player_id;
    const teamId = lineup.team_id;
    const position = playerPositionMap.get(pid) ?? "MID";
    const minutes = calculateMinutes(pid);

    // Skip players who didn't play at all
    if (minutes === 0 && !startingPlayerIds.has(pid)) {
      // Still add them with 0 points so we know they exist
      playerPoints.set(pid, {
        playerId: pid,
        position,
        minutesPlayed: 0,
        goals: 0,
        assists: 0,
        cleanSheet: false,
        goalsConceded: 0,
        saves: 0,
        penaltiesSaved: 0,
        penaltiesMissed: 0,
        yellowCards: 0,
        redCards: 0,
        ownGoals: 0,
        totalPoints: 0,
      });
      continue;
    }

    const goals = playerGoals.get(pid) ?? 0;
    const assists = playerAssists.get(pid) ?? 0;
    const ownGoals = playerOwnGoals.get(pid) ?? 0;
    const yellowCards = playerYellowCards.get(pid) ?? 0;
    const redCards = playerRedCards.get(pid) ?? 0;
    const penaltiesMissed = playerPenaltiesMissed.get(pid) ?? 0;
    const penaltiesSaved = playerPenaltiesSaved.get(pid) ?? 0;

    // Determine opponent's goals for clean sheet / goals conceded
    const opponentTeamId = participants.find((p) => p.id !== teamId)?.id;
    const goalsConceded = opponentTeamId ? (teamGoals.get(opponentTeamId) ?? 0) : 0;
    const cleanSheet = goalsConceded === 0 && minutes >= 60;

    // GK saves: not directly available from events in the base includes.
    // SportMonks provides saves in statistics (stat type 321 = saves).
    // Since we don't include statistics in the fixture detail for performance,
    // we estimate saves = 0 for now. In production, you'd add a statistics
    // include or a separate stats fetch for GKs.
    const saves = 0;

    // ── Calculate points ──
    // Appearance
    const appearancePts = minutes >= 60 ? POINTS.MINUTES_60_PLUS : minutes > 0 ? POINTS.MINUTES_1_TO_59 : 0;

    // Goals
    const goalPts = goals * POINTS.GOAL[position];

    // Assists
    const assistPts = assists * POINTS.ASSIST;

    // Clean sheet (only DEF/GK get 4, MID gets 1, FWD gets 0; must play 60+ min)
    const cleanSheetPts = cleanSheet ? POINTS.CLEAN_SHEET[position] : 0;

    // Saves (GK only, 1pt per 3 saves)
    const savePts = position === "GK" ? Math.floor(saves / 3) * POINTS.SAVES_PER_3 : 0;

    // Penalty saved (GK)
    const penSavedPts = penaltiesSaved * POINTS.PENALTY_SAVED;

    // Penalty missed
    const penMissedPts = penaltiesMissed * POINTS.PENALTY_MISSED;

    // Goals conceded (DEF/GK only, -1 per 2 goals conceded, only if 60+ min)
    const goalsConcPts =
      (position === "GK" || position === "DEF") && minutes >= 60
        ? Math.floor(goalsConceded / 2) * POINTS.GOALS_CONCEDED_PER_2
        : 0;

    // Discipline
    const yellowPts = yellowCards * POINTS.YELLOW_CARD;
    const redPts = redCards * POINTS.RED_CARD;
    const ownGoalPts = ownGoals * POINTS.OWN_GOAL;

    const totalPoints =
      appearancePts +
      goalPts +
      assistPts +
      cleanSheetPts +
      savePts +
      penSavedPts +
      penMissedPts +
      goalsConcPts +
      yellowPts +
      redPts +
      ownGoalPts;

    playerPoints.set(pid, {
      playerId: pid,
      position,
      minutesPlayed: minutes,
      goals,
      assists,
      cleanSheet,
      goalsConceded,
      saves,
      penaltiesSaved,
      penaltiesMissed,
      yellowCards,
      redCards,
      ownGoals,
      totalPoints,
    });
  }

  return playerPoints;
}

// ──────────────────────────────────────────────
// Fantasy Team Scoring
// ──────────────────────────────────────────────

/**
 * Score all fantasy teams for a given gameweek.
 *
 * Steps:
 *   1. Score each match (calculate per-player points)
 *   2. For each fantasy team, sum player points
 *   3. Apply captain multiplier + chip effects
 *   4. Update fantasy_teams (gameweek_points, total_points)
 *   5. Recalculate overall_rank
 *   6. Save to fantasy_gameweek_history
 *   7. Advance gameweek, reset free_transfers, clear active_chip
 */
async function processGameweek(
  supabase: SupabaseClient,
  gameweekNumber: number,
  matchFixtures: SportMonksFixture[]
): Promise<ProcessResult> {
  console.log(`[process-gameweek] Scoring GW${gameweekNumber} (${matchFixtures.length} matches)`);

  // ── Step 1: Build master player-points map from all matches ──
  const masterPlayerPoints = new Map<number, PlayerPointsResult>();

  for (const fixture of matchFixtures) {
    console.log(`[process-gameweek] Scoring fixture ${fixture.id}`);
    const matchPoints = await scoreMatch(supabase, fixture.id);
    for (const [playerId, result] of matchPoints) {
      masterPlayerPoints.set(playerId, result);
    }
  }

  console.log(`[process-gameweek] Calculated points for ${masterPlayerPoints.size} players`);

  // ── Step 2: Fetch all fantasy teams ──
  const { data: fantasyTeams, error: fetchError } = await supabase
    .from("fantasy_teams")
    .select(
      "id, user_id, player_ids, captain_id, vice_captain_id, total_points, gameweek_points, active_chip, formation, free_transfers"
    )
    .eq("season_id", SEASON_ID);

  if (fetchError || !fantasyTeams) {
    throw new Error(`Failed to fetch fantasy teams: ${fetchError?.message}`);
  }

  console.log(`[process-gameweek] Scoring ${fantasyTeams.length} fantasy teams`);

  // ── Step 3: Calculate points for each team ──
  const teamScores: Array<{
    teamId: string;
    userId: string;
    gwPoints: number;
    previousTotal: number;
    activeChip: ChipType | null;
    freeTransfers: number;
  }> = [];

  for (const team of fantasyTeams as FantasyTeamRow[]) {
    const playerIds = team.player_ids ?? [];
    if (playerIds.length === 0) {
      teamScores.push({
        teamId: team.id,
        userId: team.user_id,
        gwPoints: 0,
        previousTotal: team.total_points ?? 0,
        activeChip: team.active_chip,
        freeTransfers: team.free_transfers ?? 1,
      });
      continue;
    }

    const activeChip = team.active_chip;

    // Determine which players score:
    //   Default: first 11 (starting XI)
    //   bench_boost: all 15
    const scoringPlayerCount =
      activeChip === "bench_boost" ? playerIds.length : Math.min(11, playerIds.length);
    const scoringPlayers = playerIds.slice(0, scoringPlayerCount);

    let gwPoints = 0;
    const captainId = team.captain_id;
    const viceCaptainId = team.vice_captain_id;

    // Check if captain actually played
    const captainPlayed =
      captainId !== null && (masterPlayerPoints.get(captainId)?.minutesPlayed ?? 0) > 0;

    for (const playerId of scoringPlayers) {
      const pp = masterPlayerPoints.get(playerId);
      if (!pp) continue;

      let multiplier = 1;

      if (playerId === captainId && captainPlayed) {
        // Captain gets 2x, or 3x with triple_captain, or 4x with power_captain
        if (activeChip === "triple_captain") {
          multiplier = 3;
        } else if (activeChip === "power_captain") {
          multiplier = 4;
        } else {
          multiplier = 2;
        }
      } else if (playerId === viceCaptainId && !captainPlayed && captainId !== null) {
        // Vice captain inherits multiplier if captain didn't play
        if (activeChip === "triple_captain") {
          multiplier = 3;
        } else if (activeChip === "power_captain") {
          multiplier = 4;
        } else {
          multiplier = 2;
        }
      }

      gwPoints += pp.totalPoints * multiplier;
    }

    teamScores.push({
      teamId: team.id,
      userId: team.user_id,
      gwPoints,
      previousTotal: team.total_points ?? 0,
      activeChip,
      freeTransfers: team.free_transfers ?? 1,
    });
  }

  // ── Step 4: Update fantasy_teams (gameweek_points + total_points) ──
  for (const ts of teamScores) {
    const newTotal = ts.previousTotal + ts.gwPoints;

    const { error: updateError } = await supabase
      .from("fantasy_teams")
      .update({
        gameweek_points: ts.gwPoints,
        gw_points: ts.gwPoints,
        total_points: newTotal,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ts.teamId);

    if (updateError) {
      console.error(`[process-gameweek] Failed to update team ${ts.teamId}:`, updateError.message);
    }
  }

  // ── Step 5: Recalculate overall_rank ──
  await recalculateRanks(supabase);

  // ── Step 6: Save to fantasy_gameweek_history ──
  for (const ts of teamScores) {
    const team = (fantasyTeams as FantasyTeamRow[]).find((t) => t.id === ts.teamId);
    if (!team) continue;

    const { error: historyError } = await supabase.from("fantasy_gameweek_history").upsert(
      {
        user_id: ts.userId,
        gameweek: gameweekNumber,
        points: ts.gwPoints,
        player_ids: team.player_ids,
        captain_id: team.captain_id,
        chip_used: team.active_chip,
        season_id: SEASON_ID,
      },
      { onConflict: "user_id,gameweek,season_id" }
    );

    if (historyError) {
      console.error(
        `[process-gameweek] Failed to save GW history for user ${ts.userId}:`,
        historyError.message
      );
    }
  }

  // ── Step 7: Advance gameweek for all teams ──
  await advanceAllTeams(supabase, gameweekNumber, teamScores);

  // ── Build result summary ──
  const scores = teamScores.map((t) => t.gwPoints);
  const topScore = scores.length > 0 ? Math.max(...scores) : 0;
  const averageScore =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  return {
    gameweek: gameweekNumber,
    teamsProcessed: teamScores.length,
    matchesScored: matchFixtures.length,
    topScore,
    averageScore,
    processedAt: new Date().toISOString(),
  };
}

// ──────────────────────────────────────────────
// Rank Recalculation
// ──────────────────────────────────────────────

async function recalculateRanks(supabase: SupabaseClient): Promise<void> {
  const { data: teams, error } = await supabase
    .from("fantasy_teams")
    .select("id, total_points")
    .eq("season_id", SEASON_ID)
    .order("total_points", { ascending: false });

  if (error || !teams) {
    console.error("[process-gameweek] Failed to fetch teams for ranking:", error?.message);
    return;
  }

  let currentRank = 1;
  let previousPoints: number | null = null;

  for (let i = 0; i < teams.length; i++) {
    const team = teams[i];
    if (team.total_points !== previousPoints) {
      currentRank = i + 1;
    }
    previousPoints = team.total_points;

    const { error: rankError } = await supabase
      .from("fantasy_teams")
      .update({ overall_rank: currentRank })
      .eq("id", team.id);

    if (rankError) {
      console.error(`[process-gameweek] Failed to update rank for team ${team.id}:`, rankError.message);
    }
  }

  console.log(`[process-gameweek] Ranks recalculated for ${teams.length} teams`);
}

// ──────────────────────────────────────────────
// Gameweek Advance
// ──────────────────────────────────────────────

async function advanceAllTeams(
  supabase: SupabaseClient,
  completedGameweek: number,
  teamScores: Array<{
    teamId: string;
    userId: string;
    gwPoints: number;
    activeChip: ChipType | null;
    freeTransfers: number;
  }>
): Promise<void> {
  console.log(
    `[process-gameweek] Advancing ${teamScores.length} teams from GW${completedGameweek} to GW${completedGameweek + 1}`
  );

  // Handle Free Hit reverts first
  await handleFreeHitReverts(supabase, completedGameweek);

  for (const ts of teamScores) {
    // Free transfer logic:
    //   - Wildcard / Free Hit: reset to 1
    //   - Otherwise: if user made 0 transfers this GW, bank +1 (max 2)
    //   - Otherwise: reset to 1
    const wasChipActive = ts.activeChip === "wildcard" || ts.activeChip === "free_hit";

    let newFreeTransfers: number;
    if (wasChipActive) {
      newFreeTransfers = 1;
    } else {
      // Count transfers made in the completed gameweek
      const { count } = await supabase
        .from("fantasy_transfers")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ts.userId)
        .eq("gameweek", completedGameweek)
        .eq("season_id", SEASON_ID);

      const transfersMade = count ?? 0;
      if (transfersMade === 0) {
        newFreeTransfers = Math.min((ts.freeTransfers ?? 1) + 1, 2);
      } else {
        newFreeTransfers = 1;
      }
    }

    const { error: updateError } = await supabase
      .from("fantasy_teams")
      .update({
        current_gameweek: completedGameweek + 1,
        free_transfers: newFreeTransfers,
        active_chip: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ts.teamId);

    if (updateError) {
      console.error(`[process-gameweek] Failed to advance team ${ts.teamId}:`, updateError.message);
    }
  }

  console.log(`[process-gameweek] All teams advanced to GW${completedGameweek + 1}`);
}

/**
 * Handle Free Hit revert: restore squad to pre-Free-Hit state.
 */
async function handleFreeHitReverts(
  supabase: SupabaseClient,
  completedGameweek: number
): Promise<void> {
  const { data: fhTeams, error } = await supabase
    .from("fantasy_teams")
    .select("id, user_id")
    .eq("active_chip", "free_hit")
    .eq("season_id", SEASON_ID);

  if (error || !fhTeams || fhTeams.length === 0) return;

  console.log(`[process-gameweek] Reverting ${fhTeams.length} Free Hit teams`);

  for (const team of fhTeams) {
    const previousGW = completedGameweek - 1;
    const { data: history } = await supabase
      .from("fantasy_gameweek_history")
      .select("player_ids, captain_id")
      .eq("user_id", team.user_id)
      .eq("gameweek", previousGW)
      .eq("season_id", SEASON_ID)
      .single();

    if (history && history.player_ids) {
      const { error: revertError } = await supabase
        .from("fantasy_teams")
        .update({
          player_ids: history.player_ids,
          captain_id: history.captain_id,
        })
        .eq("id", team.id);

      if (revertError) {
        console.error(`[process-gameweek] Free Hit revert failed for team ${team.id}:`, revertError.message);
      } else {
        console.log(`[process-gameweek] Reverted Free Hit squad for team ${team.id}`);
      }
    } else {
      console.warn(`[process-gameweek] No previous GW history for FH revert (team ${team.id})`);
    }
  }
}

// ──────────────────────────────────────────────
// HTTP Handler
// ──────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Content-Type": "application/json",
  };

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client with service role key (bypasses RLS)
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables");
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Optionally accept a specific gameweek from the request body
    let forceGameweek: number | null = null;
    if (req.method === "POST") {
      try {
        const body = await req.json();
        if (body.gameweek && typeof body.gameweek === "number") {
          forceGameweek = body.gameweek;
        }
      } catch {
        // No body or invalid JSON, that's fine
      }
    }

    // ── Fetch all season fixtures ──
    console.log("[process-gameweek] Fetching season fixtures from SportMonks...");
    const allFixtures = await fetchAllSeasonFixtures();
    console.log(`[process-gameweek] Fetched ${allFixtures.length} total fixtures`);

    if (allFixtures.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "No fixtures found for the season",
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    let gameweekToScore: {
      gameweekNumber: number;
      roundId: number;
      fixtures: SportMonksFixture[];
    } | null = null;

    if (forceGameweek !== null) {
      // Manual override: score a specific gameweek
      const rounds = groupFixturesByRound(allFixtures);
      const targetIndex = forceGameweek - 1;
      if (targetIndex >= 0 && targetIndex < rounds.length) {
        const round = rounds[targetIndex];
        if (!round.allFinished) {
          return new Response(
            JSON.stringify({
              success: false,
              error: `Gameweek ${forceGameweek} is not yet complete. Not all fixtures have finished.`,
            }),
            { status: 200, headers: corsHeaders }
          );
        }
        gameweekToScore = {
          gameweekNumber: forceGameweek,
          roundId: round.roundId,
          fixtures: round.fixtures,
        };
      } else {
        return new Response(
          JSON.stringify({
            success: false,
            error: `Gameweek ${forceGameweek} not found. Season has ${rounds.length} rounds.`,
          }),
          { status: 200, headers: corsHeaders }
        );
      }
    } else {
      // Auto-detect: find the next gameweek that needs scoring
      gameweekToScore = await findGameweekToScore(supabase, allFixtures);
    }

    if (!gameweekToScore) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No gameweek requires scoring. All completed gameweeks have been processed.",
          gameweek: null,
          teamsProcessed: 0,
          matchesScored: 0,
        }),
        { status: 200, headers: corsHeaders }
      );
    }

    // ── Process the gameweek ──
    console.log(
      `[process-gameweek] Processing GW${gameweekToScore.gameweekNumber} (round ${gameweekToScore.roundId}, ${gameweekToScore.fixtures.length} matches)`
    );

    const result = await processGameweek(
      supabase,
      gameweekToScore.gameweekNumber,
      gameweekToScore.fixtures
    );

    console.log("[process-gameweek] Complete:", JSON.stringify(result));

    return new Response(
      JSON.stringify({
        success: true,
        ...result,
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[process-gameweek] Fatal error:", message);

    return new Response(
      JSON.stringify({
        success: false,
        error: message,
      }),
      { status: 500, headers: corsHeaders }
    );
  }
});
