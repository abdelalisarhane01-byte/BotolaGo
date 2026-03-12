import { describe, it, expect } from 'vitest';
import { validateFixture } from '../../../supabase/functions/shared/scoring/validator.ts';
import { parseFixtureDetail } from '../../../supabase/functions/shared/scoring/eventParser.ts';
import { scoreAllPlayers } from '../../../supabase/functions/shared/scoring/pointsCalculator.ts';
import { applyBonusPoints } from '../../../supabase/functions/shared/scoring/bonusCalculator.ts';
import { DEFAULT_SCORING_RULES } from '../../../supabase/functions/shared/scoring/types.ts';
import type { FixtureDetail } from '../../../supabase/functions/shared/scoring/types.ts';

const rules = DEFAULT_SCORING_RULES;

/**
 * Full integration test: fixture → validate → parse → score → bonus
 * Simulates the complete scoring pipeline.
 */
describe('Full scoring pipeline', () => {
  it('scores a standard match correctly', () => {
    const fixture: FixtureDetail = {
      id: 5000,
      round_id: 5,
      state: { short_name: 'FT' },
      participants: [
        { id: 10, name: 'Home FC', meta: { location: 'home' } },
        { id: 20, name: 'Away FC', meta: { location: 'away' } },
      ],
      scores: [
        { participant_id: 10, score: { goals: 2 }, description: 'CURRENT' },
        { participant_id: 20, score: { goals: 0 }, description: 'CURRENT' },
      ],
      events: [
        // Goal by home FWD (101), assisted by home MID (103)
        { id: 1, type_id: 14, player_id: 101, related_player_id: 103, minute: 25, section: '1st_half', participant_id: 10 },
        // Penalty goal by home FWD (101)
        { id: 2, type_id: 16, player_id: 101, related_player_id: null, minute: 70, section: '2nd_half', participant_id: 10 },
        // Yellow card for away MID (203)
        { id: 3, type_id: 19, player_id: 203, related_player_id: null, minute: 40, section: '1st_half', participant_id: 20 },
        // Sub: home DEF 102 off at 80, replaced by 104
        { id: 4, type_id: 18, player_id: 102, related_player_id: 104, minute: 80, section: '2nd_half', participant_id: 10 },
      ],
      lineups: [
        // Home team
        { id: 1, player_id: 100, type_id: 11, position_id: 24, team_id: 10, player_name: 'Home GK' },
        { id: 2, player_id: 101, type_id: 11, position_id: 27, team_id: 10, player_name: 'Home FWD' },
        { id: 3, player_id: 102, type_id: 11, position_id: 25, team_id: 10, player_name: 'Home DEF' },
        { id: 4, player_id: 103, type_id: 11, position_id: 26, team_id: 10, player_name: 'Home MID' },
        { id: 5, player_id: 104, type_id: 12, position_id: 25, team_id: 10, player_name: 'Home SUB DEF' },
        // Away team
        { id: 6, player_id: 200, type_id: 11, position_id: 24, team_id: 20, player_name: 'Away GK' },
        { id: 7, player_id: 201, type_id: 11, position_id: 25, team_id: 20, player_name: 'Away DEF' },
        { id: 8, player_id: 203, type_id: 11, position_id: 26, team_id: 20, player_name: 'Away MID' },
        { id: 9, player_id: 204, type_id: 12, position_id: 27, team_id: 20, player_name: 'Away SUB' },
      ],
      statistics: [
        { player_id: 200, team_id: 20, type_id: 321, data: { value: 7 } }, // Away GK: 7 saves
      ],
    };

    // Step 1: Validate
    const validation = validateFixture(fixture);
    expect(validation.valid).toBe(true);

    // Step 2: Parse
    const { playerStats } = parseFixtureDetail(fixture);
    expect(playerStats.size).toBe(9);

    // Step 3: Score
    const results = scoreAllPlayers(playerStats, rules);

    // Step 4: Bonus
    applyBonusPoints(results, rules);

    // ── Verify specific players ──

    // Home GK (100): 90 min, clean sheet, no saves in stats
    const homeGK = results.get(100)!;
    expect(homeGK.breakdown.appearance).toBe(2);
    expect(homeGK.breakdown.cleanSheet).toBe(4);
    expect(homeGK.breakdown.goalsConceded).toBe(0); // opponent scored 0

    // Home FWD (101): 90 min, 2 goals (1 regular + 1 penalty)
    const homeFWD = results.get(101)!;
    expect(homeFWD.breakdown.appearance).toBe(2);
    expect(homeFWD.breakdown.goals).toBe(8); // 2 * 4 (FWD)
    expect(homeFWD.breakdown.cleanSheet).toBe(0); // FWD gets 0 for clean sheet

    // Home DEF (102): subbed off at 80 min → 80 min, clean sheet
    const homeDEF = results.get(102)!;
    expect(homeDEF.rawStats.minutesPlayed).toBe(80);
    expect(homeDEF.breakdown.appearance).toBe(2);
    expect(homeDEF.breakdown.cleanSheet).toBe(4);

    // Home MID (103): 90 min, 1 assist, clean sheet
    const homeMID = results.get(103)!;
    expect(homeMID.breakdown.assists).toBe(3);
    expect(homeMID.breakdown.cleanSheet).toBe(1);

    // Home SUB DEF (104): subbed on at 80 → 10 min
    const homeSUB = results.get(104)!;
    expect(homeSUB.rawStats.minutesPlayed).toBe(10);
    expect(homeSUB.breakdown.appearance).toBe(1); // < 60 min
    expect(homeSUB.breakdown.cleanSheet).toBe(0); // < 60 min

    // Away GK (200): 90 min, 7 saves, 2 goals conceded
    const awayGK = results.get(200)!;
    expect(awayGK.breakdown.appearance).toBe(2);
    expect(awayGK.breakdown.saves).toBe(2); // floor(7/3) = 2
    expect(awayGK.breakdown.goalsConceded).toBe(-1); // floor(2/2) * -1
    expect(awayGK.breakdown.cleanSheet).toBe(0); // conceded 2

    // Away MID (203): 90 min, yellow card
    const awayMID = results.get(203)!;
    expect(awayMID.breakdown.yellowCard).toBe(-1);

    // Away SUB (204): bench, never came on
    const awaySUB = results.get(204)!;
    expect(awaySUB.rawStats.minutesPlayed).toBe(0);
    expect(awaySUB.total).toBe(0);

    // ── Bonus: Home FWD (101) should have highest BPS ──
    // 101: 2 + 8 = 10 (appearance + goals)
    // 100: 2 + 4 = 6 (appearance + clean sheet)
    // 103: 2 + 3 + 1 = 6 (appearance + assist + cs)
    // 102: 2 + 4 = 6 (appearance + clean sheet)
    // FWD gets 3 bonus, the three tied at 6 get 2 each
    expect(homeFWD.bonus).toBe(3);
  });

  it('handles postponed match correctly', () => {
    const fixture: FixtureDetail = {
      id: 5001,
      round_id: 5,
      state: { short_name: 'POSTP' },
      participants: [],
      scores: [],
      events: [],
      lineups: [],
    };

    const validation = validateFixture(fixture);
    expect(validation.valid).toBe(false);
    expect(validation.skipped).toBe(true);
    expect(validation.skipReason).toContain('POSTP');
  });

  it('is idempotent: scoring same fixture twice produces identical results', () => {
    const fixture: FixtureDetail = {
      id: 5002,
      round_id: 5,
      state: { short_name: 'FT' },
      participants: [
        { id: 10, name: 'Home', meta: { location: 'home' } },
        { id: 20, name: 'Away', meta: { location: 'away' } },
      ],
      scores: [
        { participant_id: 10, score: { goals: 1 }, description: 'CURRENT' },
        { participant_id: 20, score: { goals: 1 }, description: 'CURRENT' },
      ],
      events: [
        { id: 1, type_id: 14, player_id: 101, related_player_id: null, minute: 30, section: '1st_half', participant_id: 10 },
        { id: 2, type_id: 14, player_id: 201, related_player_id: null, minute: 60, section: '2nd_half', participant_id: 20 },
      ],
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 27, team_id: 10, player_name: 'FWD 1' },
        { id: 2, player_id: 201, type_id: 11, position_id: 27, team_id: 20, player_name: 'FWD 2' },
      ],
    };

    // Run 1
    const { playerStats: stats1 } = parseFixtureDetail(fixture);
    const results1 = scoreAllPlayers(stats1, rules);
    applyBonusPoints(results1, rules);

    // Run 2
    const { playerStats: stats2 } = parseFixtureDetail(fixture);
    const results2 = scoreAllPlayers(stats2, rules);
    applyBonusPoints(results2, rules);

    // Compare
    for (const [playerId, r1] of results1) {
      const r2 = results2.get(playerId)!;
      expect(r1.total).toBe(r2.total);
      expect(r1.bonus).toBe(r2.bonus);
      expect(r1.breakdown).toEqual(r2.breakdown);
    }
  });

  it('handles match with all null/missing data gracefully', () => {
    const fixture: FixtureDetail = {
      id: 5003,
      round_id: 5,
      state: { short_name: 'FT' },
      participants: [
        { id: 10, name: 'Home', meta: { location: 'home' } },
        { id: 20, name: 'Away', meta: { location: 'away' } },
      ],
      scores: [],
      events: [],
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'Player' },
      ],
    };

    const validation = validateFixture(fixture);
    expect(validation.valid).toBe(true);

    const { playerStats } = parseFixtureDetail(fixture);
    const results = scoreAllPlayers(playerStats, rules);

    // Player gets appearance + clean sheet (MID=1, no goals conceded with empty scores)
    const player = results.get(101)!;
    expect(player.breakdown.appearance).toBe(2);
    expect(player.breakdown.cleanSheet).toBe(1); // MID clean sheet
    expect(player.totalBeforeBonus).toBe(3);
  });

  it('correctly scores yellow-red card scenario end-to-end', () => {
    const fixture: FixtureDetail = {
      id: 5004,
      round_id: 5,
      state: { short_name: 'FT' },
      participants: [
        { id: 10, name: 'Home', meta: { location: 'home' } },
        { id: 20, name: 'Away', meta: { location: 'away' } },
      ],
      scores: [
        { participant_id: 10, score: { goals: 1 }, description: 'CURRENT' },
        { participant_id: 20, score: { goals: 0 }, description: 'CURRENT' },
      ],
      events: [
        // Player 101: first yellow at 30 min
        { id: 1, type_id: 19, player_id: 101, related_player_id: null, minute: 30, section: '1st_half', participant_id: 10 },
        // Player 101: second yellow → yellow-red at 75 min
        { id: 2, type_id: 21, player_id: 101, related_player_id: null, minute: 75, section: '2nd_half', participant_id: 10 },
      ],
      lineups: [
        { id: 1, player_id: 101, type_id: 11, position_id: 26, team_id: 10, player_name: 'MID' },
      ],
    };

    const { playerStats } = parseFixtureDetail(fixture);
    const results = scoreAllPlayers(playerStats, rules);

    const player = results.get(101)!;
    // Yellow (type 19): -1
    // Yellow-red (type 21): -3 (treated as red only)
    // Total cards: -1 + -3 = -4
    // Appearance: +2 (90 min)
    // Clean sheet (MID, opponent scored 0, 60+ min): +1
    expect(player.breakdown.yellowCard).toBe(-1);
    expect(player.breakdown.redCard).toBe(-3);
    expect(player.breakdown.appearance).toBe(2);
    expect(player.breakdown.cleanSheet).toBe(1);
    expect(player.totalBeforeBonus).toBe(2 + 1 + (-1) + (-3)); // -1
  });
});
