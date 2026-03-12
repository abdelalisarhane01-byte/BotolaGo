/**
 * Pure function: calculate fantasy points for a single player.
 * No side effects, no DB calls, no API calls.
 *
 * Input:  NormalizedPlayerStats + ScoringRules
 * Output: PointsResult with full breakdown
 */

import type {
  NormalizedPlayerStats,
  ScoringRules,
  PointsResult,
  PointsBreakdown,
} from "./types.ts";

/** Normalize -0 to 0 */
function norm(n: number): number { return n === 0 ? 0 : n; }

/**
 * Calculate fantasy points for a single player based on their stats and the scoring rules.
 * This is deterministic: same inputs always produce the same output.
 *
 * Yellow-red handling: yellowRedCards contribute RED_CARD points only (-3),
 * NOT yellow + red (-4). The yellow card that preceded the second yellow
 * is already counted separately in yellowCards if SportMonks sent a type 19 event.
 */
export function calculatePlayerPoints(
  stats: NormalizedPlayerStats,
  rules: ScoringRules,
): PointsResult {
  const { position, minutesPlayed } = stats;

  // ── Appearance ──
  const appearance = minutesPlayed >= 60
    ? rules.MINUTES_60_PLUS
    : minutesPlayed > 0
      ? rules.MINUTES_1_TO_59
      : 0;

  // ── Goals ──
  const goals = stats.goals * (rules.GOAL[position] ?? 0);

  // ── Assists ──
  const assists = stats.assists * rules.ASSIST;

  // ── Clean Sheet (must play 60+ minutes) ──
  const cleanSheet = stats.cleanSheet ? (rules.CLEAN_SHEET[position] ?? 0) : 0;

  // ── GK Saves (only GK, 1pt per 3 saves) ──
  const saves = position === "GK"
    ? Math.floor(stats.saves / 3) * rules.SAVES_PER_3
    : 0;

  // ── Penalty Saved ──
  const penaltySaved = norm(stats.penaltiesSaved * rules.PENALTY_SAVED);

  // ── Penalty Missed ──
  const penaltyMissed = norm(stats.penaltiesMissed * rules.PENALTY_MISSED);

  // ── Goals Conceded (GK/DEF only, 60+ min, -1 per 2 conceded) ──
  const goalsConceded = norm(
    (position === "GK" || position === "DEF") && minutesPlayed >= 60
      ? Math.floor(stats.goalsConceded / 2) * rules.GOALS_CONCEDED_PER_2
      : 0,
  );

  // ── Yellow Card ──
  // Note: yellowCards count from type 19 events only.
  // yellowRedCards (type 21) do NOT add to this.
  const yellowCard = norm(stats.yellowCards * rules.YELLOW_CARD);

  // ── Red Card ──
  // redCards = straight reds (type 20)
  // yellowRedCards = second yellow dismissals (type 21) → treated as RED only
  const redCard = norm((stats.redCards + stats.yellowRedCards) * rules.RED_CARD);

  // ── Own Goal ──
  const ownGoal = norm(stats.ownGoals * rules.OWN_GOAL);

  const breakdown: PointsBreakdown = {
    appearance,
    goals,
    assists,
    cleanSheet,
    saves,
    penaltySaved,
    penaltyMissed,
    goalsConceded,
    yellowCard,
    redCard,
    ownGoal,
    bonus: 0, // Set later by bonusCalculator
  };

  const totalBeforeBonus =
    appearance +
    goals +
    assists +
    cleanSheet +
    saves +
    penaltySaved +
    penaltyMissed +
    goalsConceded +
    yellowCard +
    redCard +
    ownGoal;

  return {
    playerId: stats.playerId,
    position: stats.position,
    breakdown,
    totalBeforeBonus,
    bonus: 0,
    total: totalBeforeBonus,
    rawStats: stats,
  };
}

/**
 * Score all players in a match. Returns a map of playerId → PointsResult.
 * Bonus points are NOT applied here — use bonusCalculator separately.
 */
export function scoreAllPlayers(
  playerStats: Map<number, NormalizedPlayerStats>,
  rules: ScoringRules,
): Map<number, PointsResult> {
  const results = new Map<number, PointsResult>();

  for (const [playerId, stats] of playerStats) {
    results.set(playerId, calculatePlayerPoints(stats, rules));
  }

  return results;
}
