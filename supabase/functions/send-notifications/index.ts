// Supabase Edge Function: send-notifications
// Sends push notifications via the Expo Push API to all users with a push_token.
//
// POST body:
// {
//   type: 'match_start' | 'goal_scored' | 'match_end' | 'transfer_deadline' | 'gameweek_results',
//   data: { title?: string, body?: string, matchId?: string, ... }
// }
//
// Deploy: supabase functions deploy send-notifications
// Invoke: supabase functions invoke send-notifications --body '{"type":"match_start","data":{...}}'

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// ─── Types ──────────────────────────────────────────────────────────────────

type NotificationType =
  | 'match_start'
  | 'goal_scored'
  | 'match_end'
  | 'transfer_deadline'
  | 'gameweek_results';

interface NotificationPayload {
  type: NotificationType;
  data: {
    title?: string;
    body?: string;
    matchId?: string;
    homeTeam?: string;
    awayTeam?: string;
    scorerName?: string;
    score?: string;
    gameweek?: number;
    [key: string]: unknown;
  };
}

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default' | null;
  data?: Record<string, unknown>;
  channelId?: string;
  priority?: 'default' | 'normal' | 'high';
  badge?: number;
}

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

// ─── Build notification content based on type ───────────────────────────────

function buildNotificationContent(
  payload: NotificationPayload,
): { title: string; body: string; channelId: string } {
  const { type, data } = payload;

  switch (type) {
    case 'match_start':
      return {
        title: data.title || '🏟️ Match Starting!',
        body:
          data.body ||
          `${data.homeTeam || 'Home'} vs ${data.awayTeam || 'Away'} is about to kick off!`,
        channelId: 'match-events',
      };

    case 'goal_scored':
      return {
        title: data.title || '⚽ GOAL!',
        body:
          data.body ||
          `${data.scorerName || 'A player'} scores! ${data.score || ''}`,
        channelId: 'match-events',
      };

    case 'match_end':
      return {
        title: data.title || '🏁 Full Time',
        body:
          data.body ||
          `${data.homeTeam || 'Home'} ${data.score || 'vs'} ${data.awayTeam || 'Away'} — Match ended!`,
        channelId: 'match-events',
      };

    case 'transfer_deadline':
      return {
        title: data.title || '⏰ Transfer Deadline',
        body:
          data.body ||
          `Transfer window closes soon for Gameweek ${data.gameweek || ''}. Make your moves!`,
        channelId: 'default',
      };

    case 'gameweek_results':
      return {
        title: data.title || '📊 Gameweek Results',
        body:
          data.body ||
          `Gameweek ${data.gameweek || ''} results are in! Check your fantasy points.`,
        channelId: 'gameweek',
      };

    default:
      return {
        title: data.title || 'BotolaGo',
        body: data.body || 'You have a new notification.',
        channelId: 'default',
      };
  }
}

// ─── Send messages in chunks (Expo limit: 100 per request) ──────────────────

async function sendExpoPushChunk(
  messages: ExpoPushMessage[],
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.error(
        `[send-notifications] Expo API returned ${response.status}: ${await response.text()}`,
      );
      failed += messages.length;
      return { sent, failed };
    }

    const result = await response.json();
    const tickets: ExpoPushTicket[] = result.data || [];

    for (const ticket of tickets) {
      if (ticket.status === 'ok') {
        sent++;
      } else {
        failed++;
        console.warn(
          `[send-notifications] Push ticket error: ${ticket.message}`,
          ticket.details,
        );
      }
    }
  } catch (error) {
    console.error('[send-notifications] Failed to call Expo Push API:', error);
    failed += messages.length;
  }

  return { sent, failed };
}

// ─── Main handler ───────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    });
  }

  // Only accept POST
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed. Use POST.' }),
      { status: 405, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // Auth check: require service role key or CRON secret
  const authHeader = req.headers.get("authorization");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cronSecret = Deno.env.get("CRON_SECRET");

  if (!authHeader) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }
  const token = authHeader.replace("Bearer ", "");
  if (token !== serviceKey && !(cronSecret && token === cronSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  // Parse request body
  let payload: NotificationPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid JSON body' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // Validate type
  const validTypes: NotificationType[] = [
    'match_start',
    'goal_scored',
    'match_end',
    'transfer_deadline',
    'gameweek_results',
  ];

  if (!payload.type || !validTypes.includes(payload.type)) {
    return new Response(
      JSON.stringify({
        error: `Invalid type. Must be one of: ${validTypes.join(', ')}`,
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // Fetch all profiles with a push token
  const { data: profiles, error: dbError } = await supabase
    .from('profiles')
    .select('id, push_token')
    .not('push_token', 'is', null);

  if (dbError) {
    console.error('[send-notifications] DB error:', dbError.message);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch push tokens' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }

  if (!profiles || profiles.length === 0) {
    return new Response(
      JSON.stringify({ sent: 0, failed: 0, message: 'No registered tokens found' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // Build notification content
  const { title, body, channelId } = buildNotificationContent(payload);

  // Build Expo push messages
  const messages: ExpoPushMessage[] = profiles
    .filter(
      (p: { push_token: string | null }) =>
        p.push_token && p.push_token.startsWith('ExponentPushToken['),
    )
    .map((p: { id: string; push_token: string }) => ({
      to: p.push_token,
      title,
      body,
      sound: 'default' as const,
      data: {
        type: payload.type,
        ...payload.data,
      },
      channelId,
      priority: 'high' as const,
    }));

  if (messages.length === 0) {
    return new Response(
      JSON.stringify({ sent: 0, failed: 0, message: 'No valid Expo push tokens' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  // Send in chunks of 100 (Expo Push API limit)
  const CHUNK_SIZE = 100;
  let totalSent = 0;
  let totalFailed = 0;

  for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
    const chunk = messages.slice(i, i + CHUNK_SIZE);
    const { sent, failed } = await sendExpoPushChunk(chunk);
    totalSent += sent;
    totalFailed += failed;
  }

  console.log(
    `[send-notifications] type=${payload.type} sent=${totalSent} failed=${totalFailed} total_tokens=${messages.length}`,
  );

  return new Response(
    JSON.stringify({
      sent: totalSent,
      failed: totalFailed,
      total_tokens: messages.length,
      type: payload.type,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
});
