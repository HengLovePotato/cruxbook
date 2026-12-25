# Architecture

This document explains how Cruxbook is built and why (an _explanation_ in Diátaxis terms). It follows the [C4 model](https://c4model.com/): system context, containers and the API's components, then the key flows and cross-cutting concerns. The diagrams are Mermaid sources in [`diagrams/`](diagrams/) with rendered SVGs next to them.

## Goals and constraints

- **Correct ascent styles, always.** A style (onsight, flash, redpoint, repeat) depends on everything that happened on a climb before it. It must stay correct when history is edited out of order and when two requests arrive at once.
- **Grade-scale neutral.** Climbers mix V, Font, YDS and French. What they typed is kept, and the app still compares and converts.
- **Personal and private.** Each climber sees only their own data.
- **Boring to run.** One `docker compose up`, one database, no queues or caches.
- **Testable rules.** The interesting logic is plain TypeScript functions that unit tests can call without NestJS or a database.

## System context

```mermaid
flowchart TB
  climber["<b>Climber</b><br/>[Person]<br/>Boulders and sport-climbs at gyms and crags;<br/>wants to know how each climb went and what to try next"]
  cruxbook["<b>Cruxbook</b><br/>[Software system]<br/>Climbing logbook: sessions, ticks in any grade scale,<br/>replayed ascent styles, projects, grade pyramid, streaks"]
  browser["<b>Web browser</b><br/>[External system]<br/>Desktop or phone"]

  climber -- "Uses" --> browser
  browser -- "HTTPS: pages and JSON API<br/>(session cookie)" --> cruxbook

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef system fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#999,stroke:#6b6b6b,color:#fff
  class climber person
  class cruxbook system
  class browser external
```

<sub>Source: [diagrams/c4-context.mmd](diagrams/c4-context.mmd) · rendered: [diagrams/c4-context.svg](diagrams/c4-context.svg)</sub>

Cruxbook has one kind of user, the climber, and no external integrations. Everything happens between the browser and the system.

## Containers

```mermaid
flowchart TB
  climber["<b>Climber</b><br/>[Person]"]

  subgraph cruxbook["Cruxbook [Software system]"]
    direction TB
    web["<b>Web app</b><br/>[Container: React 19, Vite, TanStack Query]<br/>Single-page app served by nginx;<br/>nginx also proxies /api"]
    api["<b>API</b><br/>[Container: NestJS 12, TypeORM 1]<br/>REST /api: auth, locations, climbs,<br/>sessions, ticks, stats; OpenAPI at /api/docs"]
    db[("<b>Database</b><br/>[Container: PostgreSQL 16]<br/>Users, sessions, logbook,<br/>CHECK constraints")]
  end

  climber -- "HTTPS" --> web
  web -- "JSON over HTTP, same origin<br/>(httpOnly SameSite=Lax cookie)" --> api
  api -- "SQL via node-postgres<br/>(transactions, row locks)" --> db

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef container fill:#438dd5,stroke:#2e6295,color:#fff
  class climber person
  class web,api,db container
```

<sub>Source: [diagrams/c4-container.mmd](diagrams/c4-container.mmd) · rendered: [diagrams/c4-container.svg](diagrams/c4-container.svg)</sub>

| Container | Technology                                                                                | Responsibility                                                                          |
| --------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Web app   | React 19, Vite 8, React Router 8, TanStack Query 5, Tailwind 4; served by nginx in Docker | Screens, forms, client-side routing, caching server state. Never computes styles itself |
| API       | NestJS 12 on Express, TypeORM 1, class-validator, @nestjs/swagger                         | Auth, validation, authorization, business rules, persistence, OpenAPI                   |
| Database  | PostgreSQL 16                                                                             | Source of truth. CHECK, UNIQUE and FK constraints back the rules up                     |

The browser only talks to one origin: nginx (or the Vite dev server) serves the SPA and proxies `/api/` to the API. This keeps the session cookie first-party, with no CORS or third-party-cookie rules involved ([ADR 0003](adr/0003-cookie-sessions.md)).

## Components (API)

```mermaid
flowchart TB
  web["Web app<br/>[Container]"]

  subgraph api["API [Container: NestJS]"]
    direction TB
    guard["<b>AuthGuard</b><br/>global; resolves cookie → user"]
    authc["<b>AuthController</b><br/>register, login, logout,<br/>session, me"]
    locc["<b>LocationsController</b>"]
    climbc["<b>ClimbsController</b><br/>CRUD, retire, reopen"]
    sessc["<b>Sessions + Ticks controllers</b>"]
    statc["<b>StatsController</b><br/>overview, pyramid"]
    clsvc["<b>ClimbsService</b><br/>grade parsing, transitions"]
    sesvc["<b>SessionsService</b><br/>tick rules, inline climbs"]
    ascent["<b>AscentService</b><br/>lock climbs, replay, store<br/>styles + summary"]
    stsvc["<b>StatsService</b>"]
    domain["<b>Domain (pure TS)</b><br/>grades · ascent · pyramid · streak"]
  end
  db[("PostgreSQL")]

  web --> guard
  guard --> authc & locc & climbc & sessc & statc
  climbc --> clsvc
  sessc --> sesvc
  statc --> stsvc
  sesvc --> clsvc
  sesvc --> ascent
  clsvc --> ascent
  stsvc --> clsvc & sesvc
  clsvc & ascent & stsvc --> domain
  authc & locc & clsvc & sesvc & ascent & stsvc --> db

  classDef comp fill:#85bbf0,stroke:#5d82a8,color:#000
  class guard,authc,locc,climbc,sessc,statc,clsvc,sesvc,ascent,stsvc,domain comp
```

<sub>Source: [diagrams/c4-component.mmd](diagrams/c4-component.mmd) · rendered: [diagrams/c4-component.svg](diagrams/c4-component.svg)</sub>

| Component           | Where                           | Notes                                                                                                        |
| ------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `AuthGuard`         | `auth/auth.guard.ts`            | Global guard. Resolves the cookie to a user, and routes opt out with `@Public()`                             |
| Controllers         | `*/…controller.ts`              | Thin: routing, DTO validation (global `ValidationPipe` with whitelist + forbid), Swagger metadata            |
| `ClimbsService`     | `climbs/climbs.service.ts`      | Grade parsing (`parseGrade`), filters and sorting, retire/reopen transitions                                 |
| `SessionsService`   | `sessions/sessions.service.ts`  | Session CRUD, tick rules (same location, not retired, one tick per climb per session), inline climb creation |
| `AscentService`     | `climbs/ascent.service.ts`      | Locks climbs in id order and replays their ticks; the only writer of derived columns                         |
| `StatsService`      | `stats/stats.service.ts`        | Overview (streak, volume, best sends) and pyramid                                                            |
| Domain              | `domain/*.ts`                   | `grades`, `ascent`, `pyramid`, `streak`, `dates`. No imports from NestJS or TypeORM                          |
| `QueryFailedFilter` | `common/query-failed.filter.ts` | Maps PostgreSQL constraint errors (unique, FK, check) to 409/422 instead of 500                              |

### The domain rules

**Grades** ([`grades.ts`](../apps/api/src/domain/grades.ts)). Each discipline has one difficulty ladder: Fontainebleau steps for boulders (finer than V) and French steps for routes (one-to-one with YDS in this table). A climb stores `grade_label` and `grade_scale` as entered, plus `grade_index` on the ladder. A V grade covers one or more Font steps and is indexed at the easiest of them (V3 → 6A). Display converts the index into the viewer's preferred scale. Pyramid levels are the _distinct_ grades of the display scale, so a V pyramid groups 6A and 6A+ together. See [ADR 0004](adr/0004-grade-ladder.md).

**Ascent replay** ([`ascent.ts`](../apps/api/src/domain/ascent.ts)). `replayClimb(discipline, ticks)` sorts a climb's ticks by session date, then session creation time, then tick creation time, and walks them:

| Situation                                                        | Style                                     |
| ---------------------------------------------------------------- | ----------------------------------------- |
| Not sent                                                         | `ATTEMPT`                                 |
| Sent, and an earlier tick was already a send                     | `REPEAT`                                  |
| Sent, no earlier tries, 1 try this session, route, no beta       | `ONSIGHT`                                 |
| Sent, no earlier tries, 1 try this session, boulder or with beta | `FLASH`                                   |
| Otherwise (first send after earlier tries)                       | `REDPOINT` (shown as "Send" for boulders) |

It also returns the climb summary: status (`NEW`, `PROJECT` or `SENT`), send style, send date, tries and sessions up to the send, total tries and repeats.

**Climb state machine.**

```mermaid
stateDiagram-v2
  direction LR
  [*] --> NEW: climb created
  NEW --> PROJECT: tick, not sent
  NEW --> SENT: tick, sent (onsight / flash / redpoint)
  PROJECT --> SENT: tick, sent (redpoint)
  PROJECT --> PROJECT: more failed ticks
  SENT --> SENT: more sends (repeat)
  SENT --> PROJECT: only send edited or deleted
  PROJECT --> NEW: all ticks deleted
  NEW --> RETIRED: retire
  PROJECT --> RETIRED: retire
  RETIRED --> NEW: reopen (no ticks)
  RETIRED --> PROJECT: reopen (has ticks)
  RETIRED --> SENT: existing tick edited to sent
  note right of RETIRED
    New ticks are refused (409)
    until the climb is reopened.
    A sent climb cannot be retired.
  end note
```

<sub>Source: [diagrams/state-climb.mmd](diagrams/state-climb.mmd) · rendered: [diagrams/state-climb.svg](diagrams/state-climb.svg)</sub>

Ticks drive the `NEW`/`PROJECT`/`SENT` transitions; replaying is the transition function. The climber moves a climb in and out of `RETIRED` (`assertCanApply`): retiring a sent climb or re-retiring is a 409, and so is ticking a retired climb or reopening one that isn't retired. If an existing tick on a retired climb is edited to "sent", the send wins (`resolveStatus`).

**Pyramid** ([`pyramid.ts`](../apps/api/src/domain/pyramid.ts)). Counts first sends (onsight, flash, redpoint; never repeats) per display grade in a window. The target is one grade above the hardest send unless one is chosen. Levels below it want 1, 2, 4 and 8 sends. `missing` per level and `ready` drive the advice text.

**Streak** ([`streak.ts`](../apps/api/src/domain/streak.ts)). Consecutive ISO weeks (Monday to Sunday in the climber's time zone) with at least one session. The current streak stays alive through the current week, so climbing last week but not yet this week still counts until Sunday night. Future-dated weeks are ignored.

## Frontend structure

```text
apps/web/src/
├── main.tsx           QueryClient (no retries on 4xx; a 401 anywhere clears the cached user)
├── App.tsx            route table: PublicOnly (login/register) and RequireAuth → Layout → pages
├── api/               fetch wrapper (ApiError), response types, TanStack Query hooks per resource
├── components/        Layout (top nav + mobile tab bar), badges, GradePicker, TriesStepper,
│                      AddTickForm, WeekChart, PyramidChart, guards, small UI primitives
├── pages/             one file per screen (Dashboard, Sessions, Session, Climbs, Climb, …)
└── lib/               date/label formatting and grade helpers
```

- **Server state only.** TanStack Query owns everything that comes from the API. Any mutation that touches ticks or climbs invalidates `climbs`, `sessions`, `stats` and `locations`, because styles, totals and the pyramid are all derived on the server.
- **Filters live in the URL** on the climbs page (`?status=PROJECT&sort=grade`), so views can be shared and survive a reload.
- **Start-up** calls `GET /api/auth/session`, which always answers 200 with `{ user }` or `{ user: null }`, so a signed-out visit logs no 401.

## Key flows

### Authentication

```mermaid
sequenceDiagram
  autonumber
  actor C as Climber
  participant W as Web app
  participant A as API (AuthController)
  participant G as AuthGuard
  participant D as PostgreSQL

  W->>A: GET /api/auth/session
  A-->>W: 200 { user: null }
  C->>W: email + password
  W->>A: POST /api/auth/login (JSON)
  Note over A: rate limit per IP (ThrottlerGuard)
  A->>D: SELECT user by lowercase email
  A->>A: argon2id verify (dummy hash if unknown email)
  alt wrong email or password
    A-->>W: 401 Email or password is incorrect
  else ok
    A->>D: DELETE expired sessions of user
    A->>D: INSERT auth_sessions (sha256(token), expires_at)
    A-->>W: 200 user + Set-Cookie cruxbook_session=token<br/>HttpOnly, SameSite=Lax, Path=/api
  end
  W->>G: GET /api/stats/overview (cookie)
  G->>D: SELECT session by sha256(token) JOIN user
  alt missing / expired
    G-->>W: 401 Sign in to continue
  else valid
    G->>A: request.user = user
    A-->>W: 200 overview
  end
  C->>W: Sign out
  W->>A: POST /api/auth/logout
  A->>D: DELETE auth_sessions row
  A-->>W: 204 + cleared cookie
```

<sub>Source: [diagrams/sequence-auth.mmd](diagrams/sequence-auth.mmd) · rendered: [diagrams/sequence-auth.svg](diagrams/sequence-auth.svg)</sub>

### Logging a tick (core flow)

```mermaid
sequenceDiagram
  autonumber
  actor C as Climber
  participant W as Web app
  participant S as SessionsService
  participant AS as AscentService
  participant R as replayClimb()<br/>(domain)
  participant D as PostgreSQL

  C->>W: Tick "Orange Overhang": 1 try, sent
  W->>S: POST /api/sessions/:id/ticks
  S->>D: BEGIN
  S->>D: SELECT session (owned by user)
  opt newClimb in body
    S->>D: INSERT climb at the session's location
  end
  S->>AS: lockClimbs([climbId])
  AS->>D: SELECT … FROM climbs WHERE id = $1 FOR UPDATE
  S->>S: same location? climb not RETIRED?<br/>not already ticked here?
  alt rule broken
    S-->>W: 409 / 422 with reason (ROLLBACK)
  else ok
    S->>D: INSERT tick (provisional style)
    S->>AS: recompute([climbId])
    AS->>D: SELECT all ticks of climb JOIN session dates
    AS->>R: ticks in any order
    R-->>AS: style per tick + summary<br/>(status, send style, sent on, tries, repeats)
    AS->>D: UPDATE changed tick styles
    AS->>D: UPDATE climb summary + status
    S->>D: COMMIT
    S-->>W: 201 tick with derived style
    W->>W: invalidate climbs, sessions, stats
    W-->>C: "Send" badge, updated totals
  end
```

<sub>Source: [diagrams/sequence-tick.mmd](diagrams/sequence-tick.mmd) · rendered: [diagrams/sequence-tick.svg](diagrams/sequence-tick.svg)</sub>

The same lock-then-replay pattern runs when a tick is edited or deleted, when a session is re-dated (every climb in it is replayed) and when a session is deleted (its ticks cascade, then the affected climbs are replayed). The integration suite checks the concurrency guarantee directly: eight simultaneous ticks on one climb in eight sessions always end as one `FLASH` on the earliest date and seven `REPEAT`s.

## Data flow

```mermaid
flowchart LR
  climber["👤 Climber<br/>(external entity)"]
  system(("0<br/>Cruxbook"))
  db[("D · PostgreSQL<br/>logbook data")]

  climber -- "credentials, places, climbs,<br/>sessions, ticks, preferences" --> system
  system -- "session cookie, logbook views,<br/>derived styles, streaks, pyramid" --> climber
  system -- "writes rows" --> db
  db -- "reads rows" --> system
```

<sub>Source: [diagrams/dfd-level0.mmd](diagrams/dfd-level0.mmd) · rendered: [diagrams/dfd-level0.svg](diagrams/dfd-level0.svg)</sub>

```mermaid
flowchart LR
  climber["👤 Climber"]

  p1(("1.0<br/>Authenticate"))
  p2(("2.0<br/>Manage places<br/>and climbs"))
  p3(("3.0<br/>Log sessions<br/>and ticks"))
  p4(("4.0<br/>Replay ascent<br/>styles"))
  p5(("5.0<br/>Compute stats"))

  d1[("D1 users +<br/>auth_sessions")]
  d2[("D2 locations")]
  d3[("D3 climbs")]
  d4[("D4 climbing_sessions")]
  d5[("D5 ticks")]

  climber -- "email, password" --> p1
  p1 -- "session cookie" --> climber
  p1 <--> d1

  climber -- "place / climb details, grade" --> p2
  p2 --> d2
  p2 --> d3

  climber -- "session, tries, sent, beta" --> p3
  p3 --> d4
  p3 --> d5
  p3 -- "climb ids changed" --> p4
  d5 -- "all ticks of a climb" --> p4
  d4 -- "session dates" --> p4
  p4 -- "tick styles" --> d5
  p4 -- "status, send style, counters" --> d3

  d3 --> p5
  d4 --> p5
  d5 --> p5
  p5 -- "streak, weekly volume,<br/>best sends, pyramid" --> climber
```

<sub>Source: [diagrams/dfd-level1.mmd](diagrams/dfd-level1.mmd) · rendered: [diagrams/dfd-level1.svg](diagrams/dfd-level1.svg)</sub>

Derived data (tick `style`, climb `status`, `send_style`, `sent_on` and the counters) is written only by process 4.0, _Replay ascent styles_. Statistics (5.0) read climbs' summaries rather than re-scanning ticks, which keeps the dashboard and pyramid queries simple.

## Cross-cutting concerns

| Concern          | Approach                                                                                                                                                                                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication   | Argon2id hashes; random 256-bit session token in an httpOnly, SameSite=Lax cookie scoped to `/api`; only its SHA-256 is stored; expired sessions are pruned on login; logout deletes the row. Unknown emails are verified against a dummy hash to avoid a timing oracle |
| Authorization    | Every query filters by `user_id`. Other users' resources return **404**, not 403, so IDs can't be probed                                                                                                                                                                |
| CSRF             | SameSite=Lax (cross-site POST, PATCH and DELETE requests carry no cookie) plus JSON-only bodies. See ADR 0003                                                                                                                                                           |
| Validation       | DTOs with class-validator; `whitelist` + `forbidNonWhitelisted` reject unknown fields; custom validators for ISO dates and IANA time zones; business rules return 409 (conflict with current state) or 422 (well-formed but not allowed)                                |
| Errors           | NestJS error body `{ statusCode, error, message }`; database constraint violations mapped by `QueryFailedFilter`                                                                                                                                                        |
| Consistency      | Transactions around every multi-row write; `SELECT … FOR UPDATE` on climbs in id order; CHECK constraints mirror the invariants (e.g. `sent = (style <> 'ATTEMPT')`, `status = 'SENT' ⇔ send_style AND sent_on`)                                                        |
| Time             | Session dates are local calendar dates (`date` column, parsed as strings, not JS Dates). "Today" and weeks use the climber's IANA time zone                                                                                                                             |
| Rate limiting    | `@nestjs/throttler` on login and register (`AUTH_RATE_LIMIT` per IP per minute)                                                                                                                                                                                         |
| Security headers | `helmet` on the API; nginx adds `nosniff`, `X-Frame-Options: DENY` and a referrer policy                                                                                                                                                                                |
| API docs         | `@nestjs/swagger` with the CLI plugin. Swagger UI at `/api/docs`; `docs/openapi.yaml` is exported from the code and CI fails if it drifts                                                                                                                               |
| Observability    | NestJS logger; unexpected database errors logged with stack traces; `/api/health` checks the database                                                                                                                                                                   |

## Deployment

```mermaid
flowchart TB
  subgraph device["Climber's device"]
    browser["Web browser"]
  end
  subgraph host["Docker host (docker compose)"]
    direction TB
    subgraph webc["web · nginx:1.29-alpine · :8080→80"]
      nginx["nginx<br/>static SPA (dist/)<br/>proxy /api/ → api:3000"]
    end
    subgraph apic["api · node:22-alpine · :3000"]
      entry["docker-entrypoint.sh<br/>1. migrate 2. seed (SEED_DEMO) 3. node dist/main.js"]
    end
    subgraph dbc["db · postgres:16-alpine · :5432"]
      pg[("PostgreSQL<br/>volume db-data")]
    end
  end
  ci["GitHub Actions CI<br/>lint · typecheck · tests · e2e · image builds"]

  browser -- "HTTP :8080" --> nginx
  nginx -- "HTTP :3000 (compose network)" --> entry
  entry -- "TCP :5432" --> pg
  ci -. "builds the same Dockerfiles" .-> host
```

<sub>Source: [diagrams/deployment.mmd](diagrams/deployment.mmd) · rendered: [diagrams/deployment.svg](diagrams/deployment.svg)</sub>

The API container runs `docker-entrypoint.sh`: apply migrations, reseed the demo accounts when `SEED_DEMO=true`, then start. The web container is nginx serving the Vite build and proxying `/api/`. CI builds both images on every push.

## Known limitations

- **Grade conversions are approximate.** They follow commonly published charts. Font-to-V is many-to-one, so a V grade converted to Font shows the easiest equivalent.
- **One location per session.** A session at two walls means two sessions. This keeps the "climb must be at the session's location" rule simple.
- **Replay cost grows with a climb's history.** Each write replays every tick of the affected climb, which is trivial for real logbooks (tens of ticks per climb) and keeps the logic obviously correct.
- **No password reset or email verification** yet, because the app sends no email.
- **Rate limiting is in-memory per API process.** Running several API replicas would need a shared store (for example Redis) for the throttler.
- **Single-user data model.** There are no shared climbs between partners yet (see the roadmap).
