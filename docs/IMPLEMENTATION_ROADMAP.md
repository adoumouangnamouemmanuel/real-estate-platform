# Lumavok Real State — Prioritized Implementation Roadmap

Updated: 30 November 2026. The P0 code and deployment tooling are implemented; operational release gates remain; original inspection evidence below is historical, not a description of remaining defects.

**Lumavok** is the company. **Lumavok Real State** is the project. See the [project overview](PROJECT_OVERVIEW.md) for the current product description.

## Current implementation update

| Gate | Delivered in code | Remaining validation or operation |
| --- | --- | --- |
| B0 | Isolated real API tests, populated forward upgrade, schema parity, CI backend checks | Remote CI; local API/browser checks pass |
| B1 | Shared visibility, exact role/ownership checks, strict payloads, rotation/revocation, shared rate limits | Local desktop/mobile Chromium checks pass; broader browser/device matrix remains |
| B2 | Owned decoded/re-encoded images, attachment checks, persistent volume, orphan cleanup | Images build and restore checks pass; deployment rehearsal remains |
| B3 | Persistent hashed expiring recovery, encrypted leased SMTP outbox, revocation | Actual production SMTP delivery |
| B4 | Transactional provider signup, catalog city/contact consent, pending approval | Pilot onboarding policy and operators |
| B5 | Complete publication validation, currency/period/fees, catalog eligibility | Review incomplete historical listings |
| B6 | Genuine consenting provider WhatsApp recipient and fallback | Physical mobile app handoff |
| B7 | Guest idempotent requests, history, mail, scoped management, provider transitions | Local desktop and critical mobile workflows pass |
| B8 | Reports, admin review/suspension/withdrawal, audit trail | Named operator, verification evidence policy and private handling |
| B9 | Docker/Compose, least-privilege role, health, forward release, backup and tested restore | Live hosting intentionally excluded; production rehearsal, alerts, off-host backups, physical device/field-network budgets |

No gate is certified as a public-launch approval. See [test evidence](API_INTEGRATION_BASELINE.md) and [operator runbook](DEPLOYMENT.md). The original work/acceptance criteria remain below to retain the planned launch standard.

## Purpose and planning assumptions

Deliver a dependable journey: discover an available property, assess the provider, initiate contact or request a viewing, and receive a response. Reuse the existing marketplace, services, dashboard, and Prisma models rather than rebuilding them.

Launch means a controlled public pilot in a defined location and property segment, with a manageable provider cohort. Dates and effort estimates are intentionally omitted until owners, capacity, and deployment targets are agreed. Priorities below are engineering recommendations, not a completed security audit.

- **P0 — launch blocker:** must pass before public pilot access.
- **P1 — early pilot enhancement:** improves quality and operation after the launch gate.
- **P2 — expansion:** depends on pilot evidence and operational capacity.
- **P3 — exploratory:** requires additional data, partners, or validated demand.

All P0 items are required for the proposed pilot scope, except the explicitly conditional viewing-request item. Deferring a feature means disabling it and removing unsupported promises, not exposing a partially working flow.

## Relationship to existing plans

The [backend integration roadmap](BACKEND_INTEGRATION_ROADMAP.md) describes an earlier mock-to-API transition. Current frontend services already make API calls, so its statement that no mocks have been replaced is historical. Use this document for launch prioritization, the [API contract](API_CONTRACT.md) for contracts subject to implementation reconciliation, and [architecture decisions](ARCHITECTURE.md) for design context. Do not assume older checklists describe current completion.

The original evidence below records the pre-implementation inspection. Use the current update and baseline for verification results. Live deployment and physical device/network performance remain unverified.

## Recommended execution order

| Stage | Work | Exit condition |
| --- | --- | --- |
| 0. Establish baseline | B0 | Real API and database test environment; failures recorded. |
| 1. Secure foundations | B1–B3 | Access, uploads, recovery, and data-integrity checks pass. |
| 2. Complete product journey | B4–B7 | Provider publishes accurate listing; seeker can reach the correct provider; viewing scope resolved. |
| 3. Operate and release | B8–B9 | Moderation, deployment, restore, accessibility, and real-API smoke tests pass. |
| 4. Improve pilot | E1–E5 | Measured improvements to freshness, discovery, and response quality. |
| 5. Expand selectively | E6–E8 | Validated commercial demand or data readiness. |

