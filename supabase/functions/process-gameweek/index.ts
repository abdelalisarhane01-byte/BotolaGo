// Supabase Edge Function: process-gameweek
// ==========================================
// Canonical fantasy scoring engine. Self-contained Deno edge function.
// Can be triggered by Supabase CRON or manual webhook POST/GET.
//
// Environment variables required:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SPORTMONKS_TOKEN
//
// Returns: { gameweek, teamsProcessed, matchesScored }

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

// Shared scoring modules
import type {
  Position,
  FixtureDetail,
  ScoringRules,
  PointsResult,
  NormalizedPlayerStats,
  ScoringLogEntry,
  SportMonksEvent,
  SportMonksLineup,
  SportMonksStatistic,
} from "../shared/scoring/types.ts";
import {
  DEFAULT_SCORING_RULES,
  FINISHED_STATES,
  POSITION_MAP,
} from "../shared/scoring/types.ts";
import { validateFixture } from "../shared/scoring/validator.ts";
import { parseFixtureDetail, mapPositionString } from "../shared/scoring/eventParser.ts";
import { scoreAllPlayers } from "../shared/scoring/pointsCalculator.ts";
import { applyBonusPoints } from "../shared/scoring/bonusCalculator.ts";

// ──────────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────────

const SPORTMONKS_BASE_URL = "https://api.sportmonks.com/v3/football";
const LEAGUE_ID = 860;
const SEASON_ID = 26027;
const ENGINE_VERSION = "2.0";

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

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

interface ProcessResult {
  gameweek: number;
  teamsProcessed: number;
  matchesScored: number;
  topScore: number;
  averageScore: number;
  processedAt: string;
}

// ──────────────────────────────────────────────
// Structured Logging
// ──────────────────────────────────────────────

function log(entry: Omit<ScoringLogEntry, "timestamp">): void {
  const full: ScoringLogEntry = { ...entry, timestamp: new Date().toISOString() };
  console.log(JSON.stringify(full));
}

// ──────────────────────────────────────────────
// SportMonks API Client
// ──────────────────────────────────────────────

function getApiToken(): string {
  const token = Deno.env.get("SPORTMONKS_TOKEN");
  if (!token) throw new Error("SPORTMONKS_TOKEN environment variable is not set");
  return token;
}

async function sportmonksFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = getApiToken();
  const url = new URL(`${SPORTMONKS_BASE_URL}${path}`);
  url.searchParams.set("api_token", token);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  const response = await fetch(url.toString(), { signal: controller.signal });
  clearTimeout(timeoutId);

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`SportMonks API error (${response.status}): ${text}`);
  }

  const json = await response.json();
  return json.data as T;
}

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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timeoutId);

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
      const pagination = json.pagination;
      hasMore = pagination?.has_more ?? false;
      page++;
    }
  }

  return allFixtures;
}

/**
 * Fetch detailed fixture data including lineups, events, statistics, and stats.
 * FIXED: Now includes `statistics` for GK saves (stat type 321).
 */
async function fetchFixtureDetail(fixtureId: number): Promise<FixtureDetail> {
  return sportmonksFetch<FixtureDetail>(
    `/fixtures/${fixtureId}`,
    { include: "participants;scores;events;lineups;statistics;state" },
  );
}

// ──────────────────────────────────────────────
// Scoring Rules from Database
// ──────────────────────────────────────────────

