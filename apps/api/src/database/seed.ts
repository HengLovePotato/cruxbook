/**
 * Seeds two demo climbers with ten weeks of realistic history:
 *   npm run db:seed   (or `node dist/database/seed.js` in the container)
 *
 * It runs through the real services (not raw inserts), so every tick style, climb status and
 * summary is produced by the same replay logic as the API. Dates are relative to "today" in each
 * demo user's time zone, so the dashboard always looks lived-in. Re-running replaces the demo
 * accounts and leaves every other account alone.
 */
import '../config/load-env.js';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module.js';
import { AuthService } from '../auth/auth.service.js';
import { ClimbsService } from '../climbs/climbs.service.js';
import { loadConfig } from '../config/config.js';
import { addDays, todayIn, weekStart } from '../domain/dates.js';
import type { Discipline, GradeScale } from '../domain/grades.js';
import { LocationsService } from '../locations/locations.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { User, type LocationKind } from './entities.js';

export const DEMO_PASSWORD = 'cruxbook-demo';

interface ClimbSpec {
  key: string;
  at: string;
  name: string;
  discipline: Discipline;
  scale: GradeScale;
  grade: string;
  sector?: string;
}

/** [climb key, tries, sent, hadBeta?] */
type TickSpec = [string, number, boolean, boolean?];

interface SessionSpec {
  /** Weeks before the current week (0 = this week) and day of week (0 = Monday). */
  week: number;
  day: number;
  at: string;
  minutes: number;
  energy: number;
  notes?: string;
  ticks: TickSpec[];
}

interface DemoUser {
  email: string;
  displayName: string;
  timezone: string;
  boulderScale: 'V' | 'FONT';
  routeScale: 'YDS' | 'FRENCH';
  locations: Array<{ key: string; name: string; kind: LocationKind; area: string; notes?: string }>;
  climbs: ClimbSpec[];
  sessions: SessionSpec[];
  retire?: string[];
  archive?: string[];
}

const B = (key: string, at: string, name: string, grade: string, sector?: string): ClimbSpec => ({
  key,
  at,
  name,
  discipline: 'BOULDER',
  scale: 'V',
  grade,
  sector,
});
const R = (key: string, at: string, name: string, grade: string, sector?: string): ClimbSpec => ({
  key,
  at,
  name,
  discipline: 'ROUTE',
  scale: 'YDS',
  grade,
  sector,
});

