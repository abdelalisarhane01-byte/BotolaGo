import { describe, it, expect, vi } from 'vitest';
import { validateSportMonksResponse, encodeSearchQuery, logApiError } from '../../services/apiHelpers';

describe('validateSportMonksResponse', () => {
  it('returns data array from valid response', () => {
    const response = { data: { data: [{ id: 1 }] } };
    expect(validateSportMonksResponse(response)).toEqual([{ id: 1 }]);
  });

  it('returns empty array when data.data is missing', () => {
    expect(validateSportMonksResponse({ data: {} })).toEqual([]);
    expect(validateSportMonksResponse({ data: { data: null } })).toEqual([]);
  });

  it('returns single object when data.data is not array', () => {
    const response = { data: { data: { id: 1 } } };
    expect(validateSportMonksResponse(response)).toEqual({ id: 1 });
  });
});

describe('encodeSearchQuery', () => {
  it('encodes special characters', () => {
    expect(encodeSearchQuery('foo/bar')).toBe('foo%2Fbar');
    expect(encodeSearchQuery('hello world')).toBe('hello%20world');
  });

  it('trims whitespace', () => {
    expect(encodeSearchQuery('  hello  ')).toBe('hello');
  });
});

describe('logApiError', () => {
  it('logs structured error with status', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logApiError('/fixtures', { response: { status: 429, data: { message: 'Rate limited' } } });
    expect(spy).toHaveBeenCalledOnce();
    const logged = JSON.parse(spy.mock.calls[0][0]);
    expect(logged.type).toBe('api_error');
    expect(logged.endpoint).toBe('/fixtures');
    expect(logged.status).toBe(429);
    spy.mockRestore();
  });

  it('handles network errors without response', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logApiError('/players', { message: 'Network Error' });
    const logged = JSON.parse(spy.mock.calls[0][0]);
    expect(logged.status).toBe('NETWORK_ERROR');
    spy.mockRestore();
  });
});