async function loadScoringRules(supabase: SupabaseClient, seasonId: number): Promise<ScoringRules> {
  const { data, error } = await supabase
    .from("scoring_rules")
    .select("rule_key, position, points")
    .eq("season_id", seasonId);

  if (error || !data || data.length === 0) {
    log({ step: "load_rules", detail: "No scoring rules in DB, using defaults" });
    return { ...DEFAULT_SCORING_RULES };
  }

  log({ step: "load_rules", detail: `Loaded ${data.length} scoring rules from DB` });

  // Start with defaults, override with DB values
  const rules: ScoringRules = { ...DEFAULT_SCORING_RULES };
  rules.GOAL = { ...DEFAULT_SCORING_RULES.GOAL };
  rules.CLEAN_SHEET = { ...DEFAULT_SCORING_RULES.CLEAN_SHEET };

  for (const row of data) {
    const { rule_key, position, points } = row;
    switch (rule_key) {
      case "MINUTES_60_PLUS": rules.MINUTES_60_PLUS = points; break;
      case "MINUTES_1_TO_59": rules.MINUTES_1_TO_59 = points; break;
      case "GOAL":
        if (position && position in rules.GOAL) rules.GOAL[position as Position] = points;
        break;
      case "ASSIST": rules.ASSIST = points; break;
      case "CLEAN_SHEET":
        if (position && position in rules.CLEAN_SHEET) rules.CLEAN_SHEET[position as Position] = points;
        break;
      case "SAVES_PER_3": rules.SAVES_PER_3 = points; break;
      case "PENALTY_SAVED": rules.PENALTY_SAVED = points; break;
      case "PENALTY_MISSED": rules.PENALTY_MISSED = points; break;
      case "GOALS_CONCEDED_PER_2": rules.GOALS_CONCEDED_PER_2 = points; break;
      case "YELLOW_CARD": rules.YELLOW_CARD = points; break;
      case "RED_CARD": rules.RED_CARD = points; break;
      case "OWN_GOAL": rules.OWN_GOAL = points; break;
      case "BONUS_1ST": rules.BONUS_1ST = points; break;
      case "BONUS_2ND": rules.BONUS_2ND = points; break;
      case "BONUS_3RD": rules.BONUS_3RD = points; break;
    }
  }

  return rules;
}

// ──────────────────────────────────────────────
// Gameweek Detection
// ──────────────────────────────────────────────

interface GameweekGroup {
  roundId: number;
  fixtures: SportMonksFixture[];
  allFinished: boolean;
}

