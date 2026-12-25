import { describe, expect, it } from 'vitest';
import { mockApi } from '../test/utils';
import { api, ApiError, withQuery } from './client';

describe('api client', () => {
  it('builds query strings without empty values', () => {
    expect(withQuery('/x', { a: 1, b: '', c: undefined, d: false })).toBe('/x?a=1&d=false');
    expect(withQuery('/x')).toBe('/x');
  });

  it('sends JSON and parses responses', async () => {
    const calls = mockApi({ 'POST /api/things': { ok: true } });
    await expect(api('/things', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ ok: true });
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/api/things', body: { a: 1 } });
  });

  it('turns error bodies into ApiError with joined validation messages', async () => {
    mockApi({
      'GET /api/bad': new Response(JSON.stringify({ message: ['a is wrong', 'b is wrong'] }), {
        status: 400,
      }),
    });
    const err = await api('/bad').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, message: 'a is wrong. b is wrong' });
  });

  it('returns undefined for 204', async () => {
    mockApi({ 'DELETE /api/x': new Response(null, { status: 204 }) });
    await expect(api('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
