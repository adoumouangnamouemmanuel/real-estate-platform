# Lumavok Real State

**Lumavok Real State** is a property discovery and listing-management platform developed by **Lumavok**, the company. Previously described as ByTe, the project focuses on African real estate markets: helping people discover properties and giving developers and agents tools to manage their portfolios.

The initial scope is discovery, visibility, and connection. Property purchase payments, legal contracts, escrow, and mortgage processing are outside that scope.

## Current status

Updated 30 November 2026. The Next.js marketplace, Express API, and PostgreSQL/Prisma layer include the P0 implementation work and are deployed to Vercel with Supabase. Live smoke checks passed; complete provider-flow acceptance testing and operational release review remain outstanding.

| Status | Capabilities |
| --- | --- |
| Implemented | Discovery, provider profiles, accounts, saved properties, owner-only listing management, validated images, explicit pricing/fees, and provider approval. |
| Implemented | Provider-specific WhatsApp contact, guest viewing requests and email management links, appointment/inbox operations, SMTP recovery, reports, moderation, and audit records. |
| Tooling prepared | Forward migrations, production lookup seeds, Docker/Compose images, restricted runtime database role, readiness, backup/restore verification, and CI/browser test setup. |
| Partial | Evidence-based verification operations, review submission/disputes, advanced account settings, comprehensive engagement analytics, and production operations. |
| Planned | Subscriptions, promotions, broader trust workflows, market insights, and evidence-led AI/inspection integrations. |

The interface supports French and English throughout public pages, authentication, forms and validation, provider operations, and the administrative workspace. Administration includes live summary counts, searchable provider/listing review, protected inspection, per-action reason dialogs, reports and audit history. See [localization and administration](docs/LOCALIZATION_AND_ADMINISTRATION.md) for behaviour, API contracts, verification and rollback.

Account holders can edit their display name; providers can also maintain business information and contact consent from the dashboard. Business-name changes require renewed approval while preserving listings. Email, password, verification and ownership cannot be changed through the profile editor. See the [premium platform standard](docs/PREMIUM_PLATFORM_STANDARD.md) for the remaining-page redesign and account contract.

Account photos and company logos use the existing Supabase upload pipeline. Property creation defaults to the Burkina Faso pilot, supports country-aware suggestions and custom places, and persists richer optional specifications and free-form details. New currency choices are XOF, XAF and GHS. See [profile media and pilot property creation](docs/PROFILE_MEDIA_AND_PILOT_LISTINGS.md) for behavior, contracts and migration safety.

Public browsing and guest viewings do not require an account; saved properties do. New providers await approval before publishing. Unknown historical currency values are not guessed. The selected production target is Vercel Hobby with Supabase database and image storage; Docker deployments retain local-volume storage. SMTP is currently disabled, so viewing requests and password recovery must remain unavailable until email delivery and retry scheduling are configured.

The production database migration history has been reconciled and all nine original listings preserved. They require pricing, contact and approval review before public publication. The eight legacy Cloudinary URLs were placeholders returning 404; 18 reviewed illustrative photographs are now bundled for Vercel in `frontend/public/demo/property-photos/`. The guarded demo workflow can transfer the portfolio to a pending developer and assign two category-matched photographs per listing while preserving administrator access and listing content. Demo images are explicitly labelled and must be replaced before advertising real properties.