const ALEX: DemoUser = {
  email: 'demo@cruxbook.app',
  displayName: 'Alex Rivera',
  timezone: 'Asia/Kuala_Lumpur',
  boulderScale: 'V',
  routeScale: 'YDS',
  locations: [
    {
      key: 'north',
      name: 'Northside Bouldering',
      kind: 'GYM',
      area: 'Kuala Lumpur',
      notes: 'Sets change every second Monday.',
    },
    {
      key: 'harbour',
      name: 'Harbour Wall',
      kind: 'GYM',
      area: 'Petaling Jaya',
      notes: 'Lead walls up to 16 m. Bring your own rope.',
    },
    {
      key: 'ridge',
      name: 'Limestone Ridge',
      kind: 'CRAG',
      area: 'Ipoh',
      notes: 'Shade after 2 pm. Approach 15 minutes.',
    },
    {
      key: 'mill',
      name: 'Old Mill Climbing',
      kind: 'GYM',
      area: 'Kuala Lumpur',
      notes: 'Closed for renovation.',
    },
  ],
  climbs: [
    B('slab', 'north', 'Slab Happy', 'V2', 'Slab wall, green'),
    B('mantle', 'north', 'Mantle Piece', 'V2', 'Slab wall, white'),
    B('pinch', 'north', 'Pinch Me', 'V2', 'Arete, blue'),
    B('quiet', 'north', 'Quiet Feet', 'V2', 'Vert wall, pink'),
    B('toaster', 'north', 'The Toaster', 'V3', 'Cave, yellow'),
    B('heel', 'north', 'Heel Hook Hero', 'V3', 'Cave, orange'),
    B('sloper', 'north', 'Sloper Season', 'V3', 'Overhang, purple'),
    B('arete', 'north', 'Arete You Sure', 'V3', 'Arete, red'),
    B('pocket', 'north', 'Pocket Rocket', 'V4', 'Overhang, black'),
    B('kneebar', 'north', 'Kneebar Cafe', 'V4', 'Cave, teal'),
    B('dyno', 'north', 'Dyno Might', 'V5', 'Comp wall, white'),
    B('cave', 'north', 'Cave Exit', 'V6', 'Cave lip, black'),
    B('crimp', 'north', 'Crimp Shrimp', 'V4', 'Vert wall, yellow'),
    B('roof', 'north', 'Through the Roof', 'V5', 'Roof, red'),
    R('salt', 'harbour', 'Salt Spray', '5.9', 'Lane 2'),
    R('light', 'harbour', 'Lighthouse Arete', '5.10a', 'Lane 4'),
    R('gull', 'harbour', 'Gull Wing', '5.10b', 'Lane 5'),
    R('tidal', 'harbour', 'Tidal Pull', '5.10c', 'Lane 7'),
    R('barnacle', 'harbour', 'Barnacle Crack', '5.10d', 'Lane 8'),
    R('anchor', 'harbour', "Anchor's Away", '5.11a', 'Lead cave'),
    B('harbourb', 'harbour', 'Dockside Traverse', 'V3', 'Bouldering corner'),
    R('morning', 'ridge', 'Morning Glory', '5.10a', 'Main wall'),
    R('swallow', 'ridge', "Swallow's Nest", '5.9', 'Main wall'),
    R('sun', 'ridge', 'Sun Trap', '5.10c', 'Sun wall'),
    R('tufa', 'ridge', 'Tufa Tuesday', '5.11b', 'Tufa cave'),
    B('millb', 'mill', 'Grain Silo', 'V3', 'Back room'),
    B('millproj', 'mill', 'Millstone', 'V5', 'Back room'),
  ],
  sessions: [
    {
      week: 9,
      day: 1,
      at: 'mill',
      minutes: 90,
      energy: 3,
      notes: 'Last session before the Mill closed.',
      ticks: [
        ['millb', 3, true],
        ['millproj', 6, false],
      ],
    },
    {
      week: 9,
      day: 4,
      at: 'north',
      minutes: 100,
      energy: 4,
      ticks: [
        ['slab', 1, true],
        ['mantle', 2, true],
        ['toaster', 5, false],
        ['pinch', 1, true, true],
      ],
    },
    {
      week: 8,
      day: 2,
      at: 'north',
      minutes: 120,
      energy: 3,
      ticks: [
        ['toaster', 3, true],
        ['heel', 4, false],
        ['quiet', 1, true],
      ],
    },
    {
      week: 8,
      day: 5,
      at: 'harbour',
      minutes: 150,
      energy: 4,
      notes: 'First lead session of the block.',
      ticks: [
        ['salt', 1, true],
        ['light', 2, true],
        ['gull', 3, false],
      ],
    },
    {
      week: 7,
      day: 1,
      at: 'north',
      minutes: 110,
      energy: 2,
      notes: 'Tired from work, kept it easy.',
      ticks: [
        ['heel', 3, true],
        ['slab', 1, true],
        ['sloper', 4, false],
      ],
    },
    // Week 6: travel, no climbing (breaks the streak).
    {
      week: 5,
      day: 5,
      at: 'ridge',
      minutes: 240,
      energy: 5,
      notes: 'Perfect conditions, dry rock.',
      ticks: [
        ['swallow', 1, true],
        ['morning', 1, true, false],
        ['sun', 3, false],
      ],
    },
    {
      week: 5,
      day: 6,
      at: 'ridge',
      minutes: 180,
      energy: 3,
      ticks: [
        ['sun', 2, true],
        ['tufa', 2, false],
      ],
    },
    {
      week: 4,
      day: 1,
      at: 'north',
      minutes: 120,
      energy: 4,
      ticks: [
        ['sloper', 2, true],
        ['arete', 1, true, true],
        ['pocket', 5, false],
        ['kneebar', 4, false],
      ],
    },
    {
      week: 4,
      day: 3,
      at: 'harbour',
      minutes: 150,
      energy: 4,
      ticks: [
        ['gull', 1, true],
        ['tidal', 4, false],
        ['harbourb', 1, true],
      ],
    },
    {
      week: 3,
      day: 1,
      at: 'north',
      minutes: 130,
      energy: 5,
      notes: 'Strong day. Pocket Rocket finally went.',
      ticks: [
        ['pocket', 2, true],
        ['kneebar', 3, false],
        ['dyno', 6, false],
        ['slab', 1, true],
      ],
    },
    {
      week: 3,
      day: 4,
      at: 'harbour',
      minutes: 140,
      energy: 3,
      ticks: [
        ['tidal', 2, true],
        ['barnacle', 3, false],
        ['light', 1, true],
      ],
    },
    {
      week: 2,
      day: 0,
      at: 'north',
      minutes: 120,
      energy: 4,
      ticks: [
        ['kneebar', 2, true],
        ['crimp', 3, false],
        ['dyno', 5, false],
        ['cave', 4, false],
      ],
    },
    {
      week: 2,
      day: 5,
      at: 'ridge',
      minutes: 210,
      energy: 4,
      ticks: [
        ['tufa', 4, false],
        ['morning', 1, true],
      ],
    },
    {
      week: 1,
      day: 1,
      at: 'north',
      minutes: 140,
      energy: 5,
      ticks: [
        ['dyno', 3, true],
        ['crimp', 2, true],
        ['cave', 5, false],
        ['roof', 1, true, true],
      ],
    },
    {
      week: 1,
      day: 3,
      at: 'harbour',
      minutes: 150,
      energy: 3,
      ticks: [
        ['barnacle', 2, true],
        ['anchor', 4, false],
      ],
    },
    {
      week: 0,
      day: 0,
      at: 'north',
      minutes: 90,
      energy: 3,
      notes: 'New set on the slab wall.',
      ticks: [
        ['cave', 4, false],
        ['heel', 1, true],
        ['quiet', 1, true],
      ],
    },
    {
      week: 0,
      day: 2,
      at: 'harbour',
      minutes: 120,
      energy: 4,
      ticks: [
        ['anchor', 3, false],
        ['salt', 1, true],
      ],
    },
  ],
  retire: ['millproj'],
  archive: ['mill'],
};

