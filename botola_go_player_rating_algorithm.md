# Botola Go — Proprietary Player Rating Algorithm

## Overview

A weighted, position-aware rating system that scores every Botola Pro player **0–100** after each match. This is Botola Go's competitive advantage — no other Moroccan football app has this.

**Key principles:**
- Position-aware: A goalkeeper isn't judged on dribbles, a striker isn't judged on saves
- Per-match + rolling season average
- Penalties for negative actions (red cards, own goals, errors)
- Normalized against league averages so ratings are meaningful
- Updates automatically after every match via SportMonks lineup stats

---

## Data Source: SportMonks Lineup Stats

SportMonks provides per-match player stats via the `lineups` include on fixtures. Each player's stats object contains:

```json
{
  "goals": { "scored", "assists", "conceded", "owngoals" },
  "shots": { "shots_total", "shots_on_goal" },
  "passing": { "passes", "accurate_passes", "passes_accuracy", "key_passes", "total_crosses", "crosses_accuracy" },
  "dribbles": { "attempts", "success", "dribbled_past" },
  "duels": { "total", "won" },
  "fouls": { "drawn", "committed" },
  "cards": { "yellowcards", "redcards", "yellowredcards" },
  "other": { "tackles", "blocks", "interceptions", "clearances", "aerials_won", "saves", "inside_box_saves", "pen_scored", "pen_missed", "pen_saved", "dispossesed", "hit_woodwork", "minutes" }
}
```