Stages express dependencies, not staffing or authorization to deploy. Foundation work can proceed independently where contracts are stable.

## P0 — Launch blockers

### B0. Establish a real integration and regression baseline

**Implementation update (30 November 2026):** A forward migration resolves schema drift; fresh deployment and populated legacy upgrade checks pass. API integration tests, target safeguards, restore verification, and mandatory CI checks have been added. See [baseline setup, evidence, and limitations](API_INTEGRATION_BASELINE.md). Do not interpret these additions as a passing launch gate.

**Evidence:** API-backed frontend services coexist with mock fixtures and extensive frontend tests. [Backend package scripts](../backend/package.json) have build/typecheck commands but no test script.

**Work:** create a repeatable test database setup, add a backend test runner proportional to the project, and exercise real HTTP boundaries. Record existing failures separately from new regressions. Verify schema/client/migration alignment and the exact frontend response envelopes.

**Acceptance:** a fresh test environment supports registration, login, property discovery, listing edits, favorites, appointments, and notifications as applicable. Tests use isolated synthetic data and never reset production. Two developers are available for ownership tests. CI runs the added meaningful regression checks.

**Dependencies:** none. This establishes evidence for all later gates; it does not require completing future features first.

### B1. Enforce visibility, ownership, validation, and session boundaries

**Evidence:** [Public property queries](../backend/src/modules/properties/property.service.ts) filter active status in collections but detail lookup checks deletion without the same active-status restriction. [Authorization middleware](../backend/src/middleware/auth.ts) uses role ranking, making ADMIN inherit developer access. [Listing routes](../backend/src/modules/listings/listing.router.ts) validate status operations but do not attach equivalent full-payload validation to create/update. [API refresh](../frontend/lib/api.ts) stores the raw returned session, unlike the role mapping in [auth service](../frontend/services/auth.service.ts).

**Work:** define public versus owner-preview visibility, apply it to every access path, validate untrusted bodies and queries, and verify ownership on every mutation. Decide explicit admin capabilities without automatically granting ownership. Unify role normalization, reject unknown roles, and coordinate simultaneous token refreshes. Verify secure cookies, refresh rotation/revocation, CORS, and applicable CSRF protection; add bounded rate limits to abuse-sensitive routes.

**Acceptance:** anonymous users cannot retrieve draft/suspended/deleted listings through detail, related, or saved-property paths; authorized previews still work. Developer A cannot read or mutate B's protected resources. Malformed dates, pagination, prices, identifiers, roles, and status transitions produce consistent errors. Refresh, expiry, logout, revoked sessions, and concurrent refresh behavior have regression coverage. Client errors expose no tokens or internal stack traces.

**Dependencies:** B0. Reuse existing middleware and domain validation patterns; avoid a wholesale authentication rewrite.

### B2. Make uploads safe and durable

**Evidence:** [Upload controller](../backend/src/modules/uploads/upload.controller.ts) accepts a client folder; [storage service](../backend/src/modules/uploads/upload.service.ts) joins it into a filesystem path and deletes by supplied publicId without an ownership lookup. [Upload routes](../backend/src/modules/uploads/upload.router.ts) limit size and MIME labels, but deletion uses a single route parameter while generated IDs contain a folder separator.

**Work:** replace client-controlled storage paths with server-owned keys; persist upload ownership and validate attachment/deletion against it. Verify actual file content, size, and supported formats. Define stable identifier encoding across upload/delete. Use object storage or explicitly provisioned persistent storage with backup and a tested serving strategy; a particular vendor is not required.

**Acceptance:** path traversal and cross-owner deletion attempts fail; spoofed/oversized files are rejected; upload, attach, reorder, and delete work through the actual HTTP interface. Media survives redeployment. Interrupted uploads and unattached assets have a bounded cleanup policy. Existing URLs remain usable during migration.

**Dependencies:** B1; storage target selected before migration. Do not delete old files until references and migrated objects are verified.

### B3. Complete recovery and protect multi-step writes