The [web application](https://apparts.lumavok.com) and [API](https://realstate-platform-api.vercel.app/api/health) are live. Production is built from `master`; [PR #48](https://github.com/adoumouangnamouemmanuel/real-estate-platform/pull/48) restored the compatible deployed implementation, and the previous unrelated master history is retained in a backup branch. Sign-in, administrator portfolio, refresh-cookie rotation, logout and mobile login checks passed at the initial release checkpoint. See the [production reconciliation report](docs/PRODUCTION_RECONCILIATION_REPORT.md) and [Vercel/Supabase release checklist](docs/VERCEL_SUPABASE_DEPLOYMENT.md).

See the [project overview](docs/PROJECT_OVERVIEW.md), [test baseline](docs/API_INTEGRATION_BASELINE.md), and [deployment runbook](docs/DEPLOYMENT.md) for evidence and limitations.

## Repository layout

- `frontend/` — Next.js, React, and TypeScript marketplace and developer dashboard.
- `backend/` — Express/TypeScript API for authentication, properties, developer tools, uploads, and favorites.
- `database/full-database-design/` — PostgreSQL Prisma schema, migrations, and seeds.
- `infrastructure/` — infrastructure and deployment-related assets.
- `docs/` — product overview, architecture, contracts, and integration plans.

## Local development

Run commands within the relevant workspace; there is no root package manifest.

1. Use Node 24 LTS (`.nvmrc`) and run `npm ci` in `frontend/`, `backend/`, and `database/full-database-design/`.
2. Configure backend environment variables before starting the API. Validation requires `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, and `REFRESH_TOKEN_SECRET`. Use local values and keep secrets out of Git. See [environment configuration](backend/src/config/env.ts) for defaults and constraints.
3. From `backend/`, run `npm run db:generate` and `npm run db:migrate` against the intended development database. Seed lookup data from `database/full-database-design/` with `npm run seed`. Inspect the [database setup instructions](database/full-database-design/README.md) before initializing a database or applying migrations.
4. From `backend/`, run `npm run dev` (default API: `http://localhost:4000/api/v1`).
5. From `frontend/`, run `npm run dev` (default app: `http://localhost:3000`). Set `NEXT_PUBLIC_API_URL` if the API uses another address.

Copy `backend/.env.example` for safe configuration guidance. See the [frontend README](frontend/README.md) for workspace commands; some older documentation describes earlier implementation stages.

## Verification commands

From `frontend/`:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e
```

From `backend/`:

```bash
npm run db:validate
npm run db:generate
npm run typecheck
npm run typecheck:tests
npm test
npm run build
```

The verification gates cover frontend units/integration, backend API and migration checks, browser journeys, types/lint/formatting, and backup recovery. The localization/admin release adds concurrent-language API checks and English/French browser flows; see [release behaviour and verification](docs/LOCALIZATION_AND_ADMINISTRATION.md) and the [CI history](https://github.com/adoumouangnamouemmanuel/real-estate-platform/actions) for current evidence. End-to-end checks require the configured browser, PostgreSQL and Mailpit environment.

Real API tests and migration-parity checks additionally require an explicitly exported `TEST_DATABASE_URL` pointing to a disposable local database ending in `_test`. See the [API integration baseline](docs/API_INTEGRATION_BASELINE.md) for setup, isolation safeguards, results, and migration safeguards. `npm test` runs password-cryptography and database-target safety checks; `npm run test:integration` and `npm run test:migrations` are separate database-backed gates.

## Reference documents

- [Project overview and development status](docs/PROJECT_OVERVIEW.md)
- [Marketplace UI redesign, verification and file inventory](docs/MARKETPLACE_UI_UPGRADE.md)
- [Developer dashboard UI, verification and file inventory](docs/DEVELOPER_DASHBOARD_UI_UPGRADE.md)
- [Premium public/account surfaces and profile editing](docs/PREMIUM_PLATFORM_STANDARD.md)
- [Profile photos, company logos and Burkina-first listing creation](docs/PROFILE_MEDIA_AND_PILOT_LISTINGS.md)
- [Prioritized implementation roadmap and launch gates](docs/IMPLEMENTATION_ROADMAP.md)
- [API integration and regression baseline](docs/API_INTEGRATION_BASELINE.md)
- [Implementation evidence and changed-file inventory](docs/P0_IMPLEMENTATION_REPORT.md)
- [Deployment and recovery runbook](docs/DEPLOYMENT.md)
- [Architecture decisions](docs/ARCHITECTURE.md)
- [API contract](docs/API_CONTRACT.md)
- [Backend integration roadmap](docs/BACKEND_INTEGRATION_ROADMAP.md)
- [Frontend/backend handoff](docs/FRONTEND_BACKEND_HANDOFF.md)
- [Product/backend reconciliation](docs/PRODUCT_BACKEND_RECONCILIATION.md)
- [Original development roadmap](docs/ByTe_RealEstate_Roadmap.md)

Historical names and earlier status statements remain in some reference documents. Use the overview for the current product-status summary and check implementation code when reconciling older technical plans.

## Working rules

- Branch from `develop` for feature work.
- Use conventional commits with issue references.
- Open pull requests into `develop` unless it is a hotfix.
- Keep changes small and vertically scoped.
- Update `CHANGELOG.md` when shipping user-facing changes.
