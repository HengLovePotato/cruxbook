---
status: accepted
date: 2026-12-26
---

# NestJS + TypeORM API with a React (Vite) SPA in one npm workspace

## Context and problem statement

Cruxbook needs a typed full-stack web app with authentication, several related entities, transactional business logic and a responsive UI. Which stack and repository layout?

## Decision drivers

- One language (TypeScript) end to end.
- Structure for a growing API: modules, dependency injection, validation, OpenAPI.
- Explicit control over transactions and row locks for the replay ([ADR 0001](0001-derive-ascent-styles-by-replay.md)).
- Fast UI iteration and simple static hosting for the frontend.
- A different stack from the previous app in this series (SvelteKit + Drizzle).

## Considered options

1. NestJS + TypeORM API, React + Vite SPA, npm workspaces.
2. Next.js full stack (Route Handlers) + Prisma.
3. SvelteKit full stack + Drizzle.
4. React Router framework mode + Prisma.

## Decision outcome

Chosen option: **1**. NestJS gives modules, guards, pipes and Swagger generation out of the box, and TypeORM's `EntityManager.transaction` and `setLock('pessimistic_write')` express the lock-then-replay pattern directly. Entities carry `@Check` constraints, so generated migrations and the drift check include them. The SPA is plain static files behind nginx, which also proxies `/api` to keep cookies same-origin.

### Consequences

- Good: a clear separation between the API (testable with Supertest against PostgreSQL) and the UI (testable with Testing Library). The OpenAPI document comes from the code.
- Good: `apps/api/src/domain` holds framework-free rules shared by services and tests.
- Bad: decorators need emitted metadata. Tests use SWC through `unplugin-swc`, and constructor dependencies use explicit `@Inject()` so runners without metadata (tsx) still work.
- Bad: two deployables instead of one. Docker Compose hides this locally.
- Neutral: response types are hand-written in `apps/web/src/api/types.ts` to mirror the DTOs. Generating them from `openapi.yaml` is a possible later step.