**Evidence:** [Auth service](../backend/src/modules/auth/auth.service.ts) keeps recovery tokens in memory and logs them without email delivery. [Favorite mutations](../backend/src/modules/favorites/favorite.service.ts) update membership and counts separately. [Appointment service](../backend/src/modules/appointments/appointment.service.ts) updates state and writes history in separate operations.

**Work:** implement delivery and hashed, durable, expiring, single-use reset tokens; remove token logging; define session revocation after reset. Use transactions for coupled writes, uniqueness constraints, and concurrency-safe transitions. Make favorite intent idempotent or deduplicate requests rather than blindly replaying a toggle.

**Acceptance:** recovery survives an API restart; expired/reused tokens fail; responses avoid account enumeration; repeated requests are rate-limited. Concurrent favorite requests do not corrupt counts. Failed history writes cannot leave unrecorded appointment changes. Competing status changes preserve valid transitions and return explicit conflicts where appropriate.

**Dependencies:** B0–B1; additive token migration and configured delivery service.

### B4. Complete developer onboarding

**Evidence:** registration accepts a developer role but does not create a developer profile in [auth service](../backend/src/modules/auth/auth.service.ts). The [frontend registration payload](../frontend/services/auth.service.ts) sends no role selection. Dashboard features assume a developer profile.

**Work:** implement an explicit provider onboarding path and transactional account/profile creation or an authenticated profile-completion step. Separate permission to publish from any verification badge. Define manual approval for the pilot and ensure retries do not create duplicates.

**Acceptance:** a new provider can register, complete required business/contact information, receive the correct session role/profile ID, and publish once allowed. Incomplete/pending states explain the next step. Users cannot self-assign administrative or verified status. Existing accounts and providers retain access.

**Dependencies:** B1, B3; approval policy agreed. Keep current stored role names unless a coordinated migration is necessary.

### B5. Make publishing and price information dependable

**Evidence:** [Listing service](../backend/src/modules/listings/listing.service.ts) already implements listing states and [database schema](../database/full-database-design/schema.prisma) stores decimal prices. [Frontend configuration](../frontend/constants/config.ts) defaults to GHS; category/location mappings and rental terms need contract verification.

**Work:** validate category-specific fields, media, location references, positive measurements, price/currency, and rental period on the server. Establish one representation for API category enums and location IDs. Define required fee disclosures for the pilot market. Keep money in decimal or minor units where exact calculations matter. Test successful publication from the real editor through public search.

**Acceptance:** provider can save a draft, correct field errors, publish, reserve, sell, and withdraw according to policy. Seekers can distinguish price currency, rent period, and applicable disclosed fees. Invalid catalog values fail clearly. No unsupported verification, availability, or pricing claims are rendered.

**Dependencies:** B1–B2, B4. Backfill existing currency/period data only from confirmed meaning; unresolved rows remain drafts or require review.

### B6. Enable genuine provider contact

**Evidence:** [Feature flags](../frontend/constants/features.ts) disable WhatsApp. [WhatsApp helper](../frontend/lib/whatsapp.ts) simulates a link without a recipient number.

**Work:** bind contact actions to a validated provider contact channel, normalize phone numbers, and build safe property-specific messages. Define consent to publish/use contact details. Retain a usable fallback when WhatsApp is unavailable; count initiation separately from conversation outcomes.

**Acceptance:** mobile and desktop actions address the intended provider and reference the correct property. Missing contacts produce an honest unavailable state. No synthetic contact details or simulated delay remain in the enabled path. Turning the flag off is a tested rollback.

**Dependencies:** B1, B4–B5. Required for a contact-led pilot.

### B7. Complete public viewing requests — conditional on launch scope

**Evidence:** developer appointment-management routes exist, but no public creation flow was identified. [Appointment schema](../database/full-database-design/schema.prisma) requires clientUserId, which conflicts with the original guest-booking intent.

**Work:** resolve guest versus authenticated booking before changing the contract. Recommended direction is guest requests with minimal contact data, server validation, consent, anti-spam limits, idempotency, UTC storage, and explicit local-time display. If guests are supported, add appropriate nullable user linkage and protected contact/token storage; never create fake user accounts to satisfy the FK. Persist appointment, initial history, and notification intent atomically. Deliver acknowledgments with retries and safe management links.

