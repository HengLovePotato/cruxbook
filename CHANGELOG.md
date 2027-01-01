# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-26

### Added

- Accounts with email and password (Argon2id), cookie sessions, rate-limited login and registration, profile settings for display name, time zone and preferred grade scales.
- Places (gyms and crags) with climb and session counts, archiving and protected deletion.
- Climbs (boulders and routes) graded in V, Fontainebleau, YDS or French, stored as entered and shown in each climber's preferred scale; search, filters, sorting and pagination.
- Sessions with date, duration, energy and notes; ticks with tries, sent/not yet and "had beta", including creating a climb inline while ticking.
- Ascent styles (onsight, flash, redpoint/send, repeat, attempt) derived by replaying each climb's history under a row lock, so edits, deletions and re-dated sessions re-label later ticks correctly.
- Climb state machine: NEW → PROJECT → SENT driven by ticks, with manual retire and reopen.
- Dashboard: weekly (ISO week) streak, 12-week volume chart, best sends per discipline, active projects and recent sessions.
- Grade pyramid of first sends over 30 days to all time, in either scale, with a target grade and gap advice.
- REST API with OpenAPI 3 document and Swagger UI; health endpoint.
- PostgreSQL schema with CHECK constraints, a generated migration, a drift check and a seed script with two demo accounts.
- Tests: API unit and integration tests against PostgreSQL (including concurrent ticks), web component tests and Playwright journeys for desktop and mobile.
- Docker Compose stack, GitHub Actions CI, Dependabot, issue and PR templates, and documentation (architecture, database, API, ADRs, diagrams).

[Unreleased]: https://github.com/HengLovePotato/cruxbook/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/HengLovePotato/cruxbook/releases/tag/v0.1.0
