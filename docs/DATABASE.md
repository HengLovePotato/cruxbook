# Database

Cruxbook uses PostgreSQL 16 through TypeORM 1. The schema is defined by the entities in [`apps/api/src/database/entities.ts`](../apps/api/src/database/entities.ts) and created by the migrations in [`apps/api/src/database/migrations`](../apps/api/src/database/migrations). This page is _reference_ material.

## Entity-relationship diagram

```mermaid
erDiagram
  users ||--o{ auth_sessions : "signs in with"
  users ||--o{ locations : owns
  users ||--o{ climbs : owns
  users ||--o{ climbing_sessions : logs
  users ||--o{ ticks : owns
  locations ||--o{ climbs : "is home to"
  locations ||--o{ climbing_sessions : hosts
  climbing_sessions ||--o{ ticks : contains
  climbs ||--o{ ticks : "is ticked in"

  users {
    uuid id PK
    varchar email UK "lowercase"
    text password_hash "argon2id"
    varchar display_name
    varchar boulder_scale "V | FONT"
    varchar route_scale "YDS | FRENCH"
    varchar timezone "IANA"
  }
  auth_sessions {
    uuid id PK
    uuid user_id FK
    char token_hash UK "sha-256"
    timestamptz expires_at
  }
  locations {
    uuid id PK
    uuid user_id FK
    varchar name "unique per user"
    varchar kind "GYM | CRAG"
    varchar area
    boolean archived
  }
  climbs {
    uuid id PK
    uuid user_id FK
    uuid location_id FK
    varchar name
    varchar discipline "BOULDER | ROUTE"
    varchar grade_scale
    varchar grade_label
    smallint grade_index
    varchar status "NEW | PROJECT | SENT | RETIRED"
    varchar send_style "derived"
    date sent_on "derived"
    int tries_to_send "derived"
    int total_tries "derived"
    timestamptz retired_at
  }
  climbing_sessions {
    uuid id PK
    uuid user_id FK
    uuid location_id FK
    date date
    smallint duration_minutes
    smallint energy "1-5"
  }
  ticks {
    uuid id PK
    uuid user_id FK
    uuid session_id FK
    uuid climb_id FK
    smallint tries "1-200"
    boolean sent
    boolean had_beta
    varchar style "derived"
  }
```

<sub>Source: [diagrams/erd.mmd](diagrams/erd.mmd) · rendered: [diagrams/erd.svg](diagrams/erd.svg)</sub>

Every row belongs to one user (`user_id`, `ON DELETE CASCADE`), so deleting an account removes all of its data. Columns marked _derived_ are written only by `AscentService` when it replays a climb's ticks (see [ARCHITECTURE.md](ARCHITECTURE.md#the-domain-rules)).

## Tables

### `users`

| Column                     | Type         | Notes                                                    |
| -------------------------- | ------------ | -------------------------------------------------------- |
| `id`                       | uuid PK      | `gen_random_uuid()`                                      |
| `email`                    | varchar(254) | unique (`users_email_key`); CHECK `email = lower(email)` |
| `password_hash`            | text         | Argon2id; never selected unless asked for explicitly     |
| `display_name`             | varchar(60)  |                                                          |
| `boulder_scale`            | varchar(8)   | `V` or `FONT` (CHECK), default `V`                       |
| `route_scale`              | varchar(8)   | `YDS` or `FRENCH` (CHECK), default `YDS`                 |
| `timezone`                 | varchar(64)  | IANA name, validated by the API; default `UTC`           |
| `created_at`, `updated_at` | timestamptz  |                                                          |

### `auth_sessions`

| Column       | Type            | Notes                                                                    |
| ------------ | --------------- | ------------------------------------------------------------------------ |
| `id`         | uuid PK         |                                                                          |
| `user_id`    | uuid FK → users | cascade; index `auth_sessions_user_idx`                                  |
| `token_hash` | char(64)        | SHA-256 hex of the cookie token; unique (`auth_sessions_token_hash_key`) |
| `expires_at` | timestamptz     | checked on every request; expired rows pruned at login                   |
| `created_at` | timestamptz     |                                                                          |

### `locations`

| Column                     | Type             | Notes                                                                                         |
| -------------------------- | ---------------- | --------------------------------------------------------------------------------------------- |
| `id`                       | uuid PK          |                                                                                               |
| `user_id`                  | uuid FK → users  | cascade                                                                                       |
| `name`                     | varchar(80)      | UNIQUE (`user_id`, `name`); the API also refuses case-insensitive duplicates; CHECK not blank |
| `kind`                     | varchar(8)       | `GYM` or `CRAG` (CHECK)                                                                       |
| `area`                     | varchar(80) null | town or region                                                                                |
| `notes`                    | text null        |                                                                                               |
| `archived`                 | boolean          | hidden from pickers; no new climbs or sessions                                                |
| `created_at`, `updated_at` | timestamptz      |                                                                                               |

### `climbs`

