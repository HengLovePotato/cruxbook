<div align="center">

<img src="apps/web/public/favicon.svg" alt="" width="72" height="72" />

# Cruxbook

**A climbing logbook that knows how you sent it.**

Log gym and crag sessions, tick boulders and routes in any grade scale (V, Font, YDS, French), and let your replayed history decide onsight, flash, redpoint or repeat, with projects, a grade pyramid that shows what to climb next, and weekly streaks.

[![CI](https://github.com/HengLovePotato/cruxbook/actions/workflows/ci.yml/badge.svg)](https://github.com/HengLovePotato/cruxbook/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![NestJS 12](https://img.shields.io/badge/NestJS-12-e0234e?logo=nestjs)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)

![Cruxbook dashboard](docs/screenshots/dashboard.png)

</div>

## Why

Most climbers keep a notes file or a spreadsheet: date, gym, a list of grades. That record can't answer the questions climbers actually ask:

- **"Was that a flash or a redpoint?"** It depends on every earlier try, and the answer changes if you later remember you tried it last month.
- **"Am I ready to project the next grade?"** That needs your first sends grouped by grade, in a pyramid.
- **"Am I climbing consistently?"** Climbers don't climb every day, so a daily streak is the wrong measure.
- **"Is a 7A harder than a V6?"** Gyms, guidebooks and friends use different scales.

Cruxbook stores what you actually did (tries, sent or not, beta or not) and works the rest out.

## Features

- **Sessions and ticks.** Log a session at a gym or crag, then tick each climb with a tries stepper, a sent/not-yet toggle and an "I had beta" box. You can create a new climb inline while ticking.
- **Ascent styles derived from history.** Every tick is labelled **onsight**, **flash**, **redpoint** (shown as "send" for boulders), **repeat** or **attempt** by replaying all ticks of that climb in date order. Edit or delete an earlier tick, or move a session to another date, and every later label is corrected.
- **Projects with a state machine.** Climbs move through `NEW → PROJECT → SENT` on their own. You can **retire** a project you're giving up on and **reopen** it later. Retired climbs refuse new ticks, and sent climbs can't be retired.
- **Any grade scale.** Boulders in V or Fontainebleau, routes in YDS or French. Grades are stored exactly as entered, on a shared difficulty ladder, and shown in each climber's preferred scale.
- **Grade pyramid.** First sends for a window (30 days to all time) drawn as a 1-2-4-8 pyramid under a target grade, coloured by style, with plain advice such as "To support a V6 project, add 1 more V4, 2 more V3".
- **Dashboard.** Weekly streak (ISO weeks in your time zone), 12-week volume chart, hardest send, hardest recent send and hardest flash/onsight per discipline, active projects and recent sessions.
- **Places.** Gyms and crags with climb and session counts. A place with history can be archived but not deleted.
- **Accounts.** Email and password (Argon2id). Sessions use an httpOnly, SameSite=Lax cookie. Each climber's data is private, and other users' IDs return 404.
- **Works on a phone.** Responsive layout with a bottom tab bar on small screens.

| Session logging                                             | Climb history                                                        | Grade pyramid                                              |
| ----------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Logging ticks in a session](docs/screenshots/session.png) | ![A climb's history with derived styles](docs/screenshots/climb.png) | ![Grade pyramid with advice](docs/screenshots/pyramid.png) |

| Climbs list                                      | Sign in                                     | Phone                                                          |
| ------------------------------------------------ | ------------------------------------------- | -------------------------------------------------------------- |
| ![Filtering climbs](docs/screenshots/climbs.png) | ![Sign-in page](docs/screenshots/login.png) | ![Dashboard on a phone](docs/screenshots/mobile-dashboard.png) |

## Tech stack

| Layer   | Choice                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------- |
| Web app | React 19, TypeScript 6, Vite 8, React Router 8, TanStack Query 5, Tailwind CSS 4                        |
| API     | NestJS 12 (Express), class-validator, @nestjs/swagger (OpenAPI 3), @nestjs/throttler, helmet            |
| Data    | PostgreSQL 16, TypeORM 1 with hand-checked migrations, CHECK constraints and row locks                  |
| Auth    | Argon2id (`@node-rs/argon2`), opaque session tokens stored as SHA-256 hashes, httpOnly cookie           |
| Tests   | Vitest 5 (+ SWC for decorators), Supertest against real PostgreSQL, Testing Library + jsdom, Playwright |
| Tooling | npm workspaces, ESLint 10 (flat config), Prettier, GitHub Actions, Dependabot, Docker Compose           |

## Architecture

A React single-page app talks to a NestJS REST API over same-origin `/api` (Vite's dev server and nginx in Docker both proxy it), and the API stores everything in PostgreSQL. The business rules live in framework-free TypeScript under [`apps/api/src/domain`](apps/api/src/domain): grade ladders, the ascent-style replay, the pyramid and streaks. Services call those rules inside database transactions.

```mermaid
flowchart LR
  climber["Climber<br/>(browser)"] -- HTTPS --> web["Web app<br/>React + Vite<br/>(nginx in Docker)"]
  web -- "/api JSON + session cookie" --> api["API<br/>NestJS 12"]
  api --> domain["Domain rules<br/>grades · ascent replay ·<br/>pyramid · streak"]
  api -- "SQL, transactions,<br/>SELECT … FOR UPDATE" --> db[("PostgreSQL 16")]
```

Whenever a tick changes, the API locks the climb row, replays all of that climb's ticks in date order and stores the resulting styles and summary in the same transaction. Two people writing to the same climb at once therefore can't both record a first ascent. More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DATABASE.md](docs/DATABASE.md) · [docs/API.md](docs/API.md) · [ADRs](docs/adr/README.md).

## Quick start

### With Docker (one command)

```bash
git clone https://github.com/HengLovePotato/cruxbook.git
cd cruxbook
docker compose up --build
```

Open <http://localhost:8080>. The API applies migrations on start and (re)seeds the demo accounts. Swagger UI is at <http://localhost:3000/api/docs>.

### Locally (Node 22 + PostgreSQL 16)

```bash
npm install
cp apps/api/.env.example apps/api/.env     # adjust DATABASE_URL if needed

# Create the databases (or point DATABASE_URL / TEST_DATABASE_URL at your own)
createuser -P cruxbook                      # password: cruxbook
createdb -O cruxbook cruxbook
createdb -O cruxbook cruxbook_test

npm run db:migrate
npm run db:seed
npm run dev                                 # API on :3000, web on http://localhost:5173
```

### Demo accounts

| Email                 | Password        | What's in it                                                                                                                                                                                              |
| --------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `demo@cruxbook.app`   | `cruxbook-demo` | Alex: 10 weeks of history in Kuala Lumpur time (V + YDS): 17 sessions at two gyms and a crag, projects, flashes, onsights, redpoints, repeats, a retired project, an archived gym and a gap in the streak |
| `jordan@cruxbook.app` | `cruxbook-demo` | Jordan: a small Fontainebleau/French logbook in Paris time                                                                                                                                                |

All seeded dates are relative to "today" in each demo user's time zone, so the dashboard always shows recent activity.

## Configuration

API environment variables (see [`apps/api/.env.example`](apps/api/.env.example)):

| Variable            | Default                                                       | Purpose                                                                                                              |
| ------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | (required)                                                    | PostgreSQL connection string                                                                                         |
| `TEST_DATABASE_URL` | `postgresql://cruxbook:cruxbook@localhost:5432/cruxbook_test` | Database the integration tests wipe and migrate (must differ from `DATABASE_URL`)                                    |
| `PORT`              | `3000`                                                        | API port                                                                                                             |
| `CORS_ORIGINS`      | empty                                                         | Comma-separated origins allowed with credentials. Empty means same-origin only, which is all the proxied setup needs |
| `COOKIE_SECURE`     | `false`                                                       | Set `true` behind HTTPS                                                                                              |
| `SESSION_TTL_DAYS`  | `30`                                                          | Session cookie lifetime                                                                                              |
| `AUTH_RATE_LIMIT`   | `10`                                                          | Login/register attempts per IP per minute                                                                            |
| `SEED_DEMO`         | (Docker only)                                                 | `true` reseeds the demo accounts on container start                                                                  |

Web: `VITE_API_PROXY` (default `http://localhost:3000`) sets where `npm run dev` and `npm run preview` proxy `/api`.

## Scripts

Run these from the repository root.

| Script                                                     | What it does                                                                                  |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `npm run dev`                                              | API (watch mode) and web dev server together                                                  |
| `npm run build`                                            | Build the API (`apps/api/dist`) and web app (`apps/web/dist`)                                 |
| `npm test`                                                 | API unit + integration tests (PostgreSQL) and web tests                                       |
| `npm run test:e2e`                                         | Playwright journeys (desktop + mobile) against the built app. Run `build` and `db:seed` first |
| `npm run lint` / `npm run format` / `npm run format:check` | ESLint and Prettier                                                                           |
| `npm run typecheck`                                        | `tsc --noEmit` in both workspaces                                                             |
| `npm run db:migrate`                                       | Apply pending migrations (`-w apps/api -- --revert` rolls back the last one)                  |
| `npm run db:migration:check`                               | Fail if the entities and migrations disagree                                                  |
| `npm run db:seed`                                          | Build the API and (re)create the demo accounts                                                |
| `npm run openapi:export`                                   | Regenerate `docs/openapi.yaml` from the code                                                  |

## Project structure

```text
cruxbook/
├── apps/
│   ├── api/                      NestJS REST API
│   │   ├── src/
│   │   │   ├── domain/           pure rules: grades, ascent replay, pyramid, streak (+ specs)
│   │   │   ├── auth/             register/login/logout, session cookie, global AuthGuard
│   │   │   ├── locations/        gyms and crags
│   │   │   ├── climbs/           climbs, grade parsing, AscentService (lock + replay)
│   │   │   ├── sessions/         sessions and ticks
│   │   │   ├── stats/            dashboard overview and pyramid
│   │   │   ├── database/         entities, migrations, migrate/check/seed scripts
│   │   │   └── common/ config/ health/ grades/
│   │   ├── test/                 integration tests (Supertest + PostgreSQL)
│   │   └── Dockerfile
│   └── web/                      React single-page app
│       ├── src/{api,components,pages,lib,test}/
│       ├── nginx.conf
│       └── Dockerfile
├── e2e/                          Playwright journeys
├── docs/                         architecture, database, API, ADRs, diagrams, screenshots
├── .github/                      CI workflow, Dependabot, issue and PR templates
└── docker-compose.yml
```

## Testing

```bash
npm test             # 48 API unit + 57 API integration + 32 web tests
npm run build && npm run db:seed && npm run test:e2e   # 3 Playwright journeys
```

- **Unit** (`apps/api/src/**/*.spec.ts`): grade conversion, style replay and every climb transition, the pyramid, streaks, config parsing.
- **Integration** (`apps/api/test`): the real NestJS app against a freshly migrated PostgreSQL database. Covers auth cookies, validation and rate limiting, isolation between users, re-labelling styles after edits, deletes and re-dating, **eight concurrent ticks on one climb**, CHECK constraints, a schema-drift check and a migration down/up round trip.
- **Web** (`apps/web/src/**/*.test.ts(x)`): the API client, the add-tick form, grade picker conversion, charts, auth redirects, and the sign-in, dashboard and pyramid pages.
- **End-to-end** (`e2e/`): a demo review, a new climber's flow from project to send with styles replayed after a delete, and phone navigation. Any browser console error fails the test.

What was verified while building it: lint, format, typecheck, all of the tests above, both builds, the container entrypoint path (migrate → seed → start from `dist/`), the UI in Chrome at desktop and phone sizes with no console errors, and a fresh `git clone` passing lint, tests and build. **Not verified here:** the Docker images. Docker Hub can't be reached from the build environment, so the image builds weren't run. The CI `docker` job builds both images on every push.

## Deployment

- **Docker Compose** (above) runs everything on one host. For production, set `COOKIE_SECURE=true` behind HTTPS, set `SEED_DEMO=false`, change the database password and back up the `db-data` volume.
- **Separately:** run the API image with `DATABASE_URL`; it migrates on start. Serve `apps/web/dist` from any static host that proxies `/api/` to the API, so the cookie stays same-origin. See [`apps/web/nginx.conf`](apps/web/nginx.conf).
- Health check: `GET /api/health` (checks the database).

## Roadmap

- Import from CSV (exported spreadsheets or other logbooks).
- Gym set dates, so climbs expire when a wall is reset.
- Shared logbooks for climbing partners (see who else ticked a climb).
- Per-climb video and beta links.
- An offline-first PWA for logging at crags with no signal.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, conventions (Conventional Commits, tests with every change) and how migrations work. By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
