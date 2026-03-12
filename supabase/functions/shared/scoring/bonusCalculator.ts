/**
 * BPS Bonus Calculator
 *
 * Assigns bonus points to the top 3 performers in a match based on
 * their total points (before bonus). Follows FPL rules for tie-breaking:
 *   - 1st place: BONUS_1ST (default 3pts)
 *   - 2nd place: BONUS_2ND (default 2pts)
 *   - 3rd place: BONUS_3RD (default 1pt)
 *
 * Tie handling (FPL convention):
 *   - If 2 players tie for 1st: both get BONUS_1ST, next gets BONUS_3RD
 *   - If 3+ tie for 1st: all get BONUS_1ST
 *   - If 2 tie for 2nd: both get BONUS_2ND
 *   - If 2 tie for 3rd: both get BONUS_3RD
 */

import type { PointsResult, ScoringRules } from "./types.ts";

/**
 * Apply BPS bonus points to the top 3 players in a match.
 * Mutates the PointsResult objects in the provided map.
 *
 * Only players who actually played (minutesPlayed > 0) are eligible.
 */
export function applyBonusPoints(
  playerResults: Map<number, PointsResult>,
  rules: ScoringRules,
): void {
  // Collect eligible players (those who played)
  const eligible: Array<{ playerId: number; bps: number }> = [];

  for (const [playerId, result] of playerResults) {
    if (result.rawStats.minutesPlayed > 0) {
      eligible.push({ playerId, bps: result.totalBeforeBonus });
    }
  }

  if (eligible.length === 0) return;

  // Sort by BPS descending
  eligible.sort((a, b) => b.bps - a.bps);

  // Get unique BPS tiers
  const tiers: Array<{ bps: number; playerIds: number[] }> = [];
  for (const entry of eligible) {
    const lastTier = tiers[tiers.length - 1];
    if (lastTier && lastTier.bps === entry.bps) {
      lastTier.playerIds.push(entry.playerId);
    } else {
      tiers.push({ bps: entry.bps, playerIds: [entry.playerId] });
    }
  }

  const bonusValues = [rules.BONUS_1ST, rules.BONUS_2ND, rules.BONUS_3RD];
  let bonusSlot = 0; // 0 = 1st, 1 = 2nd, 2 = 3rd

  for (const tier of tiers) {
    if (bonusSlot >= 3) break; // All 3 bonus slots assigned

    const bonusPoints = bonusValues[bonusSlot] ?? 0;

    for (const playerId of tier.playerIds) {
      const result = playerResults.get(playerId);
      if (result) {
        result.bonus = bonusPoints;
        result.breakdown.bonus = bonusPoints;
        result.total = result.totalBeforeBonus + bonusPoints;
      }
    }

    // Advance slot by the number of players in this tier
    bonusSlot += tier.playerIds.length;
  }
}
