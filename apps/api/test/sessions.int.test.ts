import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

const tick = (agent: Agent, session: string, body: Record<string, unknown>) =>
  agent.post(`/api/sessions/${session}/ticks`).send(body);

const styles = async (agent: Agent, climb: string) =>
  (await agent.get(`/api/climbs/${climb}`).expect(200)).body.ticks.map(
    (t: { style: string }) => t.style,
  );

describe('sessions', () => {
  it('creates, lists, edits and deletes sessions', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const created = await agent
      .post('/api/sessions')
      .send({ locationId: gym, date: daysAgo(1), durationMinutes: 95, energy: 4, notes: ' Good ' })
      .expect(201);
    expect(created.body).toMatchObject({
      date: daysAgo(1),
      durationMinutes: 95,
      energy: 4,
      notes: 'Good',
      tickCount: 0,
      tries: 0,
      sends: 0,
      hardestBoulder: null,
      hardestRoute: null,
      ticks: [],
      location: { id: gym, name: 'Test Gym' },
    });
    await makeSession(agent, gym, daysAgo(10));
    const list = await agent.get('/api/sessions').expect(200);
    expect(list.body.total).toBe(2);
    expect(list.body.items[0].date).toBe(daysAgo(1)); // newest first
    const ranged = await agent.get(`/api/sessions?from=${daysAgo(5)}&to=${daysAgo(0)}`).expect(200);
    expect(ranged.body.total).toBe(1);

    const edited = await agent
      .patch(`/api/sessions/${created.body.id}`)
      .send({ energy: 2, notes: null })
      .expect(200);
    expect(edited.body).toMatchObject({ energy: 2, notes: null });
    await agent.delete(`/api/sessions/${created.body.id}`).expect(204);
    await agent.get(`/api/sessions/${created.body.id}`).expect(404);
  });

  it('validates dates and ranges', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const future = await agent
      .post('/api/sessions')
      .send({ locationId: gym, date: daysAgo(-3) })
      .expect(422);
    expect(future.body.message).toMatch(/cannot be in the future/);
    await agent.post('/api/sessions').send({ locationId: gym, date: '2026-02-30' }).expect(400);
    await agent
      .post('/api/sessions')
      .send({ locationId: gym, date: daysAgo(0), energy: 9 })
      .expect(400);
    await agent
      .post('/api/sessions')
      .send({ locationId: gym, date: daysAgo(0), durationMinutes: 0 })
      .expect(400);
    await agent.get('/api/sessions?from=yesterday').expect(400);
  });

  it('uses the climber’s time zone for "today"', async () => {
    // At any moment it is already tomorrow (UTC) somewhere east of UTC+12.
    const { agent } = await signUp(app, { timezone: 'Pacific/Kiritimati' });
    const gym = await makeLocation(agent);
    const kiritimatiToday = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Pacific/Kiritimati',
    }).format(new Date());
    await agent.post('/api/sessions').send({ locationId: gym, date: kiritimatiToday }).expect(201);
  });

  it('refuses to move a session with ticks to another location', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const other = await makeLocation(agent, 'Other');
    const session = await makeSession(agent, gym, daysAgo(1));
    await agent.patch(`/api/sessions/${session}`).send({ locationId: other }).expect(200);
    const climb = await makeClimb(agent, other);
    await tick(agent, session, { climbId: climb, tries: 1, sent: false }).expect(201);
    await agent.patch(`/api/sessions/${session}`).send({ locationId: gym }).expect(409);
  });
});

