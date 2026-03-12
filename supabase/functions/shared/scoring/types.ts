/**
 * Shared types for the canonical fantasy scoring engine.
 * Used by both the Edge Function and unit tests.
 */

// ─── Fantasy Position ───────────────────────────────────────────────────

export type Position = "GK" | "DEF" | "MID" | "FWD";

// ─── SportMonks Constants ───────────────────────────────────────────────

export const EVENT_TYPES = {
  GOAL: 14,
  OWN_GOAL: 15,
  PENALTY_GOAL: 16,
  MISSED_PENALTY: 17,
  SUBSTITUTION: 18,
  YELLOW_CARD: 19,
  RED_CARD: 20,
  YELLOW_RED: 21,
} as const;

export const LINEUP_TYPES = {
  STARTING: 11,
  BENCH: 12,
} as const;

export const STAT_TYPES = {
  SAVES: 321,
} as const;

/** SportMonks position type IDs → fantasy position */
export const POSITION_MAP: Record<number, Position> = {
  24: "GK",
  25: "DEF", 148: "DEF", 154: "DEF", 155: "DEF",
  26: "MID", 149: "MID", 150: "MID", 153: "MID", 157: "MID", 158: "MID",
  27: "FWD", 151: "FWD", 152: "FWD", 156: "FWD", 163: "FWD",
};

/** Fixture states that indicate a finished match */
export const FINISHED_STATES = ["FT", "AET", "FT_PEN"];

/** Fixture states that indicate a postponed/cancelled match */
export const SKIPPED_STATES = ["POSTP", "CANC", "ABAN", "SUSP", "WO", "AWARDED"];

// ─── Normalized Player Stats (output of eventParser) ────────────────────

export interface NormalizedPlayerStats {
  playerId: number;
  position: Position;
  teamId: number;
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
  goalsConceded: number;
  cleanSheet: boolean;
}

// ─── Scoring Rules (loaded from DB or defaults) ─────────────────────────

export interface ScoringRules {
  MINUTES_60_PLUS: number;
  MINUTES_1_TO_59: number;
  GOAL: Record<Position, number>;
  ASSIST: number;
  CLEAN_SHEET: Record<Position, number>;
  SAVES_PER_3: number;
  PENALTY_SAVED: number;
  PENALTY_MISSED: number;
  GOALS_CONCEDED_PER_2: number;
  YELLOW_CARD: number;
  RED_CARD: number;
  OWN_GOAL: number;
  BONUS_1ST: number;
  BONUS_2ND: number;
  BONUS_3RD: number;
}

/** FPL-standard defaults used when no DB rules are found */
export const DEFAULT_SCORING_RULES: ScoringRules = {
  MINUTES_60_PLUS: 2,
  MINUTES_1_TO_59: 1,
  GOAL: { GK: 6, DEF: 6, MID: 5, FWD: 4 },
  ASSIST: 3,
  CLEAN_SHEET: { GK: 4, DEF: 4, MID: 1, FWD: 0 },
  SAVES_PER_3: 1,
  PENALTY_SAVED: 5,
  PENALTY_MISSED: -2,
  GOALS_CONCEDED_PER_2: -1,
  YELLOW_CARD: -1,
  RED_CARD: -3,
  OWN_GOAL: -2,
  BONUS_1ST: 3,
  BONUS_2ND: 2,
  BONUS_3RD: 1,
};

// ─── Points Result (output of pointsCalculator) ─────────────────────────

export interface PointsBreakdown {
  appearance: number;
  goals: number;
  assists: number;
  cleanSheet: number;
  saves: number;
  penaltySaved: number;
  penaltyMissed: number;
  goalsConceded: number;
  yellowCard: number;
  redCard: number;
  ownGoal: number;
  bonus: number;
}

export interface PointsResult {
  playerId: number;
  position: Position;
  breakdown: PointsBreakdown;
  totalBeforeBonus: number;
  bonus: number;
  total: number;
  rawStats: NormalizedPlayerStats;
}

// ─── SportMonks API Shapes ──────────────────────────────────────────────

export interface SportMonksEvent {
  id: number;
  type_id: number;
  player_id: number;
  related_player_id: number | null;
  minute: number;
  section: string;
  participant_id: number;
}

export interface SportMonksLineup {
  id: number;
  player_id: number;
  type_id: number;
  position_id: number;
  team_id: number;
  player_name: string;
}

export interface SportMonksStatistic {
  player_id: number;
  team_id: number;
  type_id: number;
  data: {
    value: number | boolean | null;
  };
}

export interface FixtureDetail {
  id: number;
  round_id: number;
  state: { short_name: string };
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
  events: SportMonksEvent[];
  lineups: SportMonksLineup[];
  statistics?: SportMonksStatistic[];
}

// ─── Logging ────────────────────────────────────────────────────────────

export interface ScoringLogEntry {
  step: string;
  fixtureId?: number;
  playerId?: number;
  gameweek?: number;
  detail?: string;
  timestamp: string;
}
