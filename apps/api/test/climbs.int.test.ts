import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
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

describe('creating climbs', () => {
  it('normalises the grade and shows it in the climber’s preferred scale', async () => {
    const { agent } = await signUp(app, { boulderScale: 'FONT', routeScale: 'FRENCH' });
    const loc = await makeLocation(agent);
    const res = await agent
      .post('/api/climbs')
      .send({ locationId: loc, name: 'Roof', discipline: 'BOULDER', gradeScale: 'V', grade: 'v6' })
      .expect(201);
    expect(res.body).toMatchObject({
      name: 'Roof',
      status: 'NEW',
      sendStyle: null,
      totalTries: 0,
      grade: { label: 'V6', scale: 'V', display: '7A', displayScale: 'FONT' },
      location: { id: loc, kind: 'GYM' },
      ticks: [],
    });
    const route = await agent
      .post('/api/climbs')
      .send({
        locationId: loc,
        name: 'Line',
        discipline: 'ROUTE',
        gradeScale: 'YDS',
        grade: '5.11A',
      })
      .expect(201);
    expect(route.body.grade).toMatchObject({ label: '5.11a', display: '6b+' });
  });

  it('rejects a scale from the other discipline and unknown grades', async () => {
    const { agent } = await signUp(app);
    const loc = await makeLocation(agent);
    const wrong = await agent
      .post('/api/climbs')
      .send({
        locationId: loc,
        name: 'X',
        discipline: 'BOULDER',
        gradeScale: 'YDS',
        grade: '5.10a',
      })
      .expect(422);
    expect(wrong.body.message).toMatch(/not a boulder scale/);
    const unknown = await agent
      .post('/api/climbs')
      .send({ locationId: loc, name: 'X', discipline: 'BOULDER', gradeScale: 'V', grade: 'V42' })
      .expect(422);
    expect(unknown.body.message).toMatch(/not a V grade/);
    await agent
      .post('/api/climbs')
      .send({ locationId: loc, name: 'X', discipline: 'SOLO', gradeScale: 'V', grade: 'V1' })
      .expect(400);
  });

  it('requires an owned, active location', async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const theirs = await makeLocation(b.agent);
    await a.agent
      .post('/api/climbs')
      .send({ locationId: theirs, name: 'X', discipline: 'BOULDER', gradeScale: 'V', grade: 'V1' })
      .expect(404);
    const mine = await makeLocation(a.agent);
    await a.agent.patch(`/api/locations/${mine}`).send({ archived: true }).expect(200);
    await a.agent
      .post('/api/climbs')
      .send({ locationId: mine, name: 'X', discipline: 'BOULDER', gradeScale: 'V', grade: 'V1' })
      .expect(422);
  });
});

describe('listing climbs', () => {
  it('filters, searches, sorts and paginates', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent, 'Gym');
    const crag = await makeLocation(agent, 'Crag', 'CRAG');
    await makeClimb(agent, gym, { name: 'Blue Crimps', grade: 'V2' });
    await makeClimb(agent, gym, { name: 'Red Slopers', grade: 'V5' });
    await makeClimb(agent, crag, {
      name: 'Arete 100%_',
      discipline: 'ROUTE',
      gradeScale: 'FRENCH',
      grade: '6a',
    });

    const all = await agent.get('/api/climbs').expect(200);
    expect(all.body).toMatchObject({ total: 3, limit: 25, offset: 0 });

    const boulders = await agent.get('/api/climbs?discipline=BOULDER&sort=grade').expect(200);
    expect(boulders.body.items.map((c: { name: string }) => c.name)).toEqual([
      'Red Slopers',
      'Blue Crimps',
    ]);

    const atCrag = await agent.get(`/api/climbs?locationId=${crag}`).expect(200);
    expect(atCrag.body.total).toBe(1);

    const search = await agent.get('/api/climbs?q=crimp').expect(200);
    expect(search.body.items.map((c: { name: string }) => c.name)).toEqual(['Blue Crimps']);
    // LIKE wildcards in the search text are literal.
    expect((await agent.get('/api/climbs?q=100%25_').expect(200)).body.total).toBe(1);
    expect((await agent.get('/api/climbs?q=%25').expect(200)).body.total).toBe(1);

    const page = await agent.get('/api/climbs?sort=name&limit=2&offset=2').expect(200);
    expect(page.body).toMatchObject({ total: 3, limit: 2, offset: 2 });
    expect(page.body.items.map((c: { name: string }) => c.name)).toEqual(['Red Slopers']);

    await agent.get('/api/climbs?limit=500').expect(400);
    await agent.get('/api/climbs?status=DONE').expect(400);
  });

  it('sorts by most recent activity by default', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const old = await makeClimb(agent, gym, { name: 'Old' });
    const fresh = await makeClimb(agent, gym, { name: 'Fresh' });
    await makeClimb(agent, gym, { name: 'Never tried' });
    const s1 = await makeSession(agent, gym, daysAgo(10));
    const s2 = await makeSession(agent, gym, daysAgo(1));
    await agent.post(`/api/sessions/${s1}/ticks`).send({ climbId: fresh, tries: 1, sent: false });
    await agent.post(`/api/sessions/${s2}/ticks`).send({ climbId: old, tries: 1, sent: false });
    const res = await agent.get('/api/climbs').expect(200);
    expect(
      res.body.items.map((c: { name: string; lastTickedOn: string | null }) => [
        c.name,
        c.lastTickedOn,
      ]),
    ).toEqual([
      ['Old', daysAgo(1)],
      ['Fresh', daysAgo(10)],
      ['Never tried', null],
    ]);
  });
});

