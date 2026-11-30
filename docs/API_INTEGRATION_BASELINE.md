# API Integration and Regression Baseline

Updated: 30 November 2026. Product: Lumavok Real State. Company: Lumavok.

## Scope and safeguards

The baseline runs real HTTP against Express and real migrated PostgreSQL schemas. It includes two providers, seeker/admin roles, synthetic uploads, SMTP capture, and ownership/concurrency cases. No production database is reset. TEST_DATABASE_URL must explicitly target a loopback PostgreSQL database ending in `_test`; unsafe connection overrides are rejected. Every run creates and drops only its randomly named schema. Migration parity uses checked-in migrations, never `db push`.

Node 24 LTS is the supported runtime. Install backend, frontend, and database workspace dependencies with `npm ci`; generate Prisma clients with `npm run db:generate` in backend. Set synthetic DATABASE_URL and DIRECT_URL when schema validation/generation needs them. Do not copy production credentials into tests.

## Local services

Run PostgreSQL 16 on loopback port 15432 with a disposable database named `lumavok_test`. Export TEST_DATABASE_URL with that local database's credentials. Run Mailpit with SMTP `127.0.0.1:15433` and HTTP `127.0.0.1:15434`; these are synthetic mailbox services. Never expose them publicly.

The test harness starts its own API. Playwright starts the migrated API fixture on port 4000 and a production-built frontend on port 3000; leave those ports free. It uses real synthetic accounts and email capture rather than fake auth cookies or mutable production mocks.

## Commands

From backend:

```sh
npm run db:validate
npm run db:generate
npm run typecheck
npm run typecheck:tests
npm test
npm run test:integration
npm run test:migrations
npm run build
```

For a real restore check, additionally export TEST_PG_CONTAINER as the name/ID of the disposable PostgreSQL Docker container and run `npm run test:restore`. The check captures an actual database and image, restores into a new container, compares every table count and media checksum, and cleans its resources. Docker is required; no existing restore target is used.

From frontend:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:coverage
npm run build
npm run e2e -- --project=chromium-desktop
```

Install Playwright browsers first with `npx playwright install chromium`. CI provisions PostgreSQL/Mailpit and runs backend, frontend, migration and restore checks; the browser job runs Chromium. Other configured browser/device projects are additional checks, not assumed passes.

## Verified evidence so far

- Backend application/test TypeScript and build passed.
- Five password-cryptography/database-target unit checks passed.
- 35 real API and populated-upgrade checks passed after the launch changes, including repeatable catalog seeds, full unread dashboard counts, legacy notification DTO normalization, visibility, ownership, image decoding, publication validation, concurrent favorites/refresh, recovery SMTP/single-use, guest requests, pagination, moderation, and audit records.
- Fresh migration deployment and populated legacy upgrade match schema.prisma with no drift. Legacy notification read state is preserved in both representations.
- One real database/media backup restoration check passed.
- Frontend and backend dependency audits report zero known vulnerabilities. All 38 desktop and 20 critical mobile Chromium checks pass, including eight accessibility scans on each project. Frontend types, lint and formatting pass; all 640 tests pass with 76.93% line coverage. Detailed evidence is tracked in the implementation report. Both production Docker images build.

There is no backend lint configuration; TypeScript and behavioral checks are mandatory rather than silently skipping absent test commands. Mocked frontend unit tests exercise UI/policy boundaries; real server behavior is covered separately by API and browser tests.

## Remaining release evidence

Remote CI, production SMTP, live hosting, off-host backup retention, alert routing, physical Android usability, production field-performance budgets, and a release rehearsal are not established by local passing tests. See [deployment](DEPLOYMENT.md) and [roadmap](IMPLEMENTATION_ROADMAP.md). Preserve this distinction when updating the evidence after final regression runs.

The constrained synthetic discovery check passes at 360px, 150ms latency, 768 KiB/s download and 4x CPU throttling under a provisional 20-second usable-results ceiling. This does not replace physical-device or field measurements. See [implementation report and complete file inventory](P0_IMPLEMENTATION_REPORT.md).
