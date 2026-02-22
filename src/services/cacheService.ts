import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

// Cache intervals (in minutes):
// Teams: 10080 (weekly)
// Standings: 120 (2 hours)
// Fixtures: 360 (6 hours)
// Players: 1440 (daily)
// Live scores: 0 (never cache, always fetch fresh)

const LOCAL_CACHE_PREFIX = '@botolago_cache_';

/** Save data to local AsyncStorage for offline fallback */
async function setLocalCache(key: string, data: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(
      LOCAL_CACHE_PREFIX + key,
      JSON.stringify({ data, timestamp: Date.now() }),
    );
  } catch {
    // Non-critical — ignore storage errors
  }
}

/** Get data from local AsyncStorage (offline fallback) */
async function getLocalCache<T>(key: string, maxAgeMs: number): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_CACHE_PREFIX + key);
    if (!raw) return null;
    const { data, timestamp } = JSON.parse(raw);
    if (Date.now() - timestamp > maxAgeMs) return null;
    return data as T;
  } catch {
    return null;
  }
}

export async function getCachedOrFetch<T>(
  cacheKey: string,
  fetchFn: () => Promise<T>,
  maxAgeMinutes: number = 60,
): Promise<T> {
  // 1. Try Supabase cache
  try {
    const { data: cached } = await supabase
      .from('cache')
      .select('data, cached_at')
      .eq('key', cacheKey)
      .single();

    if (cached) {
      const ageMinutes = (Date.now() - new Date(cached.cached_at).getTime()) / 60000;
      if (ageMinutes < maxAgeMinutes) {
        // Also update local cache for offline use
        setLocalCache(cacheKey, cached.data);
        return cached.data as T;
      }
    }
  } catch {
    // Supabase cache miss or offline
  }

  // 2. Try fetching fresh data
  try {
    const freshData = await fetchFn();

    // Update Supabase cache
    supabase.from('cache').upsert({
      key: cacheKey,
      data: freshData as any,
      cached_at: new Date().toISOString(),
    }).then(() => {});

    // Update local cache
    setLocalCache(cacheKey, freshData);

    return freshData;
  } catch {
    // Fetch failed (likely offline)
  }

  // 3. Fall back to local AsyncStorage cache (generous 24hr expiry for offline)
  const localData = await getLocalCache<T>(cacheKey, 24 * 60 * 60 * 1000);
  if (localData !== null) {
    return localData;
  }

  // 4. Nothing available
  throw new Error('No data available — check your connection');
}
