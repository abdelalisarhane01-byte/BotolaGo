/**
 * Botola Go — Proprietary Player Rating Algorithm
 *
 * Position-aware, per-match rating system (0–100).
 * 4 components: Attacking, Defending, Possession & Passing, Discipline & Impact.
 * Each component scores 0–25, summed and clamped to 0–100.
 */

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MatchStats {
  goals: number;
  assists: number;
  shotsOnTarget: number;
  keyPasses: number;
  dribblesSuccess: number;
  tackles: number;
  interceptions: number;
  clearances: number;
  blocks: number;
  aerialsWon: number;
  saves: number;
  insideBoxSaves: number;
  passAccuracy: number;
  accuratePasses: number;
  totalCrosses: number;
  crossesAccuracy: number;
  duelsTotal: number;
  duelsWon: number;
  minutesPlayed: number;
  yellowCards: number;
  redCards: number;
  yellowRedCards: number;
  ownGoals: number;
  penScored: number;
  penMissed: number;
  penSaved: number;
  penConceded: number;
  foulDrawn: number;
  dispossessed: number;
  dribbledPast: number;
  goalsConceded: number;
  cleanSheet: boolean;
}

export type RatingPosition = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface RatingBreakdown {
  attacking: number;
  defending: number;
  possession: number;
  discipline: number;
  total: number;
}

export interface RatingTier {
  label: string;
  color: string;
}

// ─── Position Weights ───────────────────────────────────────────────────────

const ATTACKING_WEIGHTS: Record<RatingPosition, Record<string, number>> = {
  FWD: { goals: 10, assists: 6, shotsOnTarget: 4, keyPasses: 3, dribblesSuccess: 2 },
  MID: { goals: 8, assists: 7, shotsOnTarget: 3, keyPasses: 5, dribblesSuccess: 2 },
  DEF: { goals: 6, assists: 5, shotsOnTarget: 1, keyPasses: 3, dribblesSuccess: 1 },
  GK:  { goals: 4, assists: 2, shotsOnTarget: 0, keyPasses: 1, dribblesSuccess: 0 },
};

const DEFENDING_WEIGHTS: Record<RatingPosition, Record<string, number>> = {
  FWD: { tackles: 1, interceptions: 1, clearances: 0, blocks: 1, aerialsWon: 1, saves: 0, insideBoxSaves: 0 },
  MID: { tackles: 4, interceptions: 4, clearances: 2, blocks: 3, aerialsWon: 3, saves: 0, insideBoxSaves: 0 },
  DEF: { tackles: 6, interceptions: 6, clearances: 6, blocks: 5, aerialsWon: 5, saves: 0, insideBoxSaves: 0 },
  GK:  { tackles: 0, interceptions: 0, clearances: 2, blocks: 1, aerialsWon: 1, saves: 10, insideBoxSaves: 8 },
};

