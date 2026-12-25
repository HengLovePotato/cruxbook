import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import type { Climb, GradeTable } from '../api/types';

export const TABLE: GradeTable = {
  BOULDER: [
    { index: 0, FONT: '3', V: 'VB' },
    { index: 1, FONT: '4', V: 'V0' },
    { index: 2, FONT: '4+', V: 'V0' },
    { index: 3, FONT: '5', V: 'V1' },
    { index: 4, FONT: '5+', V: 'V2' },
    { index: 5, FONT: '6A', V: 'V3' },
    { index: 6, FONT: '6A+', V: 'V3' },
    { index: 7, FONT: '6B', V: 'V4' },
  ],
  ROUTE: [
    { index: 0, FRENCH: '5c', YDS: '5.10a' },
    { index: 1, FRENCH: '6a', YDS: '5.10b' },
  ],
};

export function climb(overrides: Partial<Climb> = {}): Climb {
  return {
    id: 'c1',
    name: 'Pinch Me',
    discipline: 'BOULDER',
    grade: { label: 'V3', scale: 'V', index: 5, display: 'V3', displayScale: 'V' },
    sector: 'Cave',
    notes: null,
    status: 'PROJECT',
    sendStyle: null,
    sentOn: null,
    triesToSend: 3,
    sessionsToSend: 1,
    totalTries: 3,
    repeats: 0,
    retiredAt: null,
    location: { id: 'l1', name: 'Gym', kind: 'GYM' },
    lastTickedOn: '2026-12-20',
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

/** Responds to fetch calls by matching "METHOD /api/path" prefixes. */
export function mockApi(routes: Record<string, unknown | ((body: unknown) => unknown)>) {
  const calls: Array<{ method: string; url: string; body: unknown }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });
    const key = Object.keys(routes)
      .filter((k) => {
        const [m, p] = k.split(' ');
        return m === method && url.startsWith(p!);
      })
      .sort((a, b) => b.length - a.length)[0];
    if (!key)
      return new Response(JSON.stringify({ message: `No mock for ${method} ${url}` }), {
        status: 500,
      });
    const value = routes[key];
    const result = typeof value === 'function' ? (value as (b: unknown) => unknown)(body) : value;
    if (result instanceof Response) return result;
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

export function renderRoutes(routes: RouteObject[], initialPath: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  return {
    router,
    ...render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  };
}

export const renderPage = (element: ReactElement, path = '/') =>
  renderRoutes([{ path: '*', element }], path);