| Column                     | Type                | Notes                                                                        |
| -------------------------- | ------------------- | ---------------------------------------------------------------------------- |
| `id`                       | uuid PK             |                                                                              |
| `user_id`                  | uuid FK → users     | cascade                                                                      |
| `location_id`              | uuid FK → locations | **restrict** (a used location can't be deleted); index `climbs_location_idx` |
| `name`                     | varchar(100)        | CHECK not blank                                                              |
| `discipline`               | varchar(8)          | `BOULDER` or `ROUTE`                                                         |
| `grade_scale`              | varchar(8)          | CHECK: boulders use `V`/`FONT`, routes `YDS`/`FRENCH`                        |
| `grade_label`              | varchar(8)          | normalised label as entered (`6B+`, `5.11a`)                                 |
| `grade_index`              | smallint            | position on the discipline ladder, CHECK `>= 0`                              |
| `sector`                   | varchar(60) null    | wall, sector or hold colour                                                  |
| `notes`                    | text null           |                                                                              |
| `status`                   | varchar(8)          | `NEW`, `PROJECT`, `SENT`, `RETIRED` (CHECK); index (`user_id`, `status`)     |
| `send_style`               | varchar(8) null     | _derived_: `ONSIGHT`, `FLASH`, `REDPOINT`                                    |
| `sent_on`                  | date null           | _derived_: date of the first send                                            |
| `tries_to_send`            | integer             | _derived_: tries up to and including the first send (all tries while unsent) |
| `sessions_to_send`         | integer             | _derived_: sessions up to and including the first send                       |
| `total_tries`              | integer             | _derived_                                                                    |
| `repeats`                  | integer             | _derived_                                                                    |
| `retired_at`               | timestamptz null    | set when retired                                                             |
| `created_at`, `updated_at` | timestamptz         |                                                                              |

Invariant CHECKs: `(status = 'SENT') = (send_style IS NOT NULL AND sent_on IS NOT NULL)`, `(status = 'RETIRED') = (retired_at IS NOT NULL)`, counters `>= 0`.

### `climbing_sessions`

| Column                     | Type                | Notes                                                                        |
| -------------------------- | ------------------- | ---------------------------------------------------------------------------- |
| `id`                       | uuid PK             |                                                                              |
| `user_id`                  | uuid FK → users     | cascade; index (`user_id`, `date`)                                           |
| `location_id`              | uuid FK → locations | restrict; index `climbing_sessions_location_idx`                             |
| `date`                     | date                | local calendar date; the API refuses future dates in the climber's time zone |
| `duration_minutes`         | smallint null       | CHECK 1–720                                                                  |
| `energy`                   | smallint null       | CHECK 1–5                                                                    |
| `notes`                    | text null           |                                                                              |
| `created_at`, `updated_at` | timestamptz         | `created_at` breaks ties between sessions on the same date                   |

### `ticks`

| Column                     | Type                        | Notes                                                                 |
| -------------------------- | --------------------------- | --------------------------------------------------------------------- |
| `id`                       | uuid PK                     |                                                                       |
| `user_id`                  | uuid FK → users             | cascade; index `ticks_user_idx`                                       |
| `session_id`               | uuid FK → climbing_sessions | cascade                                                               |
| `climb_id`                 | uuid FK → climbs            | cascade; index `ticks_climb_idx` (used by every replay)               |
| `tries`                    | smallint                    | CHECK 1–200                                                           |
| `sent`                     | boolean                     |                                                                       |
| `had_beta`                 | boolean                     | decides onsight vs flash on a first-go route send                     |
| `style`                    | varchar(8)                  | _derived_; CHECK in the five styles and `sent = (style <> 'ATTEMPT')` |
| `notes`                    | text null                   |                                                                       |
| `created_at`, `updated_at` | timestamptz                 |                                                                       |

UNIQUE (`session_id`, `climb_id`): one tick per climb per session (edit the tick to add tries).

## Constraints summary

| Kind        | Where                                                                                                      | Why                                                                                       |
| ----------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| UNIQUE      | `users.email`, `auth_sessions.token_hash`, (`locations.user_id`, `name`), (`ticks.session_id`, `climb_id`) | identity and the one-tick-per-session rule                                                |
| FK cascade  | everything → `users`; `ticks` → sessions and climbs                                                        | deleting a user, session or climb takes its ticks with it                                 |
| FK restrict | `climbs`/`climbing_sessions` → `locations`                                                                 | history is never orphaned: archive instead                                                |
| CHECK       | enumerations, ranges, grade scale vs discipline, sent ⇔ style, SENT ⇔ send columns, RETIRED ⇔ `retired_at` | the database rejects inconsistent derived data even if a bug slips past the service layer |

A violation that escapes validation (for example two requests racing to create the same location) is mapped by `QueryFailedFilter`: unique and FK violations become 409, CHECK violations 422.

## Migrations

- Generated from the entities by `npm run db:migration:generate -w apps/api -- Name` (diffing the entities against the current database), then reviewed and registered in [`migrations/index.ts`](../apps/api/src/database/migrations/index.ts). They are registered explicitly rather than by glob, so the same list works from TypeScript sources, compiled `dist/` and the test runner.
- `npm run db:migrate` applies pending migrations (each in its own transaction), and `npm run db:migrate -w apps/api -- --revert` rolls back the latest.
- `npm run db:migration:check` fails when entities and migrations disagree. CI runs it after migrating, and the integration suite also asserts there's no drift and runs a full down/up round trip.
- The Docker API image applies migrations on start (`docker-entrypoint.sh`).

| Migration            | Contents                                                    |
| -------------------- | ----------------------------------------------------------- |
| `1798232052133-Init` | All six tables, indexes, CHECK constraints and foreign keys |

## Queries worth knowing

- **Replay** (`AscentService.recompute`): `SELECT … FROM climbs WHERE id = $1 FOR UPDATE`, then all ticks of the climb joined to session dates (served by `ticks_climb_idx`).
- **Climb list**: filters on `user_id`, `status`, `discipline`, `location_id`; the "recently tried" sort uses a correlated `max(session.date)` subquery.
- **Pyramid and best sends** read `climbs` only (`status = 'SENT'`, `sent_on`, `send_style`, `grade_index`). That's why the summary columns are stored rather than computed per request.
