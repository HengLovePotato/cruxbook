# How-to guides

Short recipes for specific tasks. They assume you have cloned the repository and run `npm install` (Node 22).

## Run the stack locally without Docker

```bash
cp apps/api/.env.example apps/api/.env
createuser -P cruxbook && createdb -O cruxbook cruxbook && createdb -O cruxbook cruxbook_test
npm run db:migrate && npm run db:seed
npm run dev     # API :3000 (watch), web :5173 (proxies /api)
```

## Run every check CI runs

```bash
npm run lint && npm run format:check && npm run typecheck
npm run openapi:export && git diff --exit-code docs/openapi.yaml
npm run db:migrate && npm run db:migration:check
npm test
npm run build && npm run db:seed
npx playwright install chromium     # once
npm run test:e2e
```

To use an installed Chrome for the end-to-end tests: `PW_CHROME_PATH=/usr/bin/google-chrome npm run test:e2e`.

## Run one test file

```bash
npm run test -w apps/api -- test/sessions.int.test.ts      # one integration file
npm run test -w apps/api -- --project unit                  # API unit tests only
npm run test -w apps/web -- AddTickForm                     # web tests matching a name
```

The integration tests drop and re-create the schema of `TEST_DATABASE_URL` once per run, and refuse to start if it is the same as `DATABASE_URL`.

## Change the database schema

1. Edit the entity in `apps/api/src/database/entities.ts`, including any `@Check` constraint.
2. Make sure your local database is migrated (`npm run db:migrate`), then generate a migration:

   ```bash
   npm run db:migration:generate -w apps/api -- AddClimbColour
   ```

3. Review the generated file, add the class to `migrations/index.ts`, and run `npm run db:migrate`.
4. Check `npm run db:migration:check` prints "in sync", then run the tests (the schema test also does a full down/up round trip).
5. Update [DATABASE.md](DATABASE.md).

## Change the API contract

After changing a controller or DTO, regenerate the OpenAPI file and commit it:

```bash
npm run openapi:export
```

Update [API.md](API.md) and the web types in `apps/web/src/api/types.ts` to match.

## Reset the demo accounts

```bash
npm run db:seed        # local: rebuilds the API and recreates both demo users
```

In Docker the API reseeds on every start while `SEED_DEMO=true`. Set it to `false` in `docker-compose.yml` to keep your own changes to the demo accounts.

## Deploy behind HTTPS

1. Put a TLS-terminating proxy (Caddy, Traefik, a cloud load balancer) in front of the `web` service.
2. Set `COOKIE_SECURE=true` and `SEED_DEMO=false` on the API, and use a strong database password.
3. Keep `/api` on the same origin as the web app, as `apps/web/nginx.conf` does, so the SameSite cookie works. If you must serve the API from another origin, set `CORS_ORIGINS` and expect third-party-cookie restrictions in browsers.
4. Back up the `db-data` volume (`pg_dump` works on a running database).

## Roll back a migration

```bash
npm run db:migrate -w apps/api -- --revert
```