function groupFixturesByRound(fixtures: SportMonksFixture[]): GameweekGroup[] {
  const grouped = new Map<number, SportMonksFixture[]>();

  for (const fixture of fixtures) {
    const roundId = fixture.round_id;
    if (!roundId) continue;
    if (!grouped.has(roundId)) grouped.set(roundId, []);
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

  result.sort((a, b) => a.roundId - b.roundId);
  return result;
}

async function findGameweekToScore(
  supabase: SupabaseClient,
  fixtures: SportMonksFixture[],
): Promise<{ gameweekNumber: number; roundId: number; fixtures: SportMonksFixture[] } | null> {
  const rounds = groupFixturesByRound(fixtures);
  if (rounds.length === 0) return null;

  for (let i = 0; i < rounds.length; i++) {
    const round = rounds[i];
    const gameweekNumber = i + 1;

    if (!round.allFinished) continue;

    // Idempotency check: has this gameweek already been scored?
    const { count, error } = await supabase
      .from("fantasy_gameweek_history")
      .select("id", { count: "exact", head: true })
      .eq("gameweek", gameweekNumber)
      .eq("season_id", SEASON_ID);

    if (error) {
      log({ step: "idempotency_check", gameweek: gameweekNumber, detail: `Error: ${error.message}` });
      continue;
    }

    if ((count ?? 0) === 0) {
      return { gameweekNumber, roundId: round.roundId, fixtures: round.fixtures };
    }
  }

  return null;
}

// ──────────────────────────────────────────────
// Player Position Fallback (DB lookup)
// ──────────────────────────────────────────────

async function resolvePlayerPositionsFromDb(
  supabase: SupabaseClient,
  playerIds: number[],
): Promise<Map<number, Position>> {
  const posMap = new Map<number, Position>();
  if (playerIds.length === 0) return posMap;

  const { data, error } = await supabase
    .from("players")
    .select("id, position")
    .in("id", playerIds);

  if (error || !data) return posMap;

  for (const row of data) {
    posMap.set(row.id, mapPositionString(row.position ?? ""));
  }

  return posMap;
}

// ──────────────────────────────────────────────
// Per-Match Scoring (uses shared modules)
// ──────────────────────────────────────────────

async function scoreMatch(
  supabase: SupabaseClient,
  fixtureId: number,
  rules: ScoringRules,
): Promise<Map<number, PointsResult>> {
  const emptyResult = new Map<number, PointsResult>();

  // Fetch fixture detail
  let detail: FixtureDetail;
  try {
    detail = await fetchFixtureDetail(fixtureId);
  } catch (err) {
    log({ step: "fetch_fixture", fixtureId, detail: `Failed: ${err}` });
    return emptyResult;
  }

  // Validate fixture
  const validation = validateFixture(detail);
  if (validation.skipped) {
    log({ step: "validate_fixture", fixtureId, detail: `Skipped: ${validation.skipReason}` });
    return emptyResult;
  }
  if (!validation.valid) {
    log({ step: "validate_fixture", fixtureId, detail: `Invalid: ${validation.errors.join("; ")}` });
    return emptyResult;
  }
  for (const w of validation.warnings) {
    log({ step: "validate_fixture", fixtureId, detail: `Warning: ${w}` });
  }

  // Resolve positions for players missing position_id in lineup
  const lineups = detail.lineups ?? [];
  const missingPosIds = lineups
    .filter((l) => !l.position_id)
    .map((l) => l.player_id)
    .filter(Boolean);

  let positionOverrides: Map<number, Position> | undefined;
  if (missingPosIds.length > 0) {
    positionOverrides = await resolvePlayerPositionsFromDb(supabase, missingPosIds);
  }

  // Parse events into normalized stats
  const { playerStats, warnings } = parseFixtureDetail(detail, positionOverrides);
  for (const w of warnings) {
    log({ step: "parse_events", fixtureId, detail: `Warning: ${w}` });
  }

  // Calculate points for each player
  const playerResults = scoreAllPlayers(playerStats, rules);

  // Apply BPS bonus points
  applyBonusPoints(playerResults, rules);

  log({
    step: "score_match",
    fixtureId,
    detail: `Scored ${playerResults.size} players`,
  });

  return playerResults;
}

// ──────────────────────────────────────────────
// Score Logging & Player Points Persistence
// ──────────────────────────────────────────────

async function writeScoreLogs(
  supabase: SupabaseClient,
  gameweek: number,
  fixtureId: number,
  playerResults: Map<number, PointsResult>,
): Promise<void> {
  const logRows = [];
  const pointsRows = [];

  for (const [playerId, result] of playerResults) {
    logRows.push({
      gameweek,
      season_id: SEASON_ID,
      fixture_id: fixtureId,
      player_id: playerId,
      position: result.position,
      raw_stats: result.rawStats,
      points_breakdown: result.breakdown,
      total_points: result.total,
      bonus_points: result.bonus,
      engine_version: ENGINE_VERSION,
    });

    pointsRows.push({
      player_id: playerId,
      gameweek,
      season_id: SEASON_ID,
      fixture_id: fixtureId,
      total_points: result.total,
      bonus_points: result.bonus,
      minutes_played: result.rawStats.minutesPlayed,
      points_breakdown: result.breakdown,
    });
  }

  // Upsert score calculation logs
  if (logRows.length > 0) {
    const { error: logError } = await supabase
      .from("score_calculation_log")
      .upsert(logRows, { onConflict: "gameweek,season_id,fixture_id,player_id" });

    if (logError) {
      log({ step: "write_score_logs", fixtureId, gameweek, detail: `Error: ${logError.message}` });
    }
  }

  // Upsert player gameweek points
  if (pointsRows.length > 0) {
    const { error: pointsError } = await supabase
      .from("player_gameweek_points")
      .upsert(pointsRows, { onConflict: "player_id,gameweek,season_id" });

    if (pointsError) {
      log({ step: "write_player_points", fixtureId, gameweek, detail: `Error: ${pointsError.message}` });
    }
  }
}

// ──────────────────────────────────────────────
// Fantasy Team Scoring
// ──────────────────────────────────────────────

async function processGameweek(
  supabase: SupabaseClient,
  gameweekNumber: number,
  matchFixtures: SportMonksFixture[],
  rules: ScoringRules,
): Promise<ProcessResult> {
  log({ step: "process_start", gameweek: gameweekNumber, detail: `${matchFixtures.length} matches` });

  // ── Step 1: Score each match and build master player-points map ──
  const masterPlayerPoints = new Map<number, PointsResult>();
  let matchesScored = 0;

  for (const fixture of matchFixtures) {
    log({ step: "score_fixture_start", fixtureId: fixture.id, gameweek: gameweekNumber });
    const matchPoints = await scoreMatch(supabase, fixture.id, rules);

    // Write score logs and player points for this fixture
    await writeScoreLogs(supabase, gameweekNumber, fixture.id, matchPoints);

    for (const [playerId, result] of matchPoints) {
      masterPlayerPoints.set(playerId, result);
    }

    if (matchPoints.size > 0) matchesScored++;
  }

  log({ step: "all_matches_scored", gameweek: gameweekNumber, detail: `${masterPlayerPoints.size} players scored across ${matchesScored} matches` });

  // ── Step 2: Fetch all fantasy teams ──
  const { data: fantasyTeams, error: fetchError } = await supabase
    .from("fantasy_teams")
    .select("id, user_id, player_ids, captain_id, vice_captain_id, total_points, gameweek_points, active_chip, formation, free_transfers")
    .eq("season_id", SEASON_ID);

  if (fetchError || !fantasyTeams) {
    throw new Error(`Failed to fetch fantasy teams: ${fetchError?.message}`);
  }

  log({ step: "fetch_teams", gameweek: gameweekNumber, detail: `${fantasyTeams.length} teams` });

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
        teamId: team.id, userId: team.user_id, gwPoints: 0,
        previousTotal: team.total_points ?? 0, activeChip: team.active_chip,
        freeTransfers: team.free_transfers ?? 1,
      });
      continue;
    }

    const activeChip = team.active_chip;

    // bench_boost: all players score; default: first 11
    const scoringPlayerCount = activeChip === "bench_boost" ? playerIds.length : Math.min(11, playerIds.length);
    const scoringPlayers = playerIds.slice(0, scoringPlayerCount);

    let gwPoints = 0;
    const captainId = team.captain_id;
    const viceCaptainId = team.vice_captain_id;
    const captainPlayed = captainId !== null && (masterPlayerPoints.get(captainId)?.rawStats.minutesPlayed ?? 0) > 0;

    for (const playerId of scoringPlayers) {
      const pp = masterPlayerPoints.get(playerId);
      if (!pp) continue;

      let multiplier = 1;

      if (playerId === captainId && captainPlayed) {
        if (activeChip === "triple_captain") multiplier = 3;
        else if (activeChip === "power_captain") multiplier = 4;
        else multiplier = 2;
      } else if (playerId === viceCaptainId && !captainPlayed && captainId !== null) {
        if (activeChip === "triple_captain") multiplier = 3;
        else if (activeChip === "power_captain") multiplier = 4;
        else multiplier = 2;
      }

      gwPoints += pp.total * multiplier;
    }

    teamScores.push({
      teamId: team.id, userId: team.user_id, gwPoints,
      previousTotal: team.total_points ?? 0, activeChip: team.active_chip,
      freeTransfers: team.free_transfers ?? 1,
    });
  }

  // ── Step 4: Update fantasy_teams (gameweek_points + total_points) ──
  // Batch updates to reduce N+1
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
      log({ step: "update_team", gameweek: gameweekNumber, detail: `Team ${ts.teamId}: ${updateError.message}` });
    }
  }

  // ── Step 5: Recalculate overall_rank ──
  await recalculateRanks(supabase);

  // ── Step 6: Save to fantasy_gameweek_history (idempotency record) ──
  for (const ts of teamScores) {
    const team = (fantasyTeams as FantasyTeamRow[]).find((t) => t.id === ts.teamId);
    if (!team) continue;

    const { error: historyError } = await supabase
      .from("fantasy_gameweek_history")
      .upsert(
        {
          user_id: ts.userId,
          gameweek: gameweekNumber,
          points: ts.gwPoints,
          player_ids: team.player_ids,
          captain_id: team.captain_id,
          chip_used: team.active_chip,
          season_id: SEASON_ID,
        },
        { onConflict: "user_id,gameweek,season_id" },
      );

    if (historyError) {
      log({ step: "save_history", gameweek: gameweekNumber, detail: `User ${ts.userId}: ${historyError.message}` });
    }
  }

  // ── Step 7: Advance gameweek for all teams ──
  await advanceAllTeams(supabase, gameweekNumber, teamScores);

  // ── Build result summary ──
  const scores = teamScores.map((t) => t.gwPoints);
  const topScore = scores.length > 0 ? Math.max(...scores) : 0;
  const averageScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  log({ step: "process_complete", gameweek: gameweekNumber, detail: `${teamScores.length} teams, top=${topScore}, avg=${averageScore}` });

  return {
    gameweek: gameweekNumber,
    teamsProcessed: teamScores.length,
    matchesScored,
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
    log({ step: "recalculate_ranks", detail: `Failed: ${error?.message}` });
    return;
  }

  let currentRank = 1;
  let previousPoints: number | null = null;

  for (let i = 0; i < teams.length; i++) {
    const team = teams[i];
    if (team.total_points !== previousPoints) currentRank = i + 1;
    previousPoints = team.total_points;

    const { error: rankError } = await supabase
      .from("fantasy_teams")
      .update({ overall_rank: currentRank })
      .eq("id", team.id);

    if (rankError) {
      log({ step: "update_rank", detail: `Team ${team.id}: ${rankError.message}` });
    }
  }

  log({ step: "ranks_complete", detail: `${teams.length} teams ranked` });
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
  }>,
): Promise<void> {
  log({ step: "advance_start", gameweek: completedGameweek, detail: `${teamScores.length} teams` });

  // Handle Free Hit reverts first
  await handleFreeHitReverts(supabase, completedGameweek);

  for (const ts of teamScores) {
    const wasChipActive = ts.activeChip === "wildcard" || ts.activeChip === "free_hit";

    let newFreeTransfers: number;
    if (wasChipActive) {
      newFreeTransfers = 1;
    } else {
      const { count } = await supabase
        .from("fantasy_transfers")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ts.userId)
        .eq("gameweek", completedGameweek)
        .eq("season_id", SEASON_ID);

      const transfersMade = count ?? 0;
      newFreeTransfers = transfersMade === 0 ? Math.min((ts.freeTransfers ?? 1) + 1, 2) : 1;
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
      log({ step: "advance_team", detail: `Team ${ts.teamId}: ${updateError.message}` });
    }
  }

  log({ step: "advance_complete", gameweek: completedGameweek + 1 });
}