**Acceptance:** request an available property, receive acknowledgment, see it in the correct developer's dashboard, and complete confirm/reschedule/cancel. Duplicate retries create one request. Invalid/past dates and unavailable properties are rejected. Guest management links are expiring, scoped, and unguessable; no public listing exposes client details.

**Dependencies:** B1, B3–B6; booking/availability policy and delivery channel selected. A viewing request is not a guaranteed time-slot reservation unless that rule is implemented.

**Scope exception:** a contact-only pilot may defer this item only if public booking controls/promises are disabled and scope is documented. The complete viewing product cannot launch without it.

### B8. Provide minimum moderation and accountable trust

**Evidence:** report and verification fields exist in the schema; admin reports remain disabled in [feature flags](../frontend/constants/features.ts). The existing badge is not a complete review process.

**Work:** implement protected provider review, listing withdrawal, suspension/restoration, and administrative audit records. Give users a working way to report problems, with an assigned operational owner. Define what identity/business verification proves, its evidence, review date, and limitations. Store sensitive evidence privately with restricted access and retention rules.

**Acceptance:** an authorized operator can remove a harmful listing or restrict a provider, record a reason, and verify the change on public pages and relevant active sessions. Report receipt and resolution can be tracked. Badge assignment cannot be purchased or self-granted. Privilege and audit tests pass.

**Dependencies:** B1, B4–B5. A small operational console is sufficient; advanced queues, appeals, and verification tiers are P1.

### B9. Establish release, recovery, and usability gates

**Evidence:** [Staging deployment](../.github/workflows/deploy-staging.yml) and [production deployment](../.github/workflows/deploy-production.yml) currently contain placeholder steps. [CI](../.github/workflows/ci.yml) must be reconciled with the new backend tests and real integration setup.

**Work:** configure reproducible staging/release processes, secret management, safe migration execution, health/readiness checks, structured redacted logs, error reporting, and basic alerts. Test database/media backup restoration. Verify critical forms, keyboard navigation, error announcements, mobile layouts, and retry states. Measure representative mobile page performance and set explicit release budgets from the baseline.

**Acceptance:** staging passes the agreed commands and real-API journey with synthetic accounts; production configuration contains no mocks or developer token logs. Restore and application rollback are demonstrated in a non-production environment. A named operator can respond to failures and reports. Core browsing/contact remains usable on a representative lower-end Android device and constrained network.

**Dependencies:** B0–B8, subject to B7's documented scope exception. This roadmap does not authorize deployment.

## P1 — Early pilot enhancements

| ID | Improvement and code starting point | Acceptance and dependency |
| --- | --- | --- |
| E1 | Listing freshness: extend Property in the [schema](../database/full-database-design/schema.prisma), listing service, and public cards with a distinct last-confirmed-available date, reminders, and stale-listing handling. | Dates reflect actual confirmation, not arbitrary edits; reminders and expiry are retry-safe; existing rows are marked unknown until confirmed. Depends on B5 and B9. |
| E2 | Low-bandwidth resilience: improve property galleries, [upload service](../frontend/services/upload.service.ts), and media delivery with responsive sizes, compression, lazy loading, draft recovery, and retry states. | Compare bytes and mobile timings against B9 baseline; do not lazy-load the main above-the-fold image indiscriminately. No automatic video downloads. Shared-device draft retention is explicit. Depends on B2/B9. |
| E3 | Qualified-interest measurement: extend [telemetry](../frontend/lib/telemetry.ts) and [analytics service](../backend/src/modules/analytics/analytics.service.ts) with defined search/view/contact/request events. | Deduplicated events, bot controls, retention policy, and consent where needed; zero-result and response dashboards use documented denominators. Clicks are not conversations; visits are not sales. Depends on B6/B9 and B7 for booking metrics. |
| E4 | Discovery quality: consistent city/district catalog, fees/terms, shortlist comparison, and public-page metadata, canonical URLs, sitemap, and withdrawn-listing handling. | Real-API filters round-trip correctly; comparison uses consistent units; indexable pages reflect public visibility; withdrawn pages follow an explicit policy. Depends on B1/B5. |
| E5 | Trust and provider operations: profile/settings editor, notification production/delivery, appointment-linked reviews, report queues, appeals, and explicit verification tiers. | Providers cannot self-verify; private evidence stays private; reviews require defined eligibility and can be disputed; notification retries do not duplicate delivery. Depends on B4/B8 and B7 for appointment-linked reviews. |

