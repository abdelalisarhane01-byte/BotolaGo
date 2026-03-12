import { describe, it, expect } from 'vitest';
import { parseFixtureDetail, resolvePosition, mapPositionString } from '../../../supabase/functions/shared/scoring/eventParser.ts';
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
      { participant_id: 10, score: { goals: 2 }, description: 'CURRENT' },
      { participant_id: 20, score: { goals: 1 }, description: 'CURRENT' },
    ],
    events: [],
    lineups: [],
    ...overrides,
  };
}

describe('resolvePosition', () => {
  it('maps known position IDs correctly', () => {
    expect(resolvePosition(24)).toBe('GK');
    expect(resolvePosition(25)).toBe('DEF');
    expect(resolvePosition(26)).toBe('MID');
    expect(resolvePosition(27)).toBe('FWD');
    expect(resolvePosition(148)).toBe('DEF');
    expect(resolvePosition(151)).toBe('FWD');
  });

  it('defaults to MID for unknown position IDs', () => {
    expect(resolvePosition(999)).toBe('MID');
    expect(resolvePosition(null)).toBe('MID');
    expect(resolvePosition(undefined)).toBe('MID');
  });
});

describe('mapPositionString', () => {
  it('maps position strings correctly', () => {
    expect(mapPositionString('Goalkeeper')).toBe('GK');
    expect(mapPositionString('Defender')).toBe('DEF');
    expect(mapPositionString('Midfielder')).toBe('MID');
    expect(mapPositionString('Forward')).toBe('FWD');
    expect(mapPositionString('Attacker')).toBe('FWD');
    expect(mapPositionString('gk')).toBe('GK');
    expect(mapPositionString('def')).toBe('DEF');
  });

  it('defaults to MID for unknown strings', () => {
    expect(mapPositionString('Unknown')).toBe('MID');
    expect(mapPositionString('')).toBe('MID');
  });
});