async function handleFreeHitReverts(supabase: SupabaseClient, completedGameweek: number): Promise<void> {
  const { data: fhTeams, error } = await supabase
    .from("fantasy_teams")
    .select("id, user_id")
    .eq("active_chip", "free_hit")
    .eq("season_id", SEASON_ID);

  if (error || !fhTeams || fhTeams.length === 0) return;

  log({ step: "free_hit_revert", detail: `${fhTeams.length} teams` });

  for (const team of fhTeams) {
    const previousGW = completedGameweek - 1;
    if (previousGW < 1) {
      log({ step: "free_hit_revert", detail: `Team ${team.id}: GW1, no previous history to revert to` });
      continue;
    }

    const { data: history } = await supabase
      .from("fantasy_gameweek_history")
      .select("player_ids, captain_id")
      .eq("user_id", team.user_id)
      .eq("gameweek", previousGW)
      .eq("season_id", SEASON_ID)
      .single();

    if (history?.player_ids) {
      const { error: revertError } = await supabase
        .from("fantasy_teams")
        .update({ player_ids: history.player_ids, captain_id: history.captain_id })
        .eq("id", team.id);

      if (revertError) {
        log({ step: "free_hit_revert", detail: `Team ${team.id}: ${revertError.message}` });
      } else {
        log({ step: "free_hit_revert", detail: `Team ${team.id}: reverted` });
      }
    } else {
      log({ step: "free_hit_revert", detail: `Team ${team.id}: no previous history found` });
    }
  }
}

