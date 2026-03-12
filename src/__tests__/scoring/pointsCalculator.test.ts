import { describe, it, expect } from 'vitest';
import { calculatePlayerPoints } from '../../../supabase/functions/shared/scoring/pointsCalculator.ts';
import { DEFAULT_SCORING_RULES } from '../../../supabase/functions/shared/scoring/types.ts';
import type { NormalizedPlayerStats } from '../../../supabase/functions/shared/scoring/types.ts';

const rules = DEFAULT_SCORING_RULES;

function makeStats(overrides: Partial<NormalizedPlayerStats> = {}): NormalizedPlayerStats {
  return {
    playerId: 1,
    position: 'MID',
    teamId: 100,
    minutesPlayed: 90,
    goals: 0,
    assists: 0,
    ownGoals: 0,
    yellowCards: 0,
    redCards: 0,
    yellowRedCards: 0,
    saves: 0,
    penaltiesSaved: 0,
    penaltiesMissed: 0,
    goalsConceded: 0,
    cleanSheet: false,
    ...overrides,
  };
}

describe('calculatePlayerPoints', () => {
  // ── Appearance ──

  it('awards 2 pts for 60+ minutes', () => {
    const result = calculatePlayerPoints(makeStats({ minutesPlayed: 90 }), rules);
    expect(result.breakdown.appearance).toBe(2);
  });

  it('awards 1 pt for 1-59 minutes', () => {
    const result = calculatePlayerPoints(makeStats({ minutesPlayed: 45 }), rules);
    expect(result.breakdown.appearance).toBe(1);
  });

  it('awards 0 pts for 0 minutes', () => {
    const result = calculatePlayerPoints(makeStats({ minutesPlayed: 0 }), rules);
    expect(result.breakdown.appearance).toBe(0);
    expect(result.total).toBe(0);
  });

  // ── Goals ──

  it('awards 6 pts for GK goal', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', goals: 1 }), rules);
    expect(result.breakdown.goals).toBe(6);
  });

  it('awards 6 pts for DEF goal', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'DEF', goals: 1 }), rules);
    expect(result.breakdown.goals).toBe(6);
  });

  it('awards 5 pts for MID goal', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'MID', goals: 1 }), rules);
    expect(result.breakdown.goals).toBe(5);
  });

  it('awards 4 pts for FWD goal', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'FWD', goals: 1 }), rules);
    expect(result.breakdown.goals).toBe(4);
  });

  it('awards correct pts for multiple goals', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'FWD', goals: 3 }), rules);
    expect(result.breakdown.goals).toBe(12);
  });

  // ── Assists ──

  it('awards 3 pts per assist', () => {
    const result = calculatePlayerPoints(makeStats({ assists: 2 }), rules);
    expect(result.breakdown.assists).toBe(6);
  });

  // ── Clean Sheet ──

  it('awards 4 pts clean sheet for GK', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', cleanSheet: true }), rules);
    expect(result.breakdown.cleanSheet).toBe(4);
  });

  it('awards 4 pts clean sheet for DEF', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'DEF', cleanSheet: true }), rules);
    expect(result.breakdown.cleanSheet).toBe(4);
  });

  it('awards 1 pt clean sheet for MID', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'MID', cleanSheet: true }), rules);
    expect(result.breakdown.cleanSheet).toBe(1);
  });

  it('awards 0 pts clean sheet for FWD', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'FWD', cleanSheet: true }), rules);
    expect(result.breakdown.cleanSheet).toBe(0);
  });

  it('no clean sheet points when cleanSheet is false', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', cleanSheet: false }), rules);
    expect(result.breakdown.cleanSheet).toBe(0);
  });

  // ── GK Saves ──

  it('awards 1 pt per 3 saves for GK', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', saves: 7 }), rules);
    expect(result.breakdown.saves).toBe(2); // floor(7/3) = 2
  });

  it('awards 0 save pts for non-GK', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'DEF', saves: 7 }), rules);
    expect(result.breakdown.saves).toBe(0);
  });

  it('awards 0 save pts for < 3 saves', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', saves: 2 }), rules);
    expect(result.breakdown.saves).toBe(0);
  });

  // ── Penalties ──

  it('awards 5 pts for penalty saved', () => {
    const result = calculatePlayerPoints(makeStats({ penaltiesSaved: 1 }), rules);
    expect(result.breakdown.penaltySaved).toBe(5);
  });

  it('deducts 2 pts for penalty missed', () => {
    const result = calculatePlayerPoints(makeStats({ penaltiesMissed: 1 }), rules);
    expect(result.breakdown.penaltyMissed).toBe(-2);
  });

  // ── Goals Conceded ──

  it('deducts 1 pt per 2 goals conceded for GK (60+ min)', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', goalsConceded: 5 }), rules);
    expect(result.breakdown.goalsConceded).toBe(-2); // floor(5/2) = 2, * -1 = -2
  });

  it('deducts for DEF (60+ min)', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'DEF', goalsConceded: 4 }), rules);
    expect(result.breakdown.goalsConceded).toBe(-2);
  });

  it('no goals conceded deduction for MID', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'MID', goalsConceded: 4 }), rules);
    expect(result.breakdown.goalsConceded).toBe(0);
  });

  it('no goals conceded deduction for < 60 min', () => {
    const result = calculatePlayerPoints(makeStats({ position: 'GK', minutesPlayed: 45, goalsConceded: 4 }), rules);
    expect(result.breakdown.goalsConceded).toBe(0);
  });

  // ── Cards ──

  it('deducts 1 pt for yellow card', () => {
    const result = calculatePlayerPoints(makeStats({ yellowCards: 1 }), rules);
    expect(result.breakdown.yellowCard).toBe(-1);
  });

  it('deducts 3 pts for red card', () => {
    const result = calculatePlayerPoints(makeStats({ redCards: 1 }), rules);
    expect(result.breakdown.redCard).toBe(-3);
  });

  // ── CRITICAL: Yellow-Red = -3 only, NOT -4 ──

  it('yellow-red card awards -3 pts only (red), not -4', () => {
    const result = calculatePlayerPoints(makeStats({ yellowRedCards: 1 }), rules);
    expect(result.breakdown.redCard).toBe(-3);
    expect(result.breakdown.yellowCard).toBe(0);
  });

  it('yellow + yellow-red = -1 + -3 = -4 (two separate events)', () => {
    // Player gets yellow (type 19), then second yellow-red (type 21)
    // yellowCards = 1 (from type 19), yellowRedCards = 1 (from type 21)
    const result = calculatePlayerPoints(makeStats({ yellowCards: 1, yellowRedCards: 1 }), rules);
    expect(result.breakdown.yellowCard).toBe(-1);
    expect(result.breakdown.redCard).toBe(-3);
    expect(result.total).toBe(2 + (-1) + (-3)); // appearance + yellow + red
  });

  // ── Own Goal ──

  it('deducts 2 pts for own goal', () => {
    const result = calculatePlayerPoints(makeStats({ ownGoals: 1 }), rules);
    expect(result.breakdown.ownGoal).toBe(-2);
  });

  // ── Total Calculation ──

  it('calculates correct total for a full stat line', () => {
    const result = calculatePlayerPoints(makeStats({
      position: 'MID',
      minutesPlayed: 90,
      goals: 1,
      assists: 1,
      cleanSheet: true,
      yellowCards: 1,
    }), rules);

    // 2 (appearance) + 5 (goal) + 3 (assist) + 1 (clean sheet) + (-1) (yellow) = 10
    expect(result.totalBeforeBonus).toBe(10);
    expect(result.total).toBe(10);
    expect(result.bonus).toBe(0);
  });

  // ── Bench player (0 minutes) ──

  it('bench player gets 0 points', () => {
    const result = calculatePlayerPoints(makeStats({ minutesPlayed: 0 }), rules);
    expect(result.total).toBe(0);
    expect(result.breakdown.appearance).toBe(0);
  });

  // ── Determinism ──

  it('is deterministic: same input always produces same output', () => {
    const stats = makeStats({ position: 'FWD', goals: 2, assists: 1, minutesPlayed: 90 });
    const r1 = calculatePlayerPoints(stats, rules);
    const r2 = calculatePlayerPoints(stats, rules);
    expect(r1).toEqual(r2);
  });
});
