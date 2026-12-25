import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { AppConfig } from '../src/config/config.js';
import { TEST_DATABASE_URL } from './global-setup.js';

export type Agent = ReturnType<typeof request.agent>;

export async function createTestApp(overrides: Partial<AppConfig> = {}) {
  const config: AppConfig = {
    port: 0,
    databaseUrl: TEST_DATABASE_URL,
    corsOrigins: [],
    cookieSecure: false,
    sessionTtlDays: 30,
    authRateLimit: 10_000,
    ...overrides,
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register(config)],
  }).compile();
  const app: INestApplication = configureApp(
    moduleRef.createNestApplication({ logger: false }),
    config,
  );
  await app.init();
  return app;
}

/** Wipes every table (users cascade to everything else). */
export async function resetDb(app: INestApplication) {
  await app.get(DataSource).query('TRUNCATE users CASCADE');
}

let counter = 0;

/** Registers a fresh climber and returns a cookie-carrying agent. */
export async function signUp(
  app: INestApplication,
  overrides: {
    email?: string;
    timezone?: string;
    boulderScale?: 'V' | 'FONT';
    routeScale?: 'YDS' | 'FRENCH';
  } = {},
): Promise<{ agent: Agent; email: string; id: string }> {
  const agent = request.agent(app.getHttpServer());
  const email = overrides.email ?? `climber${++counter}-${Date.now()}@example.com`;
  const res = await agent
    .post('/api/auth/register')
    .send({
      email,
      password: 'correct horse battery',
      displayName: 'Test Climber',
      timezone: overrides.timezone ?? 'UTC',
      boulderScale: overrides.boulderScale,
      routeScale: overrides.routeScale,
    })
    .expect(201);
  return { agent, email, id: res.body.id as string };
}

/** Creates a location and returns its id. */
export async function makeLocation(agent: Agent, name = 'Test Gym', kind = 'GYM') {
  const res = await agent.post('/api/locations').send({ name, kind }).expect(201);
  return res.body.id as string;
}

export async function makeClimb(
  agent: Agent,
  locationId: string,
  body: Partial<{ name: string; discipline: string; gradeScale: string; grade: string }> = {},
) {
  const res = await agent
    .post('/api/climbs')
    .send({
      locationId,
      name: 'Test Problem',
      discipline: 'BOULDER',
      gradeScale: 'V',
      grade: 'V3',
      ...body,
    })
    .expect(201);
  return res.body.id as string;
}

export async function makeSession(agent: Agent, locationId: string, date: string) {
  const res = await agent.post('/api/sessions').send({ locationId, date }).expect(201);
  return res.body.id as string;
}

export const daysAgo = (n: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