describe('ticks', () => {
  it('ticks an existing climb and reports session totals', async () => {
    const { agent } = await signUp(app, { boulderScale: 'FONT' });
    const gym = await makeLocation(agent);
    const v3 = await makeClimb(agent, gym, { name: 'Three', grade: 'V3' });
    const v5 = await makeClimb(agent, gym, { name: 'Five', grade: 'V5' });
    const session = await makeSession(agent, gym, daysAgo(0));
    const res = await tick(agent, session, { climbId: v3, tries: 1, sent: true }).expect(201);
    expect(res.body).toMatchObject({
      sessionId: session,
      tries: 1,
      sent: true,
      hadBeta: false,
      style: 'FLASH',
      climb: { id: v3, status: 'SENT', grade: { display: '6A' } },
    });
    await tick(agent, session, { climbId: v5, tries: 4, sent: false }).expect(201);
    const s = await agent.get(`/api/sessions/${session}`).expect(200);
    expect(s.body).toMatchObject({ tickCount: 2, tries: 5, sends: 1 });
    expect(s.body.hardestBoulder).toMatchObject({ label: 'V3', display: '6A' });
  });

  it('creates a climb inline at the session’s location', async () => {
    const { agent } = await signUp(app);
    const crag = await makeLocation(agent, 'Crag', 'CRAG');
    const session = await makeSession(agent, crag, daysAgo(0));
    const res = await tick(agent, session, {
      newClimb: { name: 'New Line', discipline: 'ROUTE', gradeScale: 'FRENCH', grade: '6b' },
      tries: 1,
      sent: true,
    }).expect(201);
    expect(res.body.style).toBe('ONSIGHT');
    const climb = await agent.get(`/api/climbs/${res.body.climb.id}`).expect(200);
    expect(climb.body).toMatchObject({
      location: { id: crag },
      status: 'SENT',
      sendStyle: 'ONSIGHT',
      sentOn: daysAgo(0),
      grade: { display: '5.10d' },
    });
  });

  it('validates the tick body', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const session = await makeSession(agent, gym, daysAgo(0));
    await tick(agent, session, { tries: 1, sent: true }).expect(422);
    await tick(agent, session, {
      climbId: climb,
      newClimb: { name: 'X', discipline: 'BOULDER', gradeScale: 'V', grade: 'V1' },
      tries: 1,
      sent: true,
    }).expect(422);
    await tick(agent, session, { climbId: climb, tries: 0, sent: true }).expect(400);
    await tick(agent, session, { climbId: climb, tries: 1 }).expect(400);
    await tick(agent, session, {
      newClimb: { name: 'X', discipline: 'BOULDER', gradeScale: 'V' },
      tries: 1,
      sent: true,
    }).expect(400);
  });

  it('refuses climbs from another location and duplicate ticks', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const other = await makeLocation(agent, 'Other');
    const elsewhere = await makeClimb(agent, other);
    const here = await makeClimb(agent, gym);
    const session = await makeSession(agent, gym, daysAgo(0));
    const res = await tick(agent, session, { climbId: elsewhere, tries: 1, sent: true }).expect(
      422,
    );
    expect(res.body.message).toMatch(/different location/);
    await tick(agent, session, { climbId: here, tries: 1, sent: false }).expect(201);
    const dup = await tick(agent, session, { climbId: here, tries: 1, sent: true }).expect(409);
    expect(dup.body.message).toMatch(/already ticked/);
  });

  it('labels a project, its redpoint and repeats from history', async () => {
    const { agent } = await signUp(app);
    const crag = await makeLocation(agent, 'Crag', 'CRAG');
    const route = await makeClimb(agent, crag, {
      discipline: 'ROUTE',
      gradeScale: 'YDS',
      grade: '5.11a',
    });
    const s1 = await makeSession(agent, crag, daysAgo(20));
    const s2 = await makeSession(agent, crag, daysAgo(10));
    const s3 = await makeSession(agent, crag, daysAgo(2));
    await tick(agent, s1, { climbId: route, tries: 3, sent: false }).expect(201);
    await tick(agent, s2, { climbId: route, tries: 2, sent: true }).expect(201);
    await tick(agent, s3, { climbId: route, tries: 1, sent: true }).expect(201);
    expect(await styles(agent, route)).toEqual(['ATTEMPT', 'REDPOINT', 'REPEAT']);
    const c = await agent.get(`/api/climbs/${route}`).expect(200);
    expect(c.body).toMatchObject({
      status: 'SENT',
      sendStyle: 'REDPOINT',
      sentOn: daysAgo(10),
      triesToSend: 5,
      sessionsToSend: 2,
      totalTries: 6,
      repeats: 1,
    });
  });

  it('replays later ticks when an earlier one is edited or deleted', async () => {
    const { agent } = await signUp(app);
    const crag = await makeLocation(agent, 'Crag', 'CRAG');
    const route = await makeClimb(agent, crag, {
      discipline: 'ROUTE',
      gradeScale: 'YDS',
      grade: '5.10a',
    });
    const s1 = await makeSession(agent, crag, daysAgo(5));
    const s2 = await makeSession(agent, crag, daysAgo(1));
    const first = await tick(agent, s1, { climbId: route, tries: 2, sent: false }).expect(201);
    await tick(agent, s2, { climbId: route, tries: 1, sent: true, hadBeta: true }).expect(201);
    expect(await styles(agent, route)).toEqual(['ATTEMPT', 'REDPOINT']);

    // The first visit was actually a clean first-go send: everything after becomes a repeat.
    const edited = await agent
      .patch(`/api/ticks/${first.body.id}`)
      .send({ tries: 1, sent: true })
      .expect(200);
    expect(edited.body.style).toBe('ONSIGHT');
    expect(await styles(agent, route)).toEqual(['ONSIGHT', 'REPEAT']);

    // Deleting it leaves the beta-assisted first-go send: a flash.
    await agent.delete(`/api/ticks/${first.body.id}`).expect(204);
    expect(await styles(agent, route)).toEqual(['FLASH']);
    const c = await agent.get(`/api/climbs/${route}`).expect(200);
    expect(c.body).toMatchObject({ sendStyle: 'FLASH', sentOn: daysAgo(1), repeats: 0 });
  });

  it('turns a sent climb back into a project when its only send is undone', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const s = await makeSession(agent, gym, daysAgo(0));
    const t = await tick(agent, s, { climbId: climb, tries: 3, sent: true }).expect(201);
    await agent.patch(`/api/ticks/${t.body.id}`).send({ sent: false }).expect(200);
    const c = await agent.get(`/api/climbs/${climb}`).expect(200);
    expect(c.body).toMatchObject({ status: 'PROJECT', sendStyle: null, sentOn: null });
    await agent.delete(`/api/ticks/${t.body.id}`).expect(204);
    expect((await agent.get(`/api/climbs/${climb}`).expect(200)).body.status).toBe('NEW');
  });

  it('replays every climb in a session that is re-dated or deleted', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const early = await makeSession(agent, gym, daysAgo(10));
    const late = await makeSession(agent, gym, daysAgo(2));
    await tick(agent, early, { climbId: climb, tries: 4, sent: false }).expect(201);
    await tick(agent, late, { climbId: climb, tries: 1, sent: true }).expect(201);
    expect(await styles(agent, climb)).toEqual(['ATTEMPT', 'REDPOINT']);

    // Move the failed session after the send: the send becomes a first-go flash.
    await agent
      .patch(`/api/sessions/${early}`)
      .send({ date: daysAgo(1) })
      .expect(200);
    expect(await styles(agent, climb)).toEqual(['FLASH', 'ATTEMPT']);

    await agent.delete(`/api/sessions/${late}`).expect(204);
    const c = await agent.get(`/api/climbs/${climb}`).expect(200);
    expect(c.body).toMatchObject({ status: 'PROJECT', totalTries: 4 });
  });

  it('keeps styles consistent under concurrent ticks on one climb', async () => {
    const { agent } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const sessions = await Promise.all(
      Array.from({ length: 8 }, (_, i) => makeSession(agent, gym, daysAgo(8 - i))),
    );
    const results = await Promise.all(
      sessions.map((s) => tick(agent, s, { climbId: climb, tries: 1, sent: true })),
    );
    expect(results.map((r) => r.status)).toEqual(Array(8).fill(201));
    // Exactly one first ascent (the earliest date) and seven repeats, whatever the commit order.
    expect(await styles(agent, climb)).toEqual(['FLASH', ...Array(7).fill('REPEAT')]);
    const c = await agent.get(`/api/climbs/${climb}`).expect(200);
    expect(c.body).toMatchObject({ sentOn: daysAgo(8), totalTries: 8, repeats: 7 });
  });

  it("isolates other climbers' sessions and ticks", async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const gym = await makeLocation(a.agent);
    const climb = await makeClimb(a.agent, gym);
    const session = await makeSession(a.agent, gym, daysAgo(0));
    const t = await tick(a.agent, session, { climbId: climb, tries: 1, sent: true }).expect(201);
    await b.agent.get(`/api/sessions/${session}`).expect(404);
    await b.agent.patch(`/api/ticks/${t.body.id}`).send({ tries: 9 }).expect(404);
    await b.agent.delete(`/api/ticks/${t.body.id}`).expect(404);
    const bGym = await makeLocation(b.agent);
    const bSession = await makeSession(b.agent, bGym, daysAgo(0));
    await tick(b.agent, bSession, { climbId: climb, tries: 1, sent: true }).expect(404);
  });
});

describe('database constraints', () => {
  it('rejects a sent tick stored as an attempt even without the API', async () => {
    const { agent, id: userId } = await signUp(app);
    const gym = await makeLocation(agent);
    const climb = await makeClimb(agent, gym);
    const session = await makeSession(agent, gym, daysAgo(0));
    const db = app.get(DataSource);
    await expect(
      db.query(
        `INSERT INTO ticks (user_id, session_id, climb_id, tries, sent, style)
         VALUES ($1, $2, $3, 1, true, 'ATTEMPT')`,
        [userId, session, climb],
      ),
    ).rejects.toThrow(/ticks_sent_matches_style/);
    await expect(
      db.query(`UPDATE climbs SET status = 'SENT' WHERE id = $1`, [climb]),
    ).rejects.toThrow(/climbs_sent_has_style/);
  });
});