Appointment timeframe filtering and pagination now use bounded database queries. Add regression tests asserting disjoint pages, correct totals, date boundaries, and bounded results before expanding the pilot dataset. Bound analytics queries to the necessary period and aggregation scope as data grows.

## P2 — Expansion after pilot evidence

| ID | Work | Entry and exit criteria |
| --- | --- | --- |
| E6 | Saved searches, opt-in alerts, possible map discovery, and richer localization. | Pilot shows repeated unmet searches; location quality and notification delivery are dependable. Verify unsubscribe, alert deduplication, accessibility, and payload budgets. Multi-currency needs explicit currency/rate policy; do not silently convert prices. |
| E7 | Provider subscriptions and clearly labeled paid promotions. | Providers demonstrate willingness to pay for measured value. Define entitlements, caps, price/currency, cancellation, and refunds before integration. Use exact monetary arithmetic, verified idempotent webhooks, reconciliation, and audit history. Payment never determines verification outcome. |

Do not build a large billing system or redesign the marketplace before validating demand. Keep subscription billing separate from buyer/seller property transactions.

## P3 — Exploratory improvements

**E8:** market-price trends, AI-assisted recommendations, suspicious-listing detection, inspection partnerships, and neighborhood insights.

Start only with sufficient quality data or dependable partners. Price trends need deduplication, sample sizes, date/currency normalization, and a distinction between asking and achieved prices. ML needs versioned datasets, leakage-safe evaluation, baselines, and uncertainty reporting. Rule-based related-property suggestions remain useful while these conditions are unmet. Automated fraud signals require human review and an appeal path.

Property payments, escrow, legal contracts, mortgages, and land-registry integrations remain outside the initial scope; this roadmap does not silently add them.

## Cross-cutting implementation rules

- Extend existing services, hooks, validation, and UI components; avoid duplicating domains.
- Document new endpoints with method/path, authentication/authorization, request/query schemas, responses, errors, side effects, idempotency, and rate limits. Routes suggested by future work are proposals until agreed in the API contract.
- Use additive migrations, nullable transitional fields, and confirmed backfills. Inspect existing rows before adding non-null constraints. Test against representative populated data and assess locking.
- Keep old media/fields until migration verification and compatibility checks finish. Apply database expand/contract changes across releases; an app rollback must tolerate the expanded schema. Prefer forward fixes after writes rather than destructive down-migrations.
- Keep private contact, identity documents, tokens, and request bodies out of logs. Define access, retention, and deletion policies before collecting new personal data.
- Each item needs an assigned engineer, operational owner where relevant, acceptance evidence, and linked PR before being marked done. Roles here are responsibilities, not assumed staffing commitments.

## Verification and release checklist

Available commands to run during implementation, not results of this documentation task:

| Workspace | Commands |
| --- | --- |
| frontend | `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`, `npm run e2e` |
| backend | `npm run db:validate`, `npm run db:generate`, `npm run typecheck`, `npm run typecheck:tests`, `npm test`, `npm run test:integration`, `npm run test:migrations`, `npm run build`; database-backed commands require the explicit isolated test target described in the baseline. |
| database/full-database-design | `npx prisma validate`, `npm run generate`; apply and verify migrations on a disposable populated test database. |

- [ ] B0–B6, B8, and B9 pass with recorded evidence.
- [ ] B7 passes, or the pilot is explicitly contact-only with booking disabled.
- [ ] Real provider-to-seeker journey passes with no automatic mock fallback.
- [ ] Cross-owner access, public visibility, recovery, uploads, and concurrent writes have regression coverage.
- [ ] Availability, pricing, badges, and public copy match implemented behavior.
- [ ] Deployment, restore, rollback, alerts, report ownership, and support procedures are demonstrated.
- [ ] Privacy-sensitive flows, mobile accessibility, slow-network behavior, and migration compatibility are reviewed.
- [ ] Project overview, README, contracts, and feature flags reflect the actual release.

Review the roadmap after the first pilot using listing freshness, search relevance, contact initiation, provider response, completed viewings where supported, reports, and delivery failures. Establish numeric targets from measured baselines before using them as expansion criteria.
