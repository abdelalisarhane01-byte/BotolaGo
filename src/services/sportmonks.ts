import axios from 'axios';
import { SPORTMONKS_API_TOKEN, SPORTMONKS_BASE_URL } from '../config/env';

const api = axios.create({
  baseURL: SPORTMONKS_BASE_URL,
  params: {
    api_token: SPORTMONKS_API_TOKEN,
  },
});

export default api;

// ─── Throttled batch helper ─────────────────────────────────────────────────
// Processes an array of async tasks in batches of `batchSize`, with an optional
// delay between batches to stay within SportMonks rate limits.

export async function throttledBatch<T>(
  tasks: (() => Promise<T>)[],
  batchSize: number = 4,
  delayMs: number = 300,
): Promise<T[]> {
  const results: T[] = [];
  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map((fn) => fn()));
    results.push(...batchResults);
    // Delay between batches (skip after last batch)
    if (i + batchSize < tasks.length && delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return results;
}
