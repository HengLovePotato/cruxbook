import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb, signUp } from './helpers.js';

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

const http = () => request(app.getHttpServer());

describe('public endpoints', () => {
  it('reports health without a session', async () => {
    await http().get('/api/health').expect(200, { status: 'ok', database: 'up' });
  });

  it('serves the grade table without a session', async () => {
    const res = await http().get('/api/grades').expect(200);
    expect(res.headers['cache-control']).toContain('max-age');
    expect(res.body.BOULDER[0]).toEqual({ index: 0, FONT: '3', V: 'VB' });
  });

  it('rejects protected routes without a session', async () => {
    const res = await http().get('/api/climbs').expect(401);
    expect(res.body.message).toBe('Sign in to continue');
  });
});

describe('register', () => {
  it('creates an account, normalises the email and sets an httpOnly session cookie', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({
        email: '  Sam@Example.COM ',
        password: 'correct horse battery',
        displayName: '  Sam ',
        timezone: 'Asia/Kuala_Lumpur',
        boulderScale: 'FONT',
      })
      .expect(201);
    expect(res.body).toMatchObject({
      email: 'sam@example.com',
      displayName: 'Sam',
      timezone: 'Asia/Kuala_Lumpur',
      boulderScale: 'FONT',
      routeScale: 'YDS',
    });
    expect(res.body).not.toHaveProperty('passwordHash');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/cruxbook_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api/);
  });

  it('refuses a duplicate email regardless of case', async () => {
    await signUp(app, { email: 'dup@example.com' });
    const res = await http()
      .post('/api/auth/register')
      .send({ email: 'DUP@example.com', password: 'correct horse battery', displayName: 'X' })
      .expect(409);
    expect(res.body.message).toMatch(/already exists/);
  });

  it.each([
    [{ email: 'nope', password: 'correct horse battery', displayName: 'A' }, /valid email/],
    [{ email: 'a@b.co', password: 'short', displayName: 'A' }, /at least 10/],
    [
      { email: 'a@b.co', password: 'correct horse battery', displayName: '   ' },
      /must not be empty/,
    ],
    [
      {
        email: 'a@b.co',
        password: 'correct horse battery',
        displayName: 'A',
        timezone: 'Mars/Base',
      },
      /IANA time zone/,
    ],
    [
      { email: 'a@b.co', password: 'correct horse battery', displayName: 'A', boulderScale: 'YDS' },
      /boulderScale/,
    ],
    [
      { email: 'a@b.co', password: 'correct horse battery', displayName: 'A', isAdmin: true },
      /should not exist/,
    ],
  ])('validates input %#', async (body, message) => {
    const res = await http().post('/api/auth/register').send(body).expect(400);
    expect(String(res.body.message)).toMatch(message);
  });
});

describe('login, me and logout', () => {
  it('signs in with the right password only', async () => {
    await signUp(app, { email: 'login@example.com' });
    await http()
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'wrong password!!' })
      .expect(401);
    await http()
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'correct horse battery' })
      .expect(401);
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ email: 'LOGIN@example.com', password: 'correct horse battery' })
      .expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.email).toBe('login@example.com');
  });

  it('ends the session on logout', async () => {
    const { agent } = await signUp(app);
    const res = await agent.post('/api/auth/logout').expect(204);
    expect(String(res.headers['set-cookie'])).toMatch(/cruxbook_session=;/);
    await agent.get('/api/auth/me').expect(401);
  });

  it('allows logout without a session', async () => {
    await http().post('/api/auth/logout').expect(204);
  });

  it('reports the session state without failing when signed out', async () => {
    await http().get('/api/auth/session').expect(200, { user: null });
    const { agent, email } = await signUp(app);
    const res = await agent.get('/api/auth/session').expect(200);
    expect(res.body.user.email).toBe(email);
  });

  it('rejects a forged cookie', async () => {
    await http().get('/api/auth/me').set('Cookie', 'cruxbook_session=forged').expect(401);
  });

  it('updates the profile', async () => {
    const { agent } = await signUp(app);
    const res = await agent
      .patch('/api/auth/me')
      .send({ displayName: 'Renamed', routeScale: 'FRENCH', timezone: 'Europe/Paris' })
      .expect(200);
    expect(res.body).toMatchObject({
      displayName: 'Renamed',
      routeScale: 'FRENCH',
      timezone: 'Europe/Paris',
    });
    await agent.patch('/api/auth/me').send({ routeScale: 'V' }).expect(400);
    await agent.patch('/api/auth/me').send({ email: 'x@y.z' }).expect(400);
  });
});

describe('rate limiting', () => {
  it('limits login attempts per minute', async () => {
    const limited = await createTestApp({ authRateLimit: 3 });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await request(limited.getHttpServer())
          .post('/api/auth/login')
          .send({ email: 'x@example.com', password: 'whatever-password' });
        statuses.push(res.status);
      }
      expect(statuses).toEqual([401, 401, 401, 429, 429]);
    } finally {
      await limited.close();
    }
  });
});
