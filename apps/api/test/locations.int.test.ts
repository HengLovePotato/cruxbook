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

describe('locations', () => {
  it('creates, lists, updates and deletes a location', async () => {
    const { agent } = await signUp(app);
    const created = await agent
      .post('/api/locations')
      .send({ name: '  Granite Hall ', kind: 'GYM', area: 'Leeds', notes: '' })
      .expect(201);
    expect(created.body).toMatchObject({
      name: 'Granite Hall',
      kind: 'GYM',
      area: 'Leeds',
      notes: null,
      archived: false,
      climbCount: 0,
      sessionCount: 0,
      lastSessionOn: null,
    });
    const id = created.body.id;
    const updated = await agent
      .patch(`/api/locations/${id}`)
      .send({ name: 'Granite Hall North', kind: 'CRAG' })
      .expect(200);
    expect(updated.body).toMatchObject({ name: 'Granite Hall North', kind: 'CRAG' });
    const list = await agent.get('/api/locations').expect(200);
    expect(list.body.map((l: { id: string }) => l.id)).toEqual([id]);
    await agent.delete(`/api/locations/${id}`).expect(204);
    await agent.get(`/api/locations/${id}`).expect(404);
  });

  it('refuses duplicate names case-insensitively', async () => {
    const { agent } = await signUp(app);
    await makeLocation(agent, 'Crag One', 'CRAG');
    const res = await agent
      .post('/api/locations')
      .send({ name: 'crag one', kind: 'CRAG' })
      .expect(409);
    expect(res.body.message).toMatch(/already have a location/);
  });

  it('validates kind and name', async () => {
    const { agent } = await signUp(app);
    await agent.post('/api/locations').send({ name: 'X', kind: 'BEACH' }).expect(400);
    await agent.post('/api/locations').send({ name: '   ', kind: 'GYM' }).expect(400);
  });

  it('counts climbs and sessions and refuses to delete a used location', async () => {
    const { agent } = await signUp(app);
    const loc = await makeLocation(agent);
    await makeClimb(agent, loc);
    await makeSession(agent, loc, daysAgo(2));
    const res = await agent.get(`/api/locations/${loc}`).expect(200);
    expect(res.body).toMatchObject({ climbCount: 1, sessionCount: 1, lastSessionOn: daysAgo(2) });
    const del = await agent.delete(`/api/locations/${loc}`).expect(409);
    expect(del.body.message).toMatch(/Archive it instead/);
  });

  it('hides archived locations unless asked and blocks new sessions there', async () => {
    const { agent } = await signUp(app);
    const loc = await makeLocation(agent);
    await agent.patch(`/api/locations/${loc}`).send({ archived: true }).expect(200);
    expect((await agent.get('/api/locations').expect(200)).body).toHaveLength(0);
    expect((await agent.get('/api/locations?includeArchived=true').expect(200)).body).toHaveLength(
      1,
    );
    const res = await agent
      .post('/api/sessions')
      .send({ locationId: loc, date: daysAgo(0) })
      .expect(422);
    expect(res.body.message).toMatch(/archived/);
  });

  it("never exposes another climber's locations", async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const loc = await makeLocation(a.agent);
    await b.agent.get(`/api/locations/${loc}`).expect(404);
    await b.agent.patch(`/api/locations/${loc}`).send({ name: 'Mine now' }).expect(404);
    await b.agent.delete(`/api/locations/${loc}`).expect(404);
    expect((await b.agent.get('/api/locations').expect(200)).body).toEqual([]);
  });

  it('rejects malformed ids', async () => {
    const { agent } = await signUp(app);
    await agent.get('/api/locations/not-a-uuid').expect(400);
  });
});
