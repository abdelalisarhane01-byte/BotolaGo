import { describe, it, expect } from 'vitest';
import { applyBonusPoints } from '../../../supabase/functions/shared/scoring/bonusCalculator.ts';
import { DEFAULT_SCORING_RULES } from '../../../supabase/functions/shared/scoring/types.ts';
import type { PointsResult, NormalizedPlayerStats } from '../../../supabase/functions/shared/scoring/types.ts';

const rules = DEFAULT_SCORING_RULES;

function makeResult(playerId: number, totalBeforeBonus: number, minutesPlayed: number = 90): PointsResult {
  return {
    playerId,
    position: 'MID',
    breakdown: {
      appearance: 2, goals: 0, assists: 0, cleanSheet: 0,
      saves: 0, penaltySaved: 0, penaltyMissed: 0, goalsConceded: 0,
      yellowCard: 0, redCard: 0, ownGoal: 0, bonus: 0,
    },
    totalBeforeBonus,
    bonus: 0,
    total: totalBeforeBonus,
    rawStats: {
      playerId, position: 'MID', teamId: 1, minutesPlayed,
      goals: 0, assists: 0, ownGoals: 0, yellowCards: 0, redCards: 0,
      yellowRedCards: 0, saves: 0, penaltiesSaved: 0, penaltiesMissed: 0,
      goalsConceded: 0, cleanSheet: false,
    },
  };
}

describe('applyBonusPoints', () => {
  it('awards 3/2/1 to top 3 players', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));
    results.set(2, makeResult(2, 8));
    results.set(3, makeResult(3, 6));
    results.set(4, makeResult(4, 4));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
    expect(results.get(2)!.bonus).toBe(2);
    expect(results.get(3)!.bonus).toBe(1);
    expect(results.get(4)!.bonus).toBe(0);
  });

  it('handles tie for 1st (both get 3, next gets 1)', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));
    results.set(2, makeResult(2, 10)); // tie for 1st
    results.set(3, makeResult(3, 6));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
    expect(results.get(2)!.bonus).toBe(3);
    expect(results.get(3)!.bonus).toBe(1); // 3rd slot (index 2)
  });

  it('handles 3+ way tie for 1st (all get 3)', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));
    results.set(2, makeResult(2, 10));
    results.set(3, makeResult(3, 10));
    results.set(4, makeResult(4, 5));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
    expect(results.get(2)!.bonus).toBe(3);
    expect(results.get(3)!.bonus).toBe(3);
    expect(results.get(4)!.bonus).toBe(0); // all 3 slots used
  });

  it('handles tie for 2nd', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));
    results.set(2, makeResult(2, 8));
    results.set(3, makeResult(3, 8)); // tie for 2nd

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
    expect(results.get(2)!.bonus).toBe(2);
    expect(results.get(3)!.bonus).toBe(2);
  });

  it('excludes players with 0 minutes', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));
    results.set(2, makeResult(2, 0, 0)); // bench, 0 minutes
    results.set(3, makeResult(3, 6));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
    expect(results.get(2)!.bonus).toBe(0); // excluded
    expect(results.get(3)!.bonus).toBe(2);
  });

  it('updates total correctly with bonus', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 10));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.total).toBe(13); // 10 + 3 bonus
    expect(results.get(1)!.breakdown.bonus).toBe(3);
  });

  it('handles empty map', () => {
    const results = new Map<number, PointsResult>();
    applyBonusPoints(results, rules);
    expect(results.size).toBe(0);
  });

  it('handles single player', () => {
    const results = new Map<number, PointsResult>();
    results.set(1, makeResult(1, 5));

    applyBonusPoints(results, rules);

    expect(results.get(1)!.bonus).toBe(3);
  });
});
