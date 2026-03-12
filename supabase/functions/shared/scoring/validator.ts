/**
 * Input validation for SportMonks fixture data before scoring.
 */

import type { FixtureDetail } from "./types.ts";
import { FINISHED_STATES, SKIPPED_STATES } from "./types.ts";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  skipped: boolean;
  skipReason?: string;
}

/**
 * Validate a fixture detail object before scoring.
 * Returns { valid: true } if scoring can proceed, or { valid: false, errors } if not.
 * Returns { skipped: true } for postponed/abandoned matches (not an error, just skip).
 */
export function validateFixture(detail: FixtureDetail | null | undefined): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!detail) {
    return { valid: false, errors: ["Fixture detail is null or undefined"], warnings, skipped: false };
  }

  // Check fixture state
  const state = detail.state?.short_name;
  if (!state) {
    errors.push("Fixture has no state");
    return { valid: false, errors, warnings, skipped: false };
  }

  if (SKIPPED_STATES.includes(state)) {
    return {
      valid: false,
      errors: [],
      warnings: [],
      skipped: true,
      skipReason: `Fixture state is ${state} (postponed/cancelled)`,
    };
  }

  if (!FINISHED_STATES.includes(state)) {
    errors.push(`Fixture state "${state}" is not a finished state (expected: ${FINISHED_STATES.join(", ")})`);
  }

  // Check fixture ID
  if (!detail.id || typeof detail.id !== "number") {
    errors.push("Fixture has no valid ID");
  }

  // Check participants
  if (!detail.participants || !Array.isArray(detail.participants)) {
    errors.push("Fixture has no participants array");
  } else if (detail.participants.length < 2) {
    errors.push(`Fixture has ${detail.participants.length} participants (expected 2)`);
  } else {
    for (const p of detail.participants) {
      if (!p.id || typeof p.id !== "number") {
        errors.push("Participant has no valid ID");
      }
    }
  }

  // Check scores
  if (!detail.scores || !Array.isArray(detail.scores)) {
    warnings.push("Fixture has no scores array");
  }

  // Check lineups
  if (!detail.lineups || !Array.isArray(detail.lineups)) {
    errors.push("Fixture has no lineups array");
  } else if (detail.lineups.length === 0) {
    errors.push("Fixture has empty lineups array");
  } else {
    for (const lineup of detail.lineups) {
      if (!lineup.player_id || typeof lineup.player_id !== "number") {
        warnings.push(`Lineup entry has no valid player_id: ${JSON.stringify(lineup)}`);
      }
      if (!lineup.type_id) {
        warnings.push(`Lineup entry for player ${lineup.player_id} has no type_id`);
      }
    }
  }

  // Check events
  if (!detail.events || !Array.isArray(detail.events)) {
    warnings.push("Fixture has no events array");
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    skipped: false,
  };
}

/**
 * Validate a single player's stats are in expected ranges.
 */
export function validatePlayerStats(stats: {
  minutesPlayed: number;
  goals: number;
  assists: number;
  ownGoals: number;
  yellowCards: number;
  redCards: number;
  yellowRedCards: number;
  saves: number;
  penaltiesSaved: number;
  penaltiesMissed: number;
}): string[] {
  const warnings: string[] = [];

  if (stats.minutesPlayed < 0 || stats.minutesPlayed > 120) {
    warnings.push(`Minutes played ${stats.minutesPlayed} outside expected range 0-120`);
  }
  if (stats.goals < 0 || stats.goals > 10) {
    warnings.push(`Goals ${stats.goals} outside expected range 0-10`);
  }
  if (stats.assists < 0 || stats.assists > 10) {
    warnings.push(`Assists ${stats.assists} outside expected range 0-10`);
  }
  if (stats.ownGoals < 0 || stats.ownGoals > 5) {
    warnings.push(`Own goals ${stats.ownGoals} outside expected range 0-5`);
  }
  if (stats.yellowCards < 0 || stats.yellowCards > 2) {
    warnings.push(`Yellow cards ${stats.yellowCards} outside expected range 0-2`);
  }
  if (stats.redCards < 0 || stats.redCards > 1) {
    warnings.push(`Red cards ${stats.redCards} outside expected range 0-1`);
  }
  if (stats.saves < 0 || stats.saves > 20) {
    warnings.push(`Saves ${stats.saves} outside expected range 0-20`);
  }

  return warnings;
}