const JORDAN: DemoUser = {
  email: 'jordan@cruxbook.app',
  displayName: 'Jordan Lefevre',
  timezone: 'Europe/Paris',
  boulderScale: 'FONT',
  routeScale: 'FRENCH',
  locations: [
    { key: 'forest', name: 'Forest Boulders', kind: 'CRAG', area: 'Fontainebleau region' },
    { key: 'bloc', name: 'Bloc Republic', kind: 'GYM', area: 'Paris' },
  ],
  climbs: [
    {
      key: 'a',
      at: 'forest',
      name: 'La Marie-Rose',
      discipline: 'BOULDER',
      scale: 'FONT',
      grade: '6A',
      sector: 'Bas Cuvier',
    },
    {
      key: 'b',
      at: 'forest',
      name: 'Le Toit du Cul',
      discipline: 'BOULDER',
      scale: 'FONT',
      grade: '6B+',
      sector: 'Rocher Canon',
    },
    {
      key: 'c',
      at: 'forest',
      name: 'Pierre Plate',
      discipline: 'BOULDER',
      scale: 'FONT',
      grade: '5+',
      sector: 'Bas Cuvier',
    },
    {
      key: 'd',
      at: 'bloc',
      name: 'Jaune 14',
      discipline: 'BOULDER',
      scale: 'FONT',
      grade: '6C',
      sector: 'Mur central',
    },
    {
      key: 'e',
      at: 'bloc',
      name: 'Bleu 9',
      discipline: 'BOULDER',
      scale: 'FONT',
      grade: '6A+',
      sector: 'Dévers',
    },
  ],
  sessions: [
    {
      week: 3,
      day: 5,
      at: 'forest',
      minutes: 200,
      energy: 4,
      ticks: [
        ['c', 1, true],
        ['a', 3, true],
        ['b', 6, false],
      ],
    },
    {
      week: 1,
      day: 2,
      at: 'bloc',
      minutes: 100,
      energy: 3,
      ticks: [
        ['d', 5, false],
        ['e', 1, true, true],
      ],
    },
    { week: 0, day: 1, at: 'bloc', minutes: 90, energy: 4, ticks: [['d', 2, true]] },
  ],
};

