import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { fetchInplayMatches } from '../services/footballService';
import { mapFixture } from '../services/dataMappers';
import type { Fixture } from '../data/mockData';

const FREE_INTERVAL_MS = 60_000;
const PREMIUM_INTERVAL_MS = 30_000;

/**
 * Polls for live Botola matches.
 * @param isPremium  — premium users get faster polling
 * @param enabled    — set false to pause polling entirely
 */
export function useLiveScores(isPremium = false, enabled = true) {
  const [liveMatches, setLiveMatches] = useState<Fixture[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const pollInterval = isPremium ? PREMIUM_INTERVAL_MS : FREE_INTERVAL_MS;

  const fetchLive = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const raw = await fetchInplayMatches();
      const mapped = (raw || []).map(mapFixture);
      setLiveMatches(mapped);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch live scores');
    } finally {
      setLoading(false);
    }
  }, []);

  // Start/stop polling
  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    // Fetch immediately
    fetchLive();

    intervalRef.current = setInterval(fetchLive, pollInterval);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [enabled, pollInterval, fetchLive]);

  // Pause when app is backgrounded
  useEffect(() => {
    const handleAppState = (state: AppStateStatus) => {
      if (state === 'active' && enabled) {
        fetchLive();
      }
    };
    const sub = AppState.addEventListener('change', handleAppState);
    return () => sub.remove();
  }, [enabled, fetchLive]);

  return { liveMatches, loading, error, refresh: fetchLive, hasLive: liveMatches.length > 0 };
}
