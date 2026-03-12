import { describe, it, expect } from 'vitest';
import { validateSportMonksResponse, encodeSearchQuery } from '../../services/apiHelpers';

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