async function seedUser(
  spec: DemoUser,
  services: {
    auth: AuthService;
    locations: LocationsService;
    climbs: ClimbsService;
    sessions: SessionsService;
    db: DataSource;
  },
) {
  await services.db.getRepository(User).delete({ email: spec.email });
  const user = await services.auth.register({
    email: spec.email,
    password: DEMO_PASSWORD,
    displayName: spec.displayName,
    timezone: spec.timezone,
    boulderScale: spec.boulderScale,
    routeScale: spec.routeScale,
  });

  const locationIds = new Map<string, string>();
  for (const l of spec.locations) {
    const loc = await services.locations.create(user, {
      name: l.name,
      kind: l.kind,
      area: l.area,
      notes: l.notes ?? null,
    });
    locationIds.set(l.key, loc.id);
  }

  const climbIds = new Map<string, string>();
  for (const c of spec.climbs) {
    const climb = await services.climbs.create(user, {
      locationId: locationIds.get(c.at)!,
      name: c.name,
      discipline: c.discipline,
      gradeScale: c.scale,
      grade: c.grade,
      sector: c.sector ?? null,
    });
    climbIds.set(c.key, climb.id);
  }

  const today = todayIn(spec.timezone);
  const monday = weekStart(today);
  let ticks = 0;
  for (const s of spec.sessions) {
    const date = addDays(monday, -7 * s.week + s.day);
    if (date > today) continue; // early in the week: skip sessions that would be in the future
    const session = await services.sessions.create(user, {
      locationId: locationIds.get(s.at)!,
      date,
      durationMinutes: s.minutes,
      energy: s.energy,
      notes: s.notes ?? null,
    });
    for (const [key, tries, sent, hadBeta] of s.ticks) {
      await services.sessions.addTick(user, session.id, {
        climbId: climbIds.get(key)!,
        tries,
        sent,
        hadBeta: hadBeta ?? false,
      });
      ticks += 1;
    }
  }

  for (const key of spec.retire ?? []) await services.climbs.retire(user, climbIds.get(key)!);
  for (const key of spec.archive ?? []) {
    await services.locations.update(user, locationIds.get(key)!, { archived: true });
  }
  console.info(
    `Seeded ${spec.email} (${spec.climbs.length} climbs, ${spec.sessions.length} sessions, ${ticks} ticks)`,
  );
}

const app = await NestFactory.createApplicationContext(AppModule.register(loadConfig()), {
  logger: ['error', 'warn'],
});
const services = {
  auth: app.get(AuthService),
  locations: app.get(LocationsService),
  climbs: app.get(ClimbsService),
  sessions: app.get(SessionsService),
  db: app.get(DataSource),
};
for (const spec of [ALEX, JORDAN]) await seedUser(spec, services);
console.info(`Demo password for both accounts: ${DEMO_PASSWORD}`);
await app.close();
