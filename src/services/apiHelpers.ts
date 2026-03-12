import type { AxiosResponse } from 'axios';

/**
 * Validate and extract data from a SportMonks API response.
 * Returns data.data (array or object), defaulting to [] if missing.
 */
export function validateSportMonksResponse(response: AxiosResponse | { data: any }): any {
  const payload = response?.data?.data;
  if (payload === null || payload === undefined) return [];
  return payload;
}

/**
 * Encode a user-provided search query for use in URL paths.
 * Prevents injection via special characters.
 */
export function encodeSearchQuery(query: string): string {
  return encodeURIComponent(query.trim());
}

/**
 * Structured error logging for failed API calls.
 */
export function logApiError(endpoint: string, error: any): void {
  const status = error?.response?.status ?? 'NETWORK_ERROR';
  const message = error?.response?.data?.message ?? error?.message ?? 'Unknown error';
  console.warn(
    JSON.stringify({
      type: 'api_error',
      endpoint,
      status,
      message,
      timestamp: new Date().toISOString(),
    }),
  );
}
