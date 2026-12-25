# Contributing to Cruxbook

Thanks for helping. This guide covers setup, conventions and what a good pull request looks like.

## Setup

You need Node 22 (see `.nvmrc`) and PostgreSQL 16 (or Docker).

```bash
npm install
cp apps/api/.env.example apps/api/.env
createuser -P cruxbook && createdb -O cruxbook cruxbook && createdb -O cruxbook cruxbook_test
npm run db:migrate && npm run db:seed
npm run dev
```

See the [how-to guides](docs/HOW-TO.md) for running single tests, changing the schema and more.

## Where things go

- **Business rules** go in `apps/api/src/domain` as pure functions with a `*.spec.ts` next to them. Services call them; they never import NestJS or TypeORM.
- **Anything that changes ticks or session dates** must go through `AscentService.recompute` in the same transaction ([ADR 0001](docs/adr/0001-derive-ascent-styles-by-replay.md)).
- **Every query** filters by the signed-in user. Return 404 (not 403) for other users' records.
- **Status codes**: 400 for malformed input (DTO validation), 409 for conflicts with current state, 422 for well-formed but disallowed requests.
- **Web**: server state through the TanStack Query hooks in `apps/web/src/api/hooks.ts`. Mutations invalidate the derived views.

## Conventions

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org/): `feat(api): …`, `fix(web): …`, `docs: …`, `test: …`, `chore: …`, `ci: …`, `build: …`. Keep each commit focused and passing.
- **Formatting and lint**: Prettier and ESLint run in CI (`npm run format` fixes formatting).
- **Tests come with the change.** Add a unit test for any rule, an integration test for new endpoints and status codes, and a component test for new UI logic. Update the Playwright journeys if a main flow changes.
- **Schema changes** come with a generated, reviewed migration ([how-to](docs/HOW-TO.md#change-the-database-schema)).
- **API changes** come with a regenerated `docs/openapi.yaml` and an updated [docs/API.md](docs/API.md).
- **Significant decisions** get an ADR in `docs/adr/`.
- **User-visible changes** get a line under _Unreleased_ in [CHANGELOG.md](CHANGELOG.md).

## Pull requests

1. Fork and branch from `main` (`feat/climb-colours`, `fix/pyramid-window`).
2. Run the checks from the [how-to](docs/HOW-TO.md#run-every-check-ci-runs).
3. Open the PR with the template filled in. Screenshots help for UI changes.
4. CI must be green. A maintainer reviews, and the PR is squash-merged with a Conventional Commit title.

## Reporting bugs and ideas

Use the issue templates. For security problems, follow [SECURITY.md](SECURITY.md) and don't open a public issue.

Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).
