/**
 * Parse SportMonks fixture detail into normalized player stats.
 *
 * Responsibilities:
 *   1. Parse lineups to determine starters vs bench
 *   2. Parse events to tally goals, assists, cards, substitutions
 *   3. Calculate minutes played from substitution events
 *   4. Determine clean sheets from match scores
 *   5. Parse statistics to get GK saves (stat type 321)
 *   6. Return Map<playerId, NormalizedPlayerStats>
 */

import type {
  FixtureDetail,
  NormalizedPlayerStats,
  Position,
  SportMonksEvent,
  SportMonksLineup,
  SportMonksStatistic,
} from "./types.ts";
import {
  EVENT_TYPES,
  LINEUP_TYPES,
  POSITION_MAP,
  STAT_TYPES,
} from "./types.ts";

/** Resolve a SportMonks position_id to our Position type */
export function resolvePosition(positionId: number | null | undefined): Position {
  if (!positionId) return "MID";
  return POSITION_MAP[positionId] ?? "MID";
}

/** Map a position string (from DB) to Position type */
export function mapPositionString(pos: string): Position {
  const p = pos.toLowerCase().trim();
  if (p.includes("goalkeeper") || p === "gk" || p === "g") return "GK";
  if (p.includes("defender") || p === "def" || p === "d") return "DEF";
  if (p.includes("midfielder") || p === "mid" || p === "m") return "MID";
  if (p.includes("attacker") || p.includes("forward") || p === "fwd" || p === "f") return "FWD";
  return "MID";
}

export interface ParseResult {
  playerStats: Map<number, NormalizedPlayerStats>;
  warnings: string[];
}

/**
 * Parse a fixture detail into per-player normalized stats.
 *
 * @param detail  The SportMonks fixture detail (must pass validation first)
 * @param positionOverrides  Optional map of player_id → Position from DB lookup
 */
