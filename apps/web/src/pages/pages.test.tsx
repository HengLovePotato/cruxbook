import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Overview } from '../api/types';
import { routes } from '../App';
import { climb, mockApi, renderRoutes } from '../test/utils';

const USER = {
  id: 'u1',
  email: 'demo@cruxbook.app',
  displayName: 'Alex Rivera',
  boulderScale: 'V',
  routeScale: 'YDS',
  timezone: 'UTC',
  createdAt: '2026-01-01T00:00:00Z',
};

const OVERVIEW: Overview = {
  today: '2026-12-26',
  streak: { current: 4, longest: 6, thisWeekDone: false, lastActiveWeek: '2026-12-14' },
  thisWeek: { week: '2026-12-21', sessions: 0, tries: 0, sends: 0 },
  weeks: [{ week: '2026-12-21', sessions: 0, tries: 0, sends: 0 }],
  best: [
    {
      discipline: 'BOULDER',
      allTime: {
        climbId: 'c9',
        name: 'Dyno Might',
        grade: { label: 'V5', scale: 'V', index: 9, display: 'V5', displayScale: 'V' },
        sentOn: '2026-12-15',
        style: 'REDPOINT',
      },
      recent: null,
      firstGo: null,
    },
    { discipline: 'ROUTE', allTime: null, recent: null, firstGo: null },
  ],
  projects: [climb({ name: 'Cave Exit' })],
  recentSessions: [],
  totals: { sessions: 12, climbs: 20, sends: 15, projects: 1 },
};

describe('routing and pages', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    mockApi({ 'GET /api/auth/session': { user: null } });
    const { router } = renderRoutes(routes, '/climbs');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('signs in and returns to the page that was asked for', async () => {
    let signedIn = false;
    const calls = mockApi({
      'GET /api/auth/session': () => ({ user: signedIn ? USER : null }),
      'POST /api/auth/login': (body: unknown) => {
        signedIn = true;
        expect(body).toEqual({ email: 'demo@cruxbook.app', password: 'cruxbook-demo' });
        return USER;
      },
      'GET /api/locations': [],
    });
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/locations');
    await user.type(await screen.findByLabelText('Email'), 'demo@cruxbook.app');
    await user.type(screen.getByLabelText('Password'), 'cruxbook-demo');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Places' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/locations');
    expect(calls.some((c) => c.method === 'POST' && c.url === '/api/auth/login')).toBe(true);
  });

  it('shows the server message when sign-in fails', async () => {
    mockApi({
      'GET /api/auth/session': { user: null },
      'POST /api/auth/login': new Response(
        JSON.stringify({ message: 'Email or password is incorrect' }),
        {
          status: 401,
        },
      ),
    });
    const user = userEvent.setup();
    renderRoutes(routes, '/login');
    await user.type(await screen.findByLabelText('Email'), 'x@example.com');
    await user.type(screen.getByLabelText('Password'), 'nope');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
  });

  it('renders the dashboard from the overview', async () => {
    mockApi({ 'GET /api/auth/session': { user: USER }, 'GET /api/stats/overview': OVERVIEW });
    renderRoutes(routes, '/');
    expect(await screen.findByRole('heading', { name: 'Hi, Alex' })).toBeInTheDocument();
    expect(screen.getByTestId('streak-current')).toHaveTextContent('4');
    expect(screen.getByText('Climb before Sunday to keep it going.')).toBeInTheDocument();
    expect(screen.getByText('Dyno Might')).toBeInTheDocument();
    expect(screen.getByText('Cave Exit')).toBeInTheDocument();
    expect(screen.getByText('No sessions yet')).toBeInTheDocument();
  });

  it('renders the pyramid advice', async () => {
    mockApi({
      'GET /api/auth/session': { user: USER },
      'GET /api/grades': { BOULDER: [], ROUTE: [] },
      'GET /api/stats/pyramid': {
        discipline: 'BOULDER',
        scale: 'V',
        days: 90,
        from: '2026-09-28',
        targetGrade: 'V6',
        maxGrade: 'V5',
        totalSends: 3,
        ready: false,
        levels: [
          {
            grade: 'V6',
            rank: 7,
            target: 1,
            sends: 0,
            missing: 1,
            byStyle: { ONSIGHT: 0, FLASH: 0, REDPOINT: 0 },
          },
        ],
        advice: 'To support a V6 project, add 1 more V5.',
      },
    });
    renderRoutes(routes, '/pyramid');
    expect(await screen.findByTestId('pyramid-advice')).toHaveTextContent('add 1 more V5');
  });

  it('shows a not-found page for unknown routes', async () => {
    mockApi({ 'GET /api/auth/session': { user: USER } });
    renderRoutes(routes, '/nowhere');
    expect(await screen.findByText('Off route')).toBeInTheDocument();
  });
});