const POSSESSION_WEIGHTS: Record<RatingPosition, Record<string, number>> = {
  FWD: { passAccuracy: 3, accuratePasses: 2, keyPasses: 4, crossesAccuracy: 3, duelsWonPct: 3 },
  MID: { passAccuracy: 7, accuratePasses: 5, keyPasses: 6, crossesAccuracy: 3, duelsWonPct: 4 },
  DEF: { passAccuracy: 5, accuratePasses: 4, keyPasses: 2, crossesAccuracy: 2, duelsWonPct: 4 },
  GK:  { passAccuracy: 4, accuratePasses: 2, keyPasses: 0, crossesAccuracy: 0, duelsWonPct: 1 },
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

// ─── Component Calculators ──────────────────────────────────────────────────

function calculateAttacking(stats: MatchStats, position: RatingPosition): number {
  const w = ATTACKING_WEIGHTS[position];
  const raw =
    (stats.goals * 5.0 * w.goals) +
    (stats.assists * 4.0 * w.assists) +
    (stats.shotsOnTarget * 1.5 * w.shotsOnTarget) +
    (stats.keyPasses * 1.5 * w.keyPasses) +
    (stats.dribblesSuccess * 1.0 * w.dribblesSuccess);

  const maxPossible = (3 * 5.0 * w.goals) + (3 * 4.0 * w.assists) +
    (6 * 1.5 * w.shotsOnTarget) + (5 * 1.5 * w.keyPasses) + (8 * 1.0 * w.dribblesSuccess);

  return clamp(0, 25, (raw / Math.max(maxPossible, 1)) * 25);
}

function calculateDefending(stats: MatchStats, position: RatingPosition): number {
  const w = DEFENDING_WEIGHTS[position];
  const raw =
    (stats.tackles * 1.5 * w.tackles) +
    (stats.interceptions * 2.0 * w.interceptions) +
    (stats.clearances * 1.0 * w.clearances) +
    (stats.blocks * 2.0 * w.blocks) +
    (stats.aerialsWon * 1.0 * w.aerialsWon) +
    (stats.saves * 3.0 * w.saves) +
    (stats.insideBoxSaves * 4.0 * w.insideBoxSaves);

  const maxPossible = (6 * 1.5 * w.tackles) + (5 * 2.0 * w.interceptions) +
    (10 * 1.0 * w.clearances) + (4 * 2.0 * w.blocks) + (6 * 1.0 * w.aerialsWon) +
    (8 * 3.0 * w.saves) + (5 * 4.0 * w.insideBoxSaves);

  return clamp(0, 25, (raw / Math.max(maxPossible, 1)) * 25);
}

function calculatePossession(stats: MatchStats, position: RatingPosition): number {
  const w = POSSESSION_WEIGHTS[position];
  const duelsWonPct = stats.duelsTotal > 0 ? stats.duelsWon / stats.duelsTotal : 0;
  const crossesPct = stats.totalCrosses > 0 ? stats.crossesAccuracy / stats.totalCrosses : 0;

  const raw =
    ((stats.passAccuracy / 100) * w.passAccuracy * 3.0) +
    (Math.min(stats.accuratePasses / 50, 1.0) * w.accuratePasses * 2.5) +
    (stats.keyPasses * w.keyPasses * 1.5) +
    (crossesPct * w.crossesAccuracy * 2.0) +
    (duelsWonPct * w.duelsWonPct * 2.5);

  const maxPossible = (1.0 * w.passAccuracy * 3.0) + (1.0 * w.accuratePasses * 2.5) +
    (5 * w.keyPasses * 1.5) + (1.0 * w.crossesAccuracy * 2.0) + (1.0 * w.duelsWonPct * 2.5);

  return clamp(0, 25, (raw / Math.max(maxPossible, 1)) * 25);
}

function calculateDiscipline(stats: MatchStats, position: RatingPosition): number {
  let score = 15; // Base

  // Bonuses
  if (stats.cleanSheet && (position === 'GK' || position === 'DEF')) score += 4;
  if (stats.cleanSheet && position === 'MID') score += 2;
  if (stats.minutesPlayed >= 90) score += 2;
  else if (stats.minutesPlayed >= 60) score += 1;
  score += stats.penScored * 2;
  if (position === 'GK') score += stats.penSaved * 5;
  score += Math.min(stats.foulDrawn * 0.5, 3);

  // Penalties
  score -= stats.yellowCards * 2;
  score -= stats.redCards * 8;
  score -= stats.yellowRedCards * 6;
  score -= stats.ownGoals * 5;
  score -= stats.penMissed * 3;
  score -= stats.penConceded * 3;
  score -= Math.min(stats.dispossessed * 0.5, 3);

  if (position === 'DEF' || position === 'GK') {
    score -= Math.min(stats.dribbledPast * 1.0, 4);
  }
  if (position === 'GK') {
    score -= Math.min(stats.goalsConceded * 2, 8);
  }

  return clamp(0, 25, score);
}

// ─── Main Rating Function ───────────────────────────────────────────────────

export function calculateMatchRating(stats: MatchStats, position: RatingPosition): RatingBreakdown {
  const attacking = calculateAttacking(stats, position);
  const defending = calculateDefending(stats, position);
  const possession = calculatePossession(stats, position);
  const discipline = calculateDiscipline(stats, position);

  const total = clamp(0, 100, Math.round(attacking + defending + possession + discipline));

  return { attacking, defending, possession, discipline, total };
}

// ─── Season Rating (Weighted Rolling Average) ───────────────────────────────

export function calculateSeasonRating(matchRatings: number[]): number | null {
  if (matchRatings.length < 3) return null;

  // Most recent first
  const sorted = [...matchRatings].reverse();
  const weights = sorted.map((_, i) => {
    if (i === 0) return 1.0;
    if (i === 1) return 0.9;
    if (i === 2) return 0.85;
    if (i === 3) return 0.8;
    if (i === 4) return 0.75;
    return 0.7;
  });

  const weightedSum = sorted.reduce((sum, rating, i) => sum + rating * weights[i], 0);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  return Math.round(weightedSum / totalWeight);
}

// ─── Rating Tier ────────────────────────────────────────────────────────────

export function getRatingTier(rating: number): RatingTier {
  if (rating >= 85) return { label: 'World Class', color: '#3182CE' };
  if (rating >= 70) return { label: 'Very Good', color: '#2F855A' };
  if (rating >= 55) return { label: 'Good', color: '#38A169' };
  if (rating >= 45) return { label: 'Average', color: '#D69E2E' };
  if (rating >= 30) return { label: 'Below Average', color: '#DD6B20' };
  return { label: 'Poor', color: '#E53E3E' };
}

// ─── SportMonks Lineup → MatchStats Mapper ──────────────────────────────────

export function mapLineupToMatchStats(lineup: any, teamConceded: number): MatchStats {
  const s = lineup.stats || lineup.details || {};
  const goals = s.goals || {};
  const shots = s.shots || {};
  const passing = s.passing || {};
  const dribbles = s.dribbles || {};
  const duels = s.duels || {};
  const fouls = s.fouls || {};
  const cards = s.cards || {};
  const other = s.other || {};

  return {
    goals: goals.scored || 0,
    assists: goals.assists || 0,
    shotsOnTarget: shots.shots_on_goal || 0,
    keyPasses: passing.key_passes || 0,
    dribblesSuccess: dribbles.success || 0,
    tackles: other.tackles || 0,
    interceptions: other.interceptions || 0,
    clearances: other.clearances || 0,
    blocks: other.blocks || 0,
    aerialsWon: other.aerials_won || 0,
    saves: other.saves || 0,
    insideBoxSaves: other.inside_box_saves || 0,
    passAccuracy: passing.passes_accuracy || 0,
    accuratePasses: passing.accurate_passes || 0,
    totalCrosses: passing.total_crosses || 0,
    crossesAccuracy: passing.crosses_accuracy || 0,
    duelsTotal: duels.total || 0,
    duelsWon: duels.won || 0,
    minutesPlayed: other.minutes || 0,
    yellowCards: cards.yellowcards || 0,
    redCards: cards.redcards || 0,
    yellowRedCards: cards.yellowredcards || 0,
    ownGoals: goals.owngoals || 0,
    penScored: other.pen_scored || 0,
    penMissed: other.pen_missed || 0,
    penSaved: other.pen_saved || 0,
    penConceded: other.pen_committed || 0,
    foulDrawn: fouls.drawn || 0,
    dispossessed: other.dispossesed || 0, // SportMonks typo
    dribbledPast: dribbles.dribbled_past || 0,
    goalsConceded: goals.conceded || teamConceded || 0,
    cleanSheet: teamConceded === 0,
  };
}

// ─── Position Mapper ────────────────────────────────────────────────────────

export function mapPositionToRating(positionName: string): RatingPosition {
  const lower = (positionName || '').toLowerCase();
  if (lower.includes('goalkeeper') || lower.includes('goalie') || lower === 'gk') return 'GK';
  if (lower.includes('defender') || lower.includes('back') || lower === 'def') return 'DEF';
  if (lower.includes('midfielder') || lower.includes('midfield') || lower === 'mid') return 'MID';
  return 'FWD';
}