describe('editing climbs', () => {
  it('changes grade (needs both fields) and locks discipline and location after ticks', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const other = await makeLocation(agent, 'Other');
    const climb = await makeClimb(agent, gym);
    await agent.patch(`/api/climbs/${climb}`).send({ grade: 'V4' }).expect(422);
    const regraded = await agent
      .patch(`/api/climbs/${climb}`)
      .send({ grade: '6B+', gradeScale: 'FONT', sector: 'Cave' })
      .expect(200);
    expect(regraded.body.grade).toMatchObject({ label: '6B+', display: 'V4' });
    expect(regraded.body.sector).toBe('Cave');

    // Before the first tick the discipline (with a new grade) and location can still change.
    const moved = await agent
      .patch(`/api/climbs/${climb}`)
      .send({ discipline: 'ROUTE', gradeScale: 'YDS', grade: '5.10a', locationId: other })
      .expect(200);
    expect(moved.body).toMatchObject({ discipline: 'ROUTE', location: { id: other } });
    await agent.patch(`/api/climbs/${climb}`).send({ discipline: 'BOULDER' }).expect(422);

    const session = await makeSession(agent, other, daysAgo(0));
    await agent
      .post(`/api/sessions/${session}/ticks`)
      .send({ climbId: climb, tries: 1, sent: false })
      .expect(201);
    const locked = await agent
      .patch(`/api/climbs/${climb}`)
      .send({ discipline: 'BOULDER', gradeScale: 'V', grade: 'V1' })
      .expect(409);
    expect(locked.body.message).toMatch(/Discipline cannot change/);
    await agent.patch(`/api/climbs/${climb}`).send({ locationId: gym }).expect(409);
  });

  it('runs the retire and reopen transitions', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const session = await makeSession(agent, gym, daysAgo(3));
    await agent
      .post(`/api/sessions/${session}/ticks`)
      .send({ climbId: climb, tries: 5, sent: false });

    const retired = await agent.post(`/api/climbs/${climb}/retire`).expect(200);
    expect(retired.body.status).toBe('RETIRED');
    expect(retired.body.retiredAt).not.toBeNull();
    await agent.post(`/api/climbs/${climb}/retire`).expect(409);

    const s2 = await makeSession(agent, gym, daysAgo(1));
    const blocked = await agent
      .post(`/api/sessions/${s2}/ticks`)
      .send({ climbId: climb, tries: 1, sent: true })
      .expect(409);
    expect(blocked.body.message).toMatch(/retired/);

    const reopened = await agent.post(`/api/climbs/${climb}/reopen`).expect(200);
    expect(reopened.body).toMatchObject({ status: 'PROJECT', retiredAt: null, totalTries: 5 });
    await agent.post(`/api/climbs/${climb}/reopen`).expect(409);

    await agent.post(`/api/sessions/${s2}/ticks`).send({ climbId: climb, tries: 2, sent: true });
    const sent = await agent.get(`/api/climbs/${climb}`).expect(200);
    expect(sent.body).toMatchObject({ status: 'SENT', sendStyle: 'REDPOINT' });
    const noRetire = await agent.post(`/api/climbs/${climb}/retire`).expect(409);
    expect(noRetire.body.message).toMatch(/sent climb cannot be retired/);
  });

  it('reopens an untried climb as NEW', async () => {
    const { agent } = await signUp(app);
    const climb = await makeClimb(agent, await makeLocation(agent));
    await agent.post(`/api/climbs/${climb}/retire`).expect(200);
    const res = await agent.post(`/api/climbs/${climb}/reopen`).expect(200);
    expect(res.body.status).toBe('NEW');
  });

  it('deletes a climb with its ticks', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const session = await makeSession(agent, gym, daysAgo(0));
    await agent
      .post(`/api/sessions/${session}/ticks`)
      .send({ climbId: climb, tries: 1, sent: true });
    await agent.delete(`/api/climbs/${climb}`).expect(204);
    await agent.get(`/api/climbs/${climb}`).expect(404);
    const s = await agent.get(`/api/sessions/${session}`).expect(200);
    expect(s.body.ticks).toEqual([]);
    await agent.delete(`/api/climbs/${climb}`).expect(404);
  });

  it("hides other climbers' climbs", async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const climb = await makeClimb(a.agent, await makeLocation(a.agent));
    await b.agent.get(`/api/climbs/${climb}`).expect(404);
    await b.agent.patch(`/api/climbs/${climb}`).send({ name: 'Mine' }).expect(404);
    await b.agent.post(`/api/climbs/${climb}/retire`).expect(404);
    await b.agent.delete(`/api/climbs/${climb}`).expect(404);
    expect((await b.agent.get('/api/climbs').expect(200)).body.total).toBe(0);
  });
});
