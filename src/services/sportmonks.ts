import axios from 'axios';
import { SPORTMONKS_API_TOKEN, SPORTMONKS_BASE_URL } from '../config/env';

const api = axios.create({
  baseURL: SPORTMONKS_BASE_URL,
  timeout: 15000,
  params: {
    api_token: SPORTMONKS_API_TOKEN,
  },
});

// ─── Retry interceptor with exponential backoff ────────────────────────────
const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000]; // 1s → 2s → 4s

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    if (!config) return Promise.reject(error);

    config.__retryCount = config.__retryCount || 0;

    // Only retry on network errors, 429 (rate limit), or 5xx
    const status = error.response?.status;
    const shouldRetry =
      !error.response || // Network error
      status === 429 ||
      (status && status >= 500);

    if (!shouldRetry || config.__retryCount >= MAX_RETRIES) {
      return Promise.reject(error);
    }

    config.__retryCount += 1;

    // If 429, respect Retry-After header; otherwise use exponential backoff
    let delay = RETRY_DELAYS[config.__retryCount - 1] || 4000;
    if (status === 429) {
      const retryAfter = error.response?.headers?.['retry-after'];
      if (retryAfter) delay = parseInt(retryAfter, 10) * 1000;
    }

    await new Promise((resolve) => setTimeout(resolve, delay));
    return api.request(config);
  },
);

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
