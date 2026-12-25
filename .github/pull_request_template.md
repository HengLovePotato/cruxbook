## What and why

<!-- What does this change and which problem does it solve? Link issues with "Closes #123". -->

## How was it tested?

- [ ] `npm run lint && npm run format:check && npm run typecheck`
- [ ] `npm test` (unit, integration against PostgreSQL, web)
- [ ] `npm run test:e2e` if the UI changed
- [ ] `npm run openapi:export` if the API changed (commit `docs/openapi.yaml`)
- [ ] New migration generated with `npm run db:migration:generate -w apps/api -- Name` if entities changed

## Checklist

- [ ] Conventional Commit title (`feat:`, `fix:`, `docs:` …)
- [ ] Docs and `CHANGELOG.md` (Unreleased) updated where it matters
