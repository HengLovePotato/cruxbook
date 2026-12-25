import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { weekStart } from '../src/domain/dates.js';
import {
  type Agent,
  createTestApp,
  daysAgo,
  makeClimb,
  makeLocation,
  makeSession,
  resetDb,
  signUp,
} from './helpers.js';

let app: INestApplication;
beforeAll(async () => {
  app = await createTestApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(async () => {
  await resetDb(app);
});

async function send(agent: Agent, gym: string, session: string, grade: string, tries = 1) {
  const climb = await makeClimb(agent, gym, { name: `${grade} ${Math.random()}`, grade });
  await agent
    .post(`/api/sessions/${session}/ticks`)
    .send({ climbId: climb, tries, sent: true })
    .expect(201);
  return climb;
}

describe('overview', () => {
  it('is empty but well-formed for a new climber', async () => {
    const { agent } = await signUp(app);
    const res = await agent.get('/api/stats/overview').expect(200);
    expect(res.body).toMatchObject({
      today: daysAgo(0),
      streak: { current: 0, longest: 0, thisWeekDone: false, lastActiveWeek: null },
      thisWeek: { sessions: 0, tries: 0, sends: 0 },
      projects: [],
      recentSessions: [],
      totals: { sessions: 0, climbs: 0, sends: 0, projects: 0 },
    });
    expect(res.body.weeks).toHaveLength(12);
    expect(res.body.best).toEqual([
      { discipline: 'BOULDER', allTime: null, recent: null, firstGo: null },
      { discipline: 'ROUTE', allTime: null, recent: null, firstGo: null },
    ]);
  });

  it('summarises streak, volume, best sends and projects', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const today = daysAgo(0);
    const thisWeek = await makeSession(agent, gym, today);
    const lastWeek = await makeSession(agent, gym, daysAgo(7));
    await makeSession(agent, gym, daysAgo(14));
    await send(agent, gym, thisWeek, 'V4', 3);
    await send(agent, gym, lastWeek, 'V2');
    const project = await makeClimb(agent, gym, { name: 'Project', grade: 'V6' });
    await agent
      .post(`/api/sessions/${thisWeek}/ticks`)
      .send({ climbId: project, tries: 5, sent: false })
      .expect(201);

    const res = await agent.get('/api/stats/overview').expect(200);
    expect(res.body.streak).toMatchObject({ current: 3, longest: 3, thisWeekDone: true });
    expect(res.body.thisWeek).toEqual({ week: weekStart(today), sessions: 1, tries: 8, sends: 1 });
    const boulder = res.body.best[0];
    expect(boulder.allTime).toMatchObject({ grade: { display: 'V4' }, style: 'REDPOINT' });
    expect(boulder.firstGo).toMatchObject({ grade: { display: 'V2' }, style: 'FLASH' });
    expect(res.body.projects.map((p: { name: string }) => p.name)).toEqual(['Project']);
    expect(res.body.recentSessions).toHaveLength(3);
    expect(res.body.totals).toEqual({ sessions: 3, climbs: 3, sends: 2, projects: 1 });
  });
});

describe('pyramid', () => {
  it('builds the pyramid in the preferred scale with gap advice', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const s = await makeSession(agent, gym, daysAgo(3));
    for (const g of ['V4', 'V3', 'V3', 'V2']) await send(agent, gym, s, g);
    const res = await agent.get('/api/stats/pyramid?discipline=BOULDER').expect(200);
    expect(res.body).toMatchObject({
      discipline: 'BOULDER',
      scale: 'V',
      days: 90,
      from: daysAgo(89),
      maxGrade: 'V4',
      targetGrade: 'V5',
      totalSends: 4,
      ready: false,
    });
    expect(
      res.body.levels.map((l: { grade: string; sends: number }) => [l.grade, l.sends]),
    ).toEqual([
      ['V5', 0],
      ['V4', 1],
      ['V3', 2],
      ['V2', 1],
    ]);
    expect(res.body.advice).toBe('To support a V5 project, add 1 more V4, 2 more V3, 7 more V2.');
  });

  it('supports another scale, an explicit target and an all-time window', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const old = await makeSession(agent, gym, daysAgo(200));
    await send(agent, gym, old, 'V3');
    const recent = await agent.get('/api/stats/pyramid?discipline=BOULDER').expect(200);
    expect(recent.body.totalSends).toBe(0);
    const all = await agent
      .get('/api/stats/pyramid?discipline=BOULDER&days=0&scale=FONT&target=6a%2B')
      .expect(200);
    expect(all.body).toMatchObject({
      scale: 'FONT',
      from: null,
      targetGrade: '6A+',
      totalSends: 1,
    });
    expect(all.body.levels[1]).toMatchObject({ grade: '6A', sends: 1 });
  });

  it('rejects mismatched scales and unknown targets', async () => {
    const { agent } = await signUp(app);
    await agent.get('/api/stats/pyramid?discipline=ROUTE&scale=V').expect(422);
    await agent.get('/api/stats/pyramid?discipline=ROUTE&target=V9').expect(422);
    await agent.get('/api/stats/pyramid').expect(400);
    await agent.get('/api/stats/pyramid?discipline=BOULDER&days=-1').expect(400);
  });
});