export function parseFixtureDetail(
  detail: FixtureDetail,
  positionOverrides?: Map<number, Position>,
): ParseResult {
  const warnings: string[] = [];
  const playerStats = new Map<number, NormalizedPlayerStats>();

  const lineups: SportMonksLineup[] = detail.lineups ?? [];
  const events: SportMonksEvent[] = detail.events ?? [];
  const statistics: SportMonksStatistic[] = detail.statistics ?? [];
  const participants = detail.participants ?? [];
  const scores = detail.scores ?? [];

  // ── Determine final score for each team ──
  const teamGoals = new Map<number, number>();
  for (const participant of participants) {
    const scoreEntry = scores.find(
      (s) =>
        s.participant_id === participant.id &&
        (s.description === "CURRENT" || s.description === "2ND_HALF"),
    );
    teamGoals.set(participant.id, scoreEntry?.score?.goals ?? 0);
  }

  // ── Build player → team and position maps from lineups ──
  const playerTeamMap = new Map<number, number>();
  const playerPositionMap = new Map<number, Position>();
  const startingPlayerIds = new Set<number>();

  for (const lineup of lineups) {
    const pid = lineup.player_id;
    if (!pid) continue;

    playerTeamMap.set(pid, lineup.team_id);

    // Position: prefer override from DB, then lineup position_id
    if (positionOverrides?.has(pid)) {
      playerPositionMap.set(pid, positionOverrides.get(pid)!);
    } else if (lineup.position_id) {
      playerPositionMap.set(pid, resolvePosition(lineup.position_id));
    }

    if (lineup.type_id === LINEUP_TYPES.STARTING) {
      startingPlayerIds.add(pid);
    }
  }

  // ── Tally events per player ──
  const playerGoals = new Map<number, number>();
  const playerAssists = new Map<number, number>();
  const playerOwnGoals = new Map<number, number>();
  const playerYellowCards = new Map<number, number>();
  const playerRedCards = new Map<number, number>();
  const playerYellowRedCards = new Map<number, number>();
  const playerPenaltiesMissed = new Map<number, number>();
  const playerPenaltiesSaved = new Map<number, number>();
  const playerSubbedOffMinute = new Map<number, number>();
  const playerSubbedOnMinute = new Map<number, number>();

  for (const event of events) {
    const pid = event.player_id;
    if (!pid) continue;

    switch (event.type_id) {
      case EVENT_TYPES.GOAL:
        playerGoals.set(pid, (playerGoals.get(pid) ?? 0) + 1);
        if (event.related_player_id) {
          playerAssists.set(
            event.related_player_id,
            (playerAssists.get(event.related_player_id) ?? 0) + 1,
          );
        }
        break;

      case EVENT_TYPES.PENALTY_GOAL:
        playerGoals.set(pid, (playerGoals.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.OWN_GOAL:
        playerOwnGoals.set(pid, (playerOwnGoals.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.MISSED_PENALTY:
        playerPenaltiesMissed.set(pid, (playerPenaltiesMissed.get(pid) ?? 0) + 1);
        if (event.related_player_id) {
          playerPenaltiesSaved.set(
            event.related_player_id,
            (playerPenaltiesSaved.get(event.related_player_id) ?? 0) + 1,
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
        // Yellow-red = second yellow leading to dismissal.
        // Only count as RED (-3). Do NOT also add a yellow penalty.
        playerYellowRedCards.set(pid, (playerYellowRedCards.get(pid) ?? 0) + 1);
        break;

      case EVENT_TYPES.SUBSTITUTION:
        playerSubbedOffMinute.set(pid, event.minute);
        if (event.related_player_id) {
          playerSubbedOnMinute.set(event.related_player_id, event.minute);
        }
        break;

      default:
        break;
    }
  }

  // ── Parse GK saves from statistics (stat type 321) ──
  const playerSaves = new Map<number, number>();
  for (const stat of statistics) {
    if (stat.type_id === STAT_TYPES.SAVES && stat.player_id) {
      const val = typeof stat.data?.value === "number" ? stat.data.value : 0;
      playerSaves.set(stat.player_id, val);
    }
  }

  // ── Calculate minutes played ──
  const calculateMinutes = (playerId: number): number => {
    const isStarter = startingPlayerIds.has(playerId);

    if (isStarter) {
      const subbedOff = playerSubbedOffMinute.get(playerId);
      if (subbedOff !== undefined) return subbedOff;
      return 90; // Full match (FPL convention: red-carded players still get 90)
    }

    const subbedOn = playerSubbedOnMinute.get(playerId);
    if (subbedOn !== undefined) {
      const subbedOff = playerSubbedOffMinute.get(playerId);
      if (subbedOff !== undefined) return subbedOff - subbedOn;
      return 90 - subbedOn;
    }

    return 0; // Bench player, never came on
  };

  // ── Build NormalizedPlayerStats for each lineup player ──
  for (const lineup of lineups) {
    const pid = lineup.player_id;
    if (!pid) continue;

    const teamId = lineup.team_id;
    const position = playerPositionMap.get(pid) ?? "MID";
    const minutes = calculateMinutes(pid);

    // Determine opponent goals for clean sheet / goals conceded
    const opponentTeamId = participants.find((p) => p.id !== teamId)?.id;
    const goalsConceded = opponentTeamId ? (teamGoals.get(opponentTeamId) ?? 0) : 0;
    const cleanSheet = goalsConceded === 0 && minutes >= 60;

    const yellowCards = playerYellowCards.get(pid) ?? 0;
    const redCards = playerRedCards.get(pid) ?? 0;
    const yellowRedCards = playerYellowRedCards.get(pid) ?? 0;

    playerStats.set(pid, {
      playerId: pid,
      position,
      teamId,
      minutesPlayed: minutes,
      goals: playerGoals.get(pid) ?? 0,
      assists: playerAssists.get(pid) ?? 0,
      ownGoals: playerOwnGoals.get(pid) ?? 0,
      yellowCards,
      redCards,
      yellowRedCards,
      saves: playerSaves.get(pid) ?? 0,
      penaltiesSaved: playerPenaltiesSaved.get(pid) ?? 0,
      penaltiesMissed: playerPenaltiesMissed.get(pid) ?? 0,
      goalsConceded,
      cleanSheet,
    });
  }

  return { playerStats, warnings };
}
