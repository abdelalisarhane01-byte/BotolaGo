import { describe, it, expect } from 'vitest';
import api from '../../services/sportmonks';

describe('SportMonks API client', () => {
  it('has a 15-second timeout configured', () => {
    expect(api.defaults.timeout).toBe(15000);
  });

  it('has a response error interceptor registered', () => {
    const errorHandlers = (api.interceptors.response as any).handlers;
    expect(errorHandlers.length).toBeGreaterThan(0);
  });
});