// ──────────────────────────────────────────────
// HTTP Handler
// ──────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") || "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // ── Auth check ──
    const authHeader = req.headers.get("authorization");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const cronSecret = Deno.env.get("CRON_SECRET");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    }

    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing authorization header" }),
        { status: 401, headers: corsHeaders },
      );
    }

    const token = authHeader.replace("Bearer ", "");

    // Accept service role key directly (for CRON/admin calls)
    const isServiceRole = token === supabaseServiceKey;

    // Accept CRON secret (for scheduled invocations)
    const isCronCall = cronSecret && token === cronSecret;

    if (!isServiceRole && !isCronCall) {
      // Verify as a Supabase JWT — must be a valid authenticated user
      const verifyClient = createClient(supabaseUrl, supabaseServiceKey);
      const { data: { user }, error: authError } = await verifyClient.auth.getUser(token);
      if (authError || !user) {
        log({ step: "auth_failed", detail: authError?.message ?? "Invalid token" });
        return new Response(
          JSON.stringify({ success: false, error: "Unauthorized" }),
          { status: 401, headers: corsHeaders },
        );
      }
      log({ step: "auth_verified", detail: user.id });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ── Load scoring rules from DB ──
    const rules = await loadScoringRules(supabase, SEASON_ID);

    // ── Optionally accept a specific gameweek ──
    let forceGameweek: number | null = null;
    if (req.method === "POST") {
      try {
        const body = await req.json();
        if (body.gameweek !== undefined) {
          if (typeof body.gameweek !== "number" || body.gameweek < 1 || body.gameweek > 38 || !Number.isInteger(body.gameweek)) {
            return new Response(
              JSON.stringify({ success: false, error: "gameweek must be integer 1-38" }),
              { status: 400, headers: corsHeaders },
            );
          }
          forceGameweek = body.gameweek;
        }
      } catch {
        // No body or invalid JSON — proceed with auto-detect
      }
    }

    // ── Fetch all season fixtures ──
    log({ step: "fetch_fixtures" });
    const allFixtures = await fetchAllSeasonFixtures();
    log({ step: "fetch_fixtures_complete", detail: `${allFixtures.length} fixtures` });

    if (allFixtures.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "No fixtures found for the season" }),
        { status: 200, headers: corsHeaders },
      );
    }

    let gameweekToScore: { gameweekNumber: number; roundId: number; fixtures: SportMonksFixture[] } | null = null;

    if (forceGameweek !== null) {
      const rounds = groupFixturesByRound(allFixtures);
      const targetIndex = forceGameweek - 1;
      if (targetIndex >= 0 && targetIndex < rounds.length) {
        const round = rounds[targetIndex];
        if (!round.allFinished) {
          return new Response(
            JSON.stringify({ success: false, error: `GW${forceGameweek} not yet complete` }),
            { status: 200, headers: corsHeaders },
          );
        }
        gameweekToScore = { gameweekNumber: forceGameweek, roundId: round.roundId, fixtures: round.fixtures };
      } else {
        return new Response(
          JSON.stringify({ success: false, error: `GW${forceGameweek} not found (${rounds.length} rounds)` }),
          { status: 200, headers: corsHeaders },
        );
      }
    } else {
      gameweekToScore = await findGameweekToScore(supabase, allFixtures);
    }

    if (!gameweekToScore) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No gameweek requires scoring. All completed gameweeks have been processed.",
          gameweek: null, teamsProcessed: 0, matchesScored: 0,
        }),
        { status: 200, headers: corsHeaders },
      );
    }

    const result = await processGameweek(supabase, gameweekToScore.gameweekNumber, gameweekToScore.fixtures, rules);

    return new Response(JSON.stringify({ success: true, ...result }), { status: 200, headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    log({ step: "fatal_error", detail: message });
    return new Response(JSON.stringify({ success: false, error: message }), { status: 500, headers: corsHeaders });
  }
});
