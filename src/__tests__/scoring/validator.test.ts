import { describe, it, expect } from 'vitest';
import { validateFixture, validatePlayerStats } from '../../../supabase/functions/shared/scoring/validator.ts';
import type { FixtureDetail } from '../../../supabase/functions/shared/scoring/types.ts';

function makeFixture(overrides: Partial<FixtureDetail> = {}): FixtureDetail {
  return {
    id: 1000,
    round_id: 1,
    state: { short_name: 'FT' },
    participants: [
      { id: 10, name: 'Team A', meta: { location: 'home' } },
      { id: 20, name: 'Team B', meta: { location: 'away' } },
    ],
    scores: [
      { participant_id: 10, score: { goals: 1 }, description: 'CURRENT' },
      { participant_id: 20, score: { goals: 0 }, description: 'CURRENT' },
    ],
    events: [],
    lineups: [
      { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Player' },
    ],
    ...overrides,
  };
}

describe('validateFixture', () => {
  it('validates a correct finished fixture', () => {
    const result = validateFixture(makeFixture());
    expect(result.valid).toBe(true);
    expect(result.skipped).toBe(false);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects null fixture', () => {
    const result = validateFixture(null);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects fixture with no state', () => {
    const result = validateFixture(makeFixture({ state: undefined as any }));
    expect(result.valid).toBe(false);
  });

  it('skips postponed fixture', () => {
    const result = validateFixture(makeFixture({ state: { short_name: 'POSTP' } }));
    expect(result.valid).toBe(false);
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toContain('POSTP');
  });

  it('skips cancelled fixture', () => {
    const result = validateFixture(makeFixture({ state: { short_name: 'CANC' } }));
    expect(result.skipped).toBe(true);
  });

  it('skips abandoned fixture', () => {
    const result = validateFixture(makeFixture({ state: { short_name: 'ABAN' } }));
    expect(result.skipped).toBe(true);
  });

  it('rejects non-finished fixture', () => {
    const result = validateFixture(makeFixture({ state: { short_name: '1ST_HALF' } }));
    expect(result.valid).toBe(false);
    expect(result.skipped).toBe(false);
  });

  it('accepts AET state', () => {
    const result = validateFixture(makeFixture({ state: { short_name: 'AET' } }));
    expect(result.valid).toBe(true);
  });

  it('accepts FT_PEN state', () => {
    const result = validateFixture(makeFixture({ state: { short_name: 'FT_PEN' } }));
    expect(result.valid).toBe(true);
  });

  it('rejects fixture with no lineups', () => {
    const result = validateFixture(makeFixture({ lineups: [] }));
    expect(result.valid).toBe(false);
  });

  it('rejects fixture with < 2 participants', () => {
    const result = validateFixture(makeFixture({
      participants: [{ id: 10, name: 'Team A', meta: { location: 'home' } }],
    }));
    expect(result.valid).toBe(false);
  });

  it('warns about missing scores', () => {
    const result = validateFixture(makeFixture({ scores: undefined as any }));
    expect(result.warnings.length).toBeGreaterThan(0);
    // Missing scores is a warning, not an error
    expect(result.valid).toBe(true);
  });
});

describe('validatePlayerStats', () => {
  it('returns no warnings for valid stats', () => {
    const warnings = validatePlayerStats({
      minutesPlayed: 90,
      goals: 1,
      assists: 1,
      ownGoals: 0,
      yellowCards: 1,
      redCards: 0,
      yellowRedCards: 0,
      saves: 3,
      penaltiesSaved: 0,
      penaltiesMissed: 0,
    });
    expect(warnings).toHaveLength(0);
  });

  it('warns about negative minutes', () => {
    const warnings = validatePlayerStats({
      minutesPlayed: -5,
      goals: 0, assists: 0, ownGoals: 0, yellowCards: 0,
      redCards: 0, yellowRedCards: 0, saves: 0, penaltiesSaved: 0, penaltiesMissed: 0,
    });
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0]).toContain('Minutes played');
  });

  it('warns about excessive goals', () => {
    const warnings = validatePlayerStats({
      minutesPlayed: 90,
      goals: 15, assists: 0, ownGoals: 0, yellowCards: 0,
      redCards: 0, yellowRedCards: 0, saves: 0, penaltiesSaved: 0, penaltiesMissed: 0,
    });
    expect(warnings.length).toBeGreaterThan(0);
  });
});
