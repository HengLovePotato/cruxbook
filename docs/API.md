# API reference

The API is a JSON REST API under `/api`. The machine-readable contract is [`openapi.yaml`](openapi.yaml) (OpenAPI 3, exported from the code with `npm run openapi:export`; CI fails if it is stale). A running API also serves Swagger UI at `/api/docs` and the JSON document at `/api/docs/openapi.json`.

## Conventions

- **Authentication**: a session cookie `cruxbook_session` (httpOnly, SameSite=Lax, Path=/api), set by `POST /auth/register` and `POST /auth/login`. Every route needs it except those marked _public_. Clients send JSON bodies with `Content-Type: application/json`.
- **Errors** share one shape:

  ```json
  {
    "statusCode": 422,
    "error": "Unprocessable Entity",
    "message": "\"V42\" is not a V grade. Expected one of: VB, V0, …"
  }
  ```

  `message` is a list for validation errors (400).

| Status | Meaning                                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | Malformed input: failed validation, unknown fields, bad UUID or date                                                                                                 |
| 401    | No valid session, or wrong credentials                                                                                                                               |
| 404    | Not found **or not yours**: other users' IDs are never confirmed                                                                                                     |
| 409    | Conflicts with current state: duplicate, already ticked here, retired climb, sent climb can't be retired, discipline/location locked by ticks, location still in use |
| 422    | Well-formed but not allowed: unknown grade, scale from the other discipline, future session date, climb at another location, archived location                       |
| 429    | Too many login/register attempts                                                                                                                                     |

- **Pagination**: list endpoints take `limit` (1–100, default 25) and `offset` and return `{ items, total, limit, offset }`.
- **Dates**: session dates and `sentOn` are calendar dates (`YYYY-MM-DD`) in the climber's time zone; timestamps are ISO 8601 UTC.
- **Grades** are returned as a `GradeView`: `{ label, scale, index, display, displayScale }`. `display` is converted to the viewer's preferred scale.

## Endpoints

| Method               | Path                  | Description                                                                                                                                                             |
| -------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET                  | `/health`             | _Public._ `{ status: "ok", database: "up" }` or 503                                                                                                                     |
| GET                  | `/grades`             | _Public, cacheable._ Conversion table: boulder ladder (Font + V) and route ladder (French + YDS)                                                                        |
| POST                 | `/auth/register`      | _Public, rate-limited._ `{ email, password (≥10), displayName, timezone?, boulderScale?, routeScale? }` → user + cookie                                                 |
| POST                 | `/auth/login`         | _Public, rate-limited._ `{ email, password }` → user + cookie                                                                                                           |
| POST                 | `/auth/logout`        | _Public._ Ends the session (204)                                                                                                                                        |
| GET                  | `/auth/session`       | _Public._ `{ user }` or `{ user: null }`, always 200                                                                                                                    |
| GET / PATCH          | `/auth/me`            | The signed-in user / update `displayName`, `timezone`, `boulderScale`, `routeScale`                                                                                     |
| GET / POST           | `/locations`          | List (`includeArchived`) with climb and session counts / create `{ name, kind, area?, notes? }`                                                                         |
| GET / PATCH / DELETE | `/locations/:id`      | Read / update (incl. `archived`) / delete (409 if it has climbs or sessions)                                                                                            |
| GET / POST           | `/climbs`             | List (`discipline`, `status`, `locationId`, `q`, `sort=recent\|grade\|name`, paging) / create `{ locationId, name, discipline, gradeScale, grade, sector?, notes? }`    |
| GET / PATCH / DELETE | `/climbs/:id`         | Detail with full tick history / update (grade needs `grade` + `gradeScale`; discipline and location only before the first tick) / delete with ticks                     |
| POST                 | `/climbs/:id/retire`  | `NEW`/`PROJECT` → `RETIRED`                                                                                                                                             |
| POST                 | `/climbs/:id/reopen`  | `RETIRED` → `NEW` or `PROJECT`                                                                                                                                          |
| GET / POST           | `/sessions`           | List (`from`, `to`, `locationId`, paging) with tick count, tries, sends, hardest send per discipline / create `{ locationId, date, durationMinutes?, energy?, notes? }` |
| GET / PATCH / DELETE | `/sessions/:id`       | Detail with ticks / update (re-dating replays its climbs; location locked once ticked) / delete (replays affected climbs)                                               |
| POST                 | `/sessions/:id/ticks` | `{ climbId \| newClimb, tries, sent, hadBeta?, notes? }` → tick with derived `style`                                                                                    |
| PATCH / DELETE       | `/ticks/:id`          | Edit `tries`, `sent`, `hadBeta`, `notes` / delete; both replay the climb                                                                                                |
| GET                  | `/stats/overview`     | Today, weekly streak, this week, 12 weeks of volume, best sends, projects, recent sessions, totals                                                                      |
| GET                  | `/stats/pyramid`      | `discipline` (required), `days` (0 = all time, default 90), `scale?`, `target?`                                                                                         |

## Examples

Sign in and keep the cookie:

```bash
curl -c jar.txt -H 'Content-Type: application/json' \
  -d '{"email":"demo@cruxbook.app","password":"cruxbook-demo"}' \
  http://localhost:3000/api/auth/login
```

Log a session and tick a new boulder in one go:

```bash
SESSION=$(curl -s -b jar.txt -H 'Content-Type: application/json' \
  -d '{"locationId":"<location-id>","date":"2026-12-26","energy":4}' \
  http://localhost:3000/api/sessions | jq -r .id)

curl -s -b jar.txt -H 'Content-Type: application/json' \
  -d '{"newClimb":{"name":"Blue cave","discipline":"BOULDER","gradeScale":"FONT","grade":"6b+"},"tries":1,"sent":true}' \
  http://localhost:3000/api/sessions/$SESSION/ticks
```

```json
{
  "id": "…",
  "sessionId": "…",
  "climb": {
    "id": "…",
    "name": "Blue cave",
    "discipline": "BOULDER",
    "status": "SENT",
    "grade": { "label": "6B+", "scale": "FONT", "index": 8, "display": "V4", "displayScale": "V" },
    "sector": null
  },
  "tries": 1,
  "sent": true,
  "hadBeta": false,
  "style": "FLASH",
  "notes": null,
  "createdAt": "…"
}
```

Pyramid for routes over the last year, drawn in French grades with a 7a target:

```bash
curl -s -b jar.txt 'http://localhost:3000/api/stats/pyramid?discipline=ROUTE&days=365&scale=FRENCH&target=7a'
```