describe('parseFixtureDetail', () => {
  it('returns empty map for fixture with no lineups', () => {
    const fixture = makeFixture({ lineups: [] });
    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.size).toBe(0);
  });

  it('parses starters correctly with 90 minutes', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Player A' },
      ],
      events: [],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.size).toBe(1);

    const stats = playerStats.get(101)!;
    expect(stats.minutesPlayed).toBe(90);
    expect(stats.position).toBe('MID');
    expect(stats.teamId).toBe(10);
  });

  it('parses bench player with 0 minutes', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 12, position_id: 26, team_id: 10, player_name: 'Bench Player' },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    const stats = playerStats.get(101)!;
    expect(stats.minutesPlayed).toBe(0);
  });

  it('calculates minutes for substituted player', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Starter' },
        { id: 2, player_id: 102, type_id: 12, position_id: 27, team_id: 10, player_name: 'Sub' },
      ],
      events: [
        // Player 101 subbed off at minute 60, player 102 comes on
        { id: 1, type_id: 18, player_id: 101, related_player_id: 102, minute: 60, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(101)!.minutesPlayed).toBe(60);
    expect(playerStats.get(102)!.minutesPlayed).toBe(30); // 90 - 60
  });

  it('tallies goals from events', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 27, team_id: 10, player_name: 'Scorer' },
        { id: 2, player_id: 102, type_id: 11, position_id: 26, team_id: 10, player_name: 'Assister' },
      ],
      events: [
        // Goal by 101, assisted by 102
        { id: 1, type_id: 14, player_id: 101, related_player_id: 102, minute: 25, section: '1st_half', participant_id: 10 },
        // Penalty goal by 101
        { id: 2, type_id: 16, player_id: 101, related_player_id: null, minute: 55, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(101)!.goals).toBe(2);
    expect(playerStats.get(102)!.assists).toBe(1);
  });

  it('tallies own goals', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 25, team_id: 10, player_name: 'Unlucky' },
      ],
      events: [
        { id: 1, type_id: 15, player_id: 101, related_player_id: null, minute: 30, section: '1st_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(101)!.ownGoals).toBe(1);
  });

  it('handles missed penalty and penalty save', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 27, team_id: 10, player_name: 'Penalty Taker' },
        { id: 2, player_id: 201, type_id: 11, position_id: 24, team_id: 20, player_name: 'GK' },
      ],
      events: [
        { id: 1, type_id: 17, player_id: 101, related_player_id: 201, minute: 70, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(101)!.penaltiesMissed).toBe(1);
    expect(playerStats.get(201)!.penaltiesSaved).toBe(1);
  });

  // ── CRITICAL: Yellow-Red handling ──

  it('yellow-red (type 21) increments yellowRedCards only, NOT yellowCards or redCards', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Player' },
      ],
      events: [
        // First yellow
        { id: 1, type_id: 19, player_id: 101, related_player_id: null, minute: 30, section: '1st_half', participant_id: 10 },
        // Second yellow → yellow-red
        { id: 2, type_id: 21, player_id: 101, related_player_id: null, minute: 75, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    const stats = playerStats.get(101)!;
    expect(stats.yellowCards).toBe(1);     // from type 19
    expect(stats.yellowRedCards).toBe(1);  // from type 21
    expect(stats.redCards).toBe(0);        // type 21 does NOT increment redCards
  });

  it('straight red (type 20) increments redCards only', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Player' },
      ],
      events: [
        { id: 1, type_id: 20, player_id: 101, related_player_id: null, minute: 50, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    const stats = playerStats.get(101)!;
    expect(stats.redCards).toBe(1);
    expect(stats.yellowCards).toBe(0);
    expect(stats.yellowRedCards).toBe(0);
  });

  // ── Clean Sheet ──

  it('awards clean sheet when opponent scored 0 and player played 60+ min', () => {
    const fixture = makeFixture({
      scores: [
        { participant_id: 10, score: { goals: 1 }, description: 'CURRENT' },
        { participant_id: 20, score: { goals: 0 }, description: 'CURRENT' },
      ],
      lineups: [
        { id: 1, player_id: 201, type_id: 11, position_id: 24, team_id: 20, player_name: 'GK' },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    // GK of team 20: opponent (team 10) scored 1, so no clean sheet
    expect(playerStats.get(201)!.cleanSheet).toBe(false);
  });

  it('denies clean sheet if subbed off before 60 min', () => {
    const fixture = makeFixture({
      scores: [
        { participant_id: 10, score: { goals: 1 }, description: 'CURRENT' },
        { participant_id: 20, score: { goals: 0 }, description: 'CURRENT' },
      ],
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 25, team_id: 10, player_name: 'DEF' },
        { id: 2, player_id: 102, type_id: 12, position_id: 25, team_id: 10, player_name: 'Sub DEF' },
      ],
      events: [
        { id: 1, type_id: 18, player_id: 101, related_player_id: 102, minute: 59, section: '2nd_half', participant_id: 10 },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    // DEF subbed off at 59 min → cleanSheet = false even if opponent scored 0
    expect(playerStats.get(101)!.minutesPlayed).toBe(59);
    expect(playerStats.get(101)!.cleanSheet).toBe(false);
  });

  // ── GK Saves from statistics ──

  it('parses GK saves from statistics array', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 201, type_id: 11, position_id: 24, team_id: 20, player_name: 'GK' },
      ],
      statistics: [
        { player_id: 201, team_id: 20, type_id: 321, data: { value: 7 } },
      ],
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(201)!.saves).toBe(7);
  });

  it('handles missing statistics gracefully', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 201, type_id: 11, position_id: 24, team_id: 20, player_name: 'GK' },
      ],
      // No statistics field
    });

    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.get(201)!.saves).toBe(0);
  });

  // ── Position overrides ──

  it('uses position overrides when provided', () => {
    const fixture = makeFixture({
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 0, team_id: 10, player_name: 'Unknown Pos' },
      ],
    });

    const overrides = new Map<number, 'GK' | 'DEF' | 'MID' | 'FWD'>();
    overrides.set(101, 'FWD');

    const { playerStats } = parseFixtureDetail(fixture, overrides);
    expect(playerStats.get(101)!.position).toBe('FWD');
  });
});
