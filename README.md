# BotolaGo

Fantasy Football app for Morocco's Botola Pro league. Build your dream team, compete in leagues, and track live matches throughout the season.

## Tech Stack

- **Mobile App:** React Native + Expo 54 (iOS, Android, Web)
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Admin Dashboard:** Vite + React (separate build in `admin/`)
- **Data Provider:** SportMonks Football API
- **Notifications:** Expo Push Notifications

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- Supabase account with a project
- SportMonks API token

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/abdelalisarhane01-byte/BotolaGo.git
   cd BotolaGo
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in your Supabase and SportMonks credentials.

4. Run database migrations:
   ```bash
   supabase db push
   ```

5. Deploy Edge Functions:
   ```bash
   supabase functions deploy process-gameweek
   supabase functions deploy send-notifications
   supabase functions deploy scrape-articles
   ```

6. Start the dev server:
   ```bash
   npx expo start
   ```

### Admin Dashboard

```bash
cd admin
npm install
npm run dev
```

Requires `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables.

## Architecture

```
src/
  config/          # Environment variables, constants
  context/         # React contexts (Auth, Theme)
  core/            # Navigation stacks, theme tokens
  components/      # Reusable UI components
  hooks/           # Custom hooks (auth, data fetching, live scores)
  screens/         # App screens organized by feature
    auth/          # Login, registration, email verification
    fantasy/       # Fantasy team management, leagues, transfers
    league/        # Botola fixtures, results, standings
    latest/        # News articles
    more/          # Settings, profile, account management
    onboarding/    # Welcome flow, team selection
    players/       # Player search and comparison
    shared/        # Help/rules, shared screens
    stats/         # Team of the week, ratings, stats
  services/        # Supabase queries, API clients
  utils/           # Helper functions
admin/             # Standalone admin dashboard (Vite + React)
supabase/
  functions/       # Deno Edge Functions
    process-gameweek/   # Scoring engine (CRON or manual)
    send-notifications/ # Expo Push via Expo API
    scrape-articles/    # News content scraping
    shared/             # Shared types, scoring modules, response helpers
  migrations/      # PostgreSQL migration files (10 migrations)
```

## Environment Variables

### Mobile App (`.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | Yes | Supabase anonymous API key |
| `SPORTMONKS_API_TOKEN` | Yes | SportMonks football data API key |

### Edge Functions (Supabase Secrets)

| Variable | Required | Description |
|----------|----------|-------------|
| `SUPABASE_URL` | Auto | Set automatically by Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto | Set automatically by Supabase |
| `SPORTMONKS_TOKEN` | Yes | SportMonks API key (server-side) |
| `CRON_SECRET` | Yes | Secret for scheduled invocations |
| `ALLOWED_ORIGIN` | No | CORS origin (defaults to `*`) |

### Admin Dashboard

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anonymous API key |

## Key Features

- **Fantasy Team Management:** Build and manage your squad within budget constraints
- **Scoring Engine:** Automated gameweek scoring with 12 event categories and bonus points
- **5 Chips:** Wildcard, Free Hit, Bench Boost, Triple Captain, Power Captain
- **Mini-Leagues:** Create private leagues, invite friends via code, track standings
- **Transfer Market:** Search, filter, and trade players with deadline enforcement
- **Live Match Updates:** Real-time scores and match events
- **Head-to-Head:** Compare your team against any opponent
- **Gameweek History:** Review past performance with detailed breakdowns
- **Player Detail:** Stats, charts, ownership data, price trends
- **Admin Dashboard:** Full management panel for players, teams, matches, scoring, users
- **Push Notifications:** Match events, transfer deadlines, gameweek results
- **Dark Mode:** Full theme support across all screens

## Deployment

### Mobile App (EAS Build)

```bash
eas build --platform ios
eas build --platform android
```

### Supabase

```bash
supabase link --project-ref your-project-ref
supabase db push
supabase functions deploy
```

Set Edge Function secrets:
```bash
supabase secrets set SPORTMONKS_TOKEN=your-token
supabase secrets set CRON_SECRET=your-secret
```

## License

Private. All rights reserved.
