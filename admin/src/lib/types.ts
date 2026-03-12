export interface Profile {
  id: string
  username: string
  email: string
  favourite_team_id: number | null
  is_admin: boolean
  blocked: boolean
  blocked_at: string | null
  onboarding_complete: boolean
  created_at: string
}

export interface Player {
  id: number
  name: string
  firstname: string
  lastname: string
  age: number
  nationality: string
  photo_url: string | null
  team_id: number
  position: string
  number: number | null
  rating: number | null
  updated_at: string
}

export interface Team {
  id: number
  name: string
  short_name: string
  logo_url: string | null
  venue_name: string | null
  venue_city: string | null
  founded: number | null
  primary_color: string | null
  updated_at: string
}

export interface Fixture {
  fixture_id: number
  home_team: number
  away_team: number
  home_score: number | null
  away_score: number | null
  round: string
  season_id: number
  starting_at: string
  status: string
  transfer_locked: boolean
}

export interface Article {
  id: string
  title: string
  subtitle: string | null
  content: string
  category: string
  image_url: string | null
  image_color: string | null
  team_id: number | null
  source_name: string | null
  source_url: string | null
  language: string
  teams_mentioned: number[] | null
  is_featured: boolean
  status: string
  reviewed_by: string | null
  reviewed_at: string | null
  scraped_at: string | null
  published_at: string | null
}

export interface ScoringRule {
  id: string
  season_id: number
  rule_key: string
  position: string
  points: number
  description: string | null
  created_at: string
  updated_at: string
}

export interface ScoreCalculationLog {
  id: string
  gameweek: number
  season_id: number
  fixture_id: number
  player_id: number
  position: string
  raw_stats: Record<string, unknown>
  points_breakdown: Record<string, unknown>
  total_points: number
  bonus_points: number
  engine_version: string
  calculated_at: string
}

export interface PlayerGameweekPoints {
  id: string
  player_id: number
  gameweek: number
  season_id: number
  fixture_id: number
  total_points: number
  bonus_points: number
  minutes_played: number
  points_breakdown: Record<string, unknown>
  created_at: string
}

export interface FantasyTeam {
  id: string
  user_id: string
  team_name: string
  player_ids: number[]
  formation: string
  captain_id: number
  vice_captain_id: number
  total_points: number
  gameweek_points: number
  current_gameweek: number
  overall_rank: number | null
  season_id: number
  bank: number
  free_transfers: number
  created_at: string
}

export interface FantasyTransfer {
  id: string
  user_id: string
  player_in_id: number
  player_out_id: number
  player_in_name: string
  player_out_name: string
  gameweek: number
  cost: number
  is_free: boolean
  season_id: number
  transferred_at: string
}

export interface ScoreCorrection {
  id: string
  player_id: number
  gameweek: number
  season_id: number
  fixture_id: number
  original_points: number
  corrected_points: number
  reason: string
  corrected_by: string
  applied: boolean
  applied_at: string | null
  created_at: string
}

export interface AuditLog {
  id: string
  admin_id: string
  action: string
  target_table: string | null
  target_id: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  created_at: string
}