Also available: `rating` (SportMonks' own rating, 0-10 scale) — we use this as a sanity check but NOT as our rating.

---

## Position Categories

| Category | Positions | Focus |
|----------|-----------|-------|
| **GK** | Goalkeeper | Saves, clean sheets, distribution |
| **DEF** | Centre-back, Full-back, Wing-back | Tackles, interceptions, clearances, aerial duels |
| **MID** | Central midfield, Defensive mid, Attacking mid | Passing, key passes, tackles, dribbles |
| **FWD** | Striker, Winger | Goals, assists, shots on target, dribbles |

---

## Rating Components

### 1. ATTACKING Component (0–25 points)

| Stat | FWD Weight | MID Weight | DEF Weight | GK Weight |
|------|-----------|-----------|-----------|----------|
| Goals scored | 10 | 8 | 6 | 4 |
| Assists | 6 | 7 | 5 | 2 |
| Shots on target | 4 | 3 | 1 | 0 |
| Key passes | 3 | 5 | 3 | 1 |
| Dribbles successful | 2 | 2 | 1 | 0 |

**Calculation:**
```
attacking_raw = Σ (stat_value × weight × multiplier)

Multipliers per stat:
- Goals: 5.0 points per goal
- Assists: 4.0 points per assist
- Shots on target: 1.5 per shot
- Key passes: 1.5 per key pass
- Dribbles successful: 1.0 per dribble

attacking_score = min(25, attacking_raw × position_weight_sum / max_possible)
```

### 2. DEFENDING Component (0–25 points)

| Stat | FWD Weight | MID Weight | DEF Weight | GK Weight |
|------|-----------|-----------|-----------|----------|
| Tackles | 1 | 4 | 6 | 0 |
| Interceptions | 1 | 4 | 6 | 0 |
| Clearances | 0 | 2 | 6 | 2 |
| Blocks | 1 | 3 | 5 | 1 |
| Aerial duels won | 1 | 3 | 5 | 1 |
| Saves | 0 | 0 | 0 | 10 |
| Inside box saves | 0 | 0 | 0 | 8 |

**Calculation:**
```
defending_raw = Σ (stat_value × weight × multiplier)

Multipliers per stat:
- Tackles: 1.5 per tackle
- Interceptions: 2.0 per interception
- Clearances: 1.0 per clearance
- Blocks: 2.0 per block
- Aerial duels won: 1.0 per aerial won
- Saves: 3.0 per save
- Inside box saves: 4.0 per save

defending_score = min(25, defending_raw × position_weight_sum / max_possible)
```

### 3. POSSESSION & PASSING Component (0–25 points)

| Stat | FWD Weight | MID Weight | DEF Weight | GK Weight |
|------|-----------|-----------|-----------|----------|
| Pass accuracy % | 3 | 7 | 5 | 4 |
| Total accurate passes | 2 | 5 | 4 | 2 |
| Key passes | 4 | 6 | 2 | 0 |
| Crosses accuracy | 3 | 3 | 2 | 0 |
| Duels won % | 3 | 4 | 4 | 1 |

**Calculation:**
```
pass_accuracy_score = (passes_accuracy / 100) × weight × 3.0
accurate_passes_score = min(accurate_passes / 50, 1.0) × weight × 2.5
key_passes_score = key_passes × weight × 1.5
crosses_score = (crosses_accuracy / max(total_crosses, 1)) × weight × 2.0
duels_score = (duels_won / max(duels_total, 1)) × weight × 2.5

possession_score = min(25, sum_of_above)
```

### 4. DISCIPLINE & IMPACT Component (0–25 points)

**Base: Start at 15/25, add bonuses, subtract penalties**

| Factor | Points |
|--------|--------|
| **Bonuses** | |
| Clean sheet (GK/DEF) | +4 |
| Clean sheet (MID) | +2 |
| 90 minutes played | +2 |
| 60-89 minutes played | +1 |
| Penalty scored | +2 |
| Penalty saved (GK) | +5 |
| Fouls drawn (per foul) | +0.5 (max +3) |
| **Penalties** | |
| Yellow card | -2 |
| Red card | -8 |
| Yellow→Red | -6 |
| Own goal | -5 |
| Penalty missed | -3 |
| Penalty conceded | -3 |
| Dispossessed (per) | -0.5 (max -3) |
| Dribbled past (per, DEF/GK) | -1.0 (max -4) |
| Goals conceded (GK, per goal) | -2 (max -8) |

```
discipline_score = clamp(0, 25, 15 + bonuses - penalties)
```

---

## Final Rating Formula

```
MATCH_RATING = ATTACKING + DEFENDING + POSSESSION + DISCIPLINE

// Clamp to 0–100
MATCH_RATING = clamp(0, 100, MATCH_RATING)
```

### Season Rating (Rolling Average)

```
SEASON_RATING = weighted_average(last_N_match_ratings)

Weights (recency bias):
- Last match: weight 1.0
- 2nd last: weight 0.9
- 3rd last: weight 0.85
- 4th last: weight 0.8
- 5th last: weight 0.75
- 6th+: weight 0.7

SEASON_RATING = Σ(match_rating × weight) / Σ(weights)
```

Minimum 3 matches required for a season rating. Below 3 matches, show "N/A" or match rating only.

---

## Rating Tiers (for UI color coding)

| Range | Tier | Color | Badge |
|-------|------|-------|-------|
| 0–29 | Poor | Red (#E53E3E) | 🔴 |
| 30–44 | Below Average | Orange (#DD6B20) | 🟠 |
| 45–54 | Average | Yellow (#D69E2E) | 🟡 |
| 55–69 | Good | Light Green (#38A169) | 🟢 |
| 70–84 | Very Good | Green (#2F855A) | 💚 |
| 85–100 | World Class | Blue (#3182CE) | 💙 |

*(Note: Current MVP uses 4 tiers. This expands to 6 for more nuance.)*

---

## Implementation

### Service: `src/services/ratingService.ts`

```typescript
interface MatchStats {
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

type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

// Position weights for each component
const ATTACKING_WEIGHTS: Record<Position, Record<string, number>> = {
  FWD: { goals: 10, assists: 6, shotsOnTarget: 4, keyPasses: 3, dribblesSuccess: 2 },
  MID: { goals: 8, assists: 7, shotsOnTarget: 3, keyPasses: 5, dribblesSuccess: 2 },
  DEF: { goals: 6, assists: 5, shotsOnTarget: 1, keyPasses: 3, dribblesSuccess: 1 },
  GK:  { goals: 4, assists: 2, shotsOnTarget: 0, keyPasses: 1, dribblesSuccess: 0 },
};

const DEFENDING_WEIGHTS: Record<Position, Record<string, number>> = {
  FWD: { tackles: 1, interceptions: 1, clearances: 0, blocks: 1, aerialsWon: 1, saves: 0, insideBoxSaves: 0 },
  MID: { tackles: 4, interceptions: 4, clearances: 2, blocks: 3, aerialsWon: 3, saves: 0, insideBoxSaves: 0 },
  DEF: { tackles: 6, interceptions: 6, clearances: 6, blocks: 5, aerialsWon: 5, saves: 0, insideBoxSaves: 0 },
  GK:  { tackles: 0, interceptions: 0, clearances: 2, blocks: 1, aerialsWon: 1, saves: 10, insideBoxSaves: 8 },
};

const POSSESSION_WEIGHTS: Record<Position, Record<string, number>> = {
  FWD: { passAccuracy: 3, accuratePasses: 2, keyPasses: 4, crossesAccuracy: 3, duelsWonPct: 3 },
  MID: { passAccuracy: 7, accuratePasses: 5, keyPasses: 6, crossesAccuracy: 3, duelsWonPct: 4 },
  DEF: { passAccuracy: 5, accuratePasses: 4, keyPasses: 2, crossesAccuracy: 2, duelsWonPct: 4 },
  GK:  { passAccuracy: 4, accuratePasses: 2, keyPasses: 0, crossesAccuracy: 0, duelsWonPct: 1 },
};

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

function calculateAttacking(stats: MatchStats, position: Position): number {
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

function calculateDefending(stats: MatchStats, position: Position): number {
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

function calculatePossession(stats: MatchStats, position: Position): number {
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

function calculateDiscipline(stats: MatchStats, position: Position): number {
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

// ============ MAIN FUNCTION ============

export function calculateMatchRating(stats: MatchStats, position: Position): number {
  const attacking = calculateAttacking(stats, position);
  const defending = calculateDefending(stats, position);
  const possession = calculatePossession(stats, position);
  const discipline = calculateDiscipline(stats, position);

  const total = attacking + defending + possession + discipline;
  return clamp(0, 100, Math.round(total));
}

// ============ SEASON RATING ============

export function calculateSeasonRating(matchRatings: number[]): number | null {
  if (matchRatings.length < 3) return null; // Need minimum 3 matches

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

// ============ RATING TIER ============

export function getRatingTier(rating: number) {
  if (rating >= 85) return { label: 'World Class', color: '#3182CE', emoji: '💙' };
  if (rating >= 70) return { label: 'Very Good', color: '#2F855A', emoji: '💚' };
  if (rating >= 55) return { label: 'Good', color: '#38A169', emoji: '🟢' };
  if (rating >= 45) return { label: 'Average', color: '#D69E2E', emoji: '🟡' };
  if (rating >= 30) return { label: 'Below Average', color: '#DD6B20', emoji: '🟠' };
  return { label: 'Poor', color: '#E53E3E', emoji: '🔴' };
}
```

### Mapping SportMonks Stats → MatchStats

```typescript
// Extract from SportMonks lineup data
export function mapLineupToMatchStats(lineup: any, teamConceded: number): MatchStats {
  const s = lineup.stats || {};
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
    dispossessed: other.dispossesed || 0, // Note: SportMonks typo "dispossesed"
    dribbledPast: dribbles.dribbled_past || 0,
    goalsConceded: goals.conceded || teamConceded || 0,
    cleanSheet: teamConceded === 0,
  };
}

// Map SportMonks position to our categories
export function mapPosition(positionName: string): Position {
  const lower = positionName?.toLowerCase() || '';
  if (lower.includes('goalkeeper') || lower.includes('goalie')) return 'GK';
  if (lower.includes('defender') || lower.includes('back')) return 'DEF';
  if (lower.includes('midfielder') || lower.includes('midfield')) return 'MID';
  return 'FWD'; // attacker, striker, winger, forward
}
```

---

## Automation: Post-Match Rating Pipeline

After every Botola Pro match ends (state = FT), run this:

```typescript
async function processMatchRatings(fixtureId: number) {
  // 1. Fetch fixture with lineups
  const match = await fetchMatchDetail(fixtureId);
  // match.lineups contains all players with stats

  // 2. Determine goals conceded per team
  const homeTeam = match.participants.find(p => p.meta.location === 'home');
  const awayTeam = match.participants.find(p => p.meta.location === 'away');
  const homeGoals = /* extract from scores */;
  const awayGoals = /* extract from scores */;

  // 3. Rate each player
  for (const lineup of match.lineups) {
    const teamConceded = lineup.team_id === homeTeam.id ? awayGoals : homeGoals;
    const stats = mapLineupToMatchStats(lineup, teamConceded);
    const position = mapPosition(lineup.position);
    const rating = calculateMatchRating(stats, position);

    // 4. Store in Supabase
    await supabase.from('player_ratings').insert({
      player_id: lineup.player_id,
      match_id: fixtureId,
      rating: rating,
      components: {
        attacking: calculateAttacking(stats, position),
        defending: calculateDefending(stats, position),
        possession: calculatePossession(stats, position),
        discipline: calculateDiscipline(stats, position),
      },
      calculated_at: new Date().toISOString(),
    });

    // 5. Update player's current season rating
    const { data: history } = await supabase
      .from('player_ratings')
      .select('rating')
      .eq('player_id', lineup.player_id)
      .order('calculated_at', { ascending: false })
      .limit(20);

    const seasonRating = calculateSeasonRating(history.map(h => h.rating));

    if (seasonRating !== null) {
      await supabase.from('players').update({
        rating: seasonRating,
        rating_updated_at: new Date().toISOString(),
      }).eq('id', lineup.player_id);
    }
  }
}
```

### When to Run

**Option A (Simple — recommended for MVP):**
- Supabase Edge Function on a CRON schedule
- Runs every hour during match days (Friday, Saturday, Sunday)
- Checks for matches with state = FT that haven't been rated yet

**Option B (Advanced — later):**
- Webhook triggered by SportMonks when match ends
- Immediate rating calculation

---

## Example Ratings

### Elite Forward (hat-trick match)
| Component | Raw | Score |
|-----------|-----|-------|
| Attacking | 3 goals, 1 assist, 4 shots on target | 22/25 |
| Defending | 1 tackle | 2/25 |
| Possession | 85% pass accuracy, 3 key passes | 14/25 |
| Discipline | 90 min, no cards, 2 fouls drawn | 18/25 |
| **TOTAL** | | **56 → scaled: 85** |

### Solid Goalkeeper (clean sheet)
| Component | Raw | Score |
|-----------|-----|-------|
| Attacking | 0 goals, 0 assists | 0/25 |
| Defending | 6 saves, 2 inside box | 22/25 |
| Possession | 78% pass accuracy | 8/25 |
| Discipline | Clean sheet (+4), 90 min (+2), no cards | 21/25 |
| **TOTAL** | | **51 → scaled: 75** |

### Red-carded Defender
| Component | Raw | Score |
|-----------|-----|-------|
| Attacking | 0 goals | 0/25 |
| Defending | 3 tackles, 2 clearances, 1 interception | 12/25 |
| Possession | 72% pass accuracy | 7/25 |
| Discipline | Red card (-8), 35 min, dribbled past 3x (-3) | 4/25 |
| **TOTAL** | | **23 → scaled: 32** |

---

## Premium Feature

**Free users see:** Season rating number + color tier only
**Premium users see:** Full breakdown (4 component scores), match-by-match history graph, comparison tool (compare 2 players side by side), position percentile ("Top 15% of Botola defenders")

This is the #1 reason to subscribe to Botola Go Premium.

---

## Calibration Notes

After the first full matchday of ratings:

1. Check the **distribution** — ideal is roughly bell-curved:
   - ~5% score 85+ (World Class)
   - ~15% score 70-84 (Very Good)
   - ~30% score 55-69 (Good)
   - ~30% score 45-54 (Average)
   - ~15% score 30-44 (Below Average)
   - ~5% score 0-29 (Poor)

2. If ratings cluster too high → increase `maxPossible` denominators
3. If ratings cluster too low → decrease `maxPossible` denominators or increase multipliers
4. Compare against SportMonks' own `rating` field (0-10 scale, multiply by 10) as a sanity check

**Tuning parameters to adjust:**
- Per-stat multipliers (5.0 for goals, 4.0 for assists, etc.)
- Max possible denominators (3 goals max, 6 shots max, etc.)
- Base discipline score (currently 15)
- Recency weights for season average
