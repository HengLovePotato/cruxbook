import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('applies defaults', () => {
    expect(loadConfig({ DATABASE_URL: 'postgresql://x' })).toEqual({
      port: 3000,
      databaseUrl: 'postgresql://x',
      corsOrigins: [],
      cookieSecure: false,
      sessionTtlDays: 30,
      authRateLimit: 10,
    });
  });

  it('parses values', () => {
    const c = loadConfig({
      DATABASE_URL: 'postgresql://x',
      PORT: '8080',
      CORS_ORIGINS: 'http://a.test, http://b.test,',
      COOKIE_SECURE: 'true',
      SESSION_TTL_DAYS: '7',
      AUTH_RATE_LIMIT: '3',
    });
    expect(c).toMatchObject({
      port: 8080,
      corsOrigins: ['http://a.test', 'http://b.test'],
      cookieSecure: true,
      sessionTtlDays: 7,
      authRateLimit: 3,
    });
  });

  it('fails fast on bad values', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL is required/);
    expect(() => loadConfig({ DATABASE_URL: 'x', PORT: 'abc' })).toThrow(/PORT/);
    expect(() => loadConfig({ DATABASE_URL: 'x', SESSION_TTL_DAYS: '0' })).toThrow(/>= 1/);
    expect(() => loadConfig({ DATABASE_URL: 'x', COOKIE_SECURE: 'yes' })).toThrow(/COOKIE_SECURE/);
  });
});
