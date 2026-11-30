# P0 implementation report

Updated 30 November 2026. **Lumavok** is the company; **Lumavok Real State** is the project.

## Delivered scope

The implementation covers B0–B8 and B9 deployment/recovery tooling: real migrated API regression fixtures; session, role and visibility enforcement; owned decoded media; persistent recovery and an encrypted SMTP outbox; provider approval; explicit publication requirements; genuine WhatsApp contact; idempotent guest viewings; and audited moderation.

Browser testing also resolved owner listing reloads, API-host cookie assumptions, search retry, cross-origin image serving, empty-media contrast, and autosave acknowledgment races. Draft writes are serialized; edits made while a request is in flight remain dirty until saved. Logout clears protected caches. The homepage renders per request so builds do not require a live API.

The database was rebuilt in isolated disposable schemas through checked-in migrations. The original migration was not rewritten. Populated legacy records and notification read state survive the forward upgrade. Existing application and production databases were not reset or migrated by the test runs.

## Verification

- Backend schema validation/generation, application/test TypeScript, five unit checks, 35 real API/upgrade regressions, migration parity, and build passed.
- One actual PostgreSQL/media dump-and-restore check passed, comparing every table count and every media checksum.
- All 38 desktop Chromium checks and 20 critical mobile Chromium checks passed, including accessibility scans, real synthetic SMTP delivery, image display, and constrained discovery.
- All 640 frontend unit/integration tests pass across 111 files with V8 coverage: 76.15% statements, 71.89% branches, 72.58% functions and 76.93% lines. Browser execution is separate from these instrumentation percentages. Typecheck, ESLint and full formatting checks pass.
- Both Node 24 production Docker images build. Pruned API dependencies load. Compose and POSIX shell syntax checks pass. Release workflows build/package tooling without deployment.
- Backend and frontend npm audits each report zero known vulnerabilities at verification time.

Transient failures were corrected: npm's old resolver failed on optional peers (aligned Vite/Vitest and regenerated the lockfile); active Windows API processes initially locked Prisma's engine DLL (generation passed after exit); explicit synthetic URLs avoid conflicting pre-existing env files; a loaded coverage run timed out at five seconds (the test passed independently, and the final run uses bounded concurrency and ten seconds). These original failures are not represented as successful runs.

## Decisions and limits

APIs enforce exact roles and ownership. Browser route guards are a user-experience layer: they restore the API's host-only refresh cookie instead of assuming the web host can read it. Recovery and guest management use hashed, expiring capabilities. Mail intent is encrypted and delivery retries are bounded. SMTP remains at-least-once: a crash after acceptance can produce another email with the same message ID.

Unknown historical currencies and rental terms are not guessed. Existing approvals are preserved for compatibility; new providers require review. Legacy media can remain on its original listing; new media must have an owner. Publication requires explicit pricing, fee disclosure, location and appropriate property details. Extra decimal places are rejected instead of silently rounded.

Deployment is tooling only, as requested. Production SMTP, domains/DNS, hosting, secrets, named moderation/incident owners, private verification evidence policy, off-host backup retention and alerts remain operational release work. A live release and application rollback against an actual production dataset were not performed. Physical low-end Android, Firefox/WebKit, and the complete cross-browser matrix remain unverified.

The constrained browser check uses a synthetic catalog, 360px viewport, 150ms latency, 768 KiB/s download, 256 KiB/s upload and 4x CPU throttling, with a provisional 20-second usable-results ceiling. It passed desktop and mobile Chromium emulation. This is not a production field-performance claim; the test attaches timing/resource measurements to Playwright reports.

See [deployment and recovery](DEPLOYMENT.md), [integration baseline](API_INTEGRATION_BASELINE.md), [roadmap](IMPLEMENTATION_ROADMAP.md), and [product overview](PROJECT_OVERVIEW.md).

## Changed-file inventory

Each file is committed separately as requested. Review the series together: dependency, schema and consumer changes are not individually deployable. No files were moved or deleted.

### Created

- [.dockerignore](../.dockerignore) — limits build context.
- [.gitattributes](../.gitattributes) — enforces compatible shell and Dockerfile line endings.
- [.nvmrc](../.nvmrc) — records supported runtime.
- [backend/.env.example](../backend/.env.example) — documents required settings without secrets.
- [backend/Dockerfile](../backend/Dockerfile) — builds a standalone image with health checks.
- [backend/src/middleware/rateLimit.ts](../backend/src/middleware/rateLimit.ts) — uses hashed identifiers and PostgreSQL buckets.
- [backend/src/middleware/validation.ts](../backend/src/middleware/validation.ts) — centralizes runtime input validation.
- [backend/src/modules/admin/admin.router.ts](../backend/src/modules/admin/admin.router.ts) — support audited operator moderation.
- [backend/src/modules/listings/listing.schema.ts](../backend/src/modules/listings/listing.schema.ts) — validate owned listing publication.
- [backend/src/modules/mail/mail.service.ts](../backend/src/modules/mail/mail.service.ts) — deliver encrypted retryable email.
- [backend/src/modules/reports/report.router.ts](../backend/src/modules/reports/report.router.ts) — persist validated issue reports.
- [backend/src/modules/viewings/viewing.router.ts](../backend/src/modules/viewings/viewing.router.ts) — support scoped guest viewing requests.
- [backend/src/scripts/createAdmin.ts](../backend/src/scripts/createAdmin.ts) — creates audited administrators without default credentials.
- [backend/test/api.integration.test.ts](../backend/test/api.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/auth-crypto.test.ts](../backend/test/auth-crypto.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/browser-server.ts](../backend/test/browser-server.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/check-migrations.ts](../backend/test/check-migrations.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/database-safety.test.ts](../backend/test/database-safety.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/listings.integration.test.ts](../backend/test/listings.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/migrations.integration.test.ts](../backend/test/migrations.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/recovery.integration.test.ts](../backend/test/recovery.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/security.integration.test.ts](../backend/test/security.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/support/api-fixture.ts](../backend/test/support/api-fixture.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/support/database.ts](../backend/test/support/database.ts) — adds real persistence, isolation or regression coverage.
- [backend/test/viewings.integration.test.ts](../backend/test/viewings.integration.test.ts) — adds real persistence, isolation or regression coverage.
- [backend/tsconfig.test.json](../backend/tsconfig.test.json) — includes imported test and seed code in checks.
- [database/full-database-design/migrations/20261129000000_launch_foundation/migration.sql](../database/full-database-design/migrations/20261129000000_launch_foundation/migration.sql) — applies transactional forward DDL and legacy read-state synchronization.
- [docs/API_INTEGRATION_BASELINE.md](../docs/API_INTEGRATION_BASELINE.md) — documents current implementation, procedures and verification boundaries.
- [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md) — documents current implementation, procedures and verification boundaries.
- [docs/IMPLEMENTATION_ROADMAP.md](../docs/IMPLEMENTATION_ROADMAP.md) — documents current implementation, procedures and verification boundaries.
- [docs/PROJECT_OVERVIEW.md](../docs/PROJECT_OVERVIEW.md) — documents current implementation, procedures and verification boundaries.
- [frontend/Dockerfile](../frontend/Dockerfile) — builds a standalone image with health checks.
- [frontend/app/(admin)/admin/page.tsx](../frontend/app/(admin)/admin/page.tsx) — routes users to the implemented workflow.
- [frontend/app/(public)/viewings/manage/page.tsx](../frontend/app/(public)/viewings/manage/page.tsx) — routes users to the implemented workflow.
- [frontend/components/admin/AdminConsole.tsx](../frontend/components/admin/AdminConsole.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/common/ReportIssue.tsx](../frontend/components/common/ReportIssue.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/listings/EditListingView.tsx](../frontend/components/dashboard/listings/EditListingView.tsx) — uses existing owner query hook with loading and retry.
- [frontend/components/property/ViewingManagement.tsx](../frontend/components/property/ViewingManagement.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/ViewingRequestForm.tsx](../frontend/components/property/ViewingRequestForm.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/e2e/fixtures.ts](../frontend/e2e/fixtures.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/lib/api.test.ts](../frontend/lib/api.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/lib/authSession.test.ts](../frontend/lib/authSession.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/lib/authSession.ts](../frontend/lib/authSession.ts) — aligns domain behavior, validation, types or user feedback.
- [infrastructure/.env.example](../infrastructure/.env.example) — documents required settings without secrets.
- [infrastructure/Caddyfile](../infrastructure/Caddyfile) — proxy web and API through HTTPS.
- [infrastructure/compose.yml](../infrastructure/compose.yml) — define persistent release services.
- [infrastructure/scripts/backup.sh](../infrastructure/scripts/backup.sh) — snapshot database media and manifests.
- [infrastructure/scripts/grants.sql](../infrastructure/scripts/grants.sql) — restrict runtime database privileges.
- [infrastructure/scripts/init-role.sh](../infrastructure/scripts/init-role.sh) — create a separate application role.
- [infrastructure/scripts/release.sh](../infrastructure/scripts/release.sh) — sequence backup migration and healthy release.
- [infrastructure/scripts/restore-test.sh](../infrastructure/scripts/restore-test.sh) — verify isolated database and media restoration.
- [docs/P0_IMPLEMENTATION_REPORT.md](../docs/P0_IMPLEMENTATION_REPORT.md) — documents current implementation, procedures and verification boundaries.

### Modified

- [.github/workflows/ci.yml](../.github/workflows/ci.yml) — runs real API, browser, migration and recovery gates.
- [.github/workflows/deploy-production.yml](../.github/workflows/deploy-production.yml) — builds and packages operator tooling without deployment.
- [.github/workflows/deploy-staging.yml](../.github/workflows/deploy-staging.yml) — builds and packages operator tooling without deployment.
- [.gitignore](../.gitignore) — ignores local configuration, backups and caches.
- [README.md](../README.md) — documents company identity, features and development setup.
- [backend/.gitignore](../backend/.gitignore) — excludes generated backend build files.
- [backend/package-lock.json](../backend/package-lock.json) — locks audited backend dependencies.
- [backend/package.json](../backend/package.json) — declares API, migration, restore and administrator commands.
- [backend/src/app.ts](../backend/src/app.ts) — registers launch workflows, security headers and readiness.
- [backend/src/config/env.ts](../backend/src/config/env.ts) — validates production settings and exact proxy trust.
- [backend/src/config/prisma.ts](../backend/src/config/prisma.ts) — shares a typed client with development reuse.
- [backend/src/middleware/auth.ts](../backend/src/middleware/auth.ts) — checks session versions, role and active provider state.
- [backend/src/middleware/errorHandler.ts](../backend/src/middleware/errorHandler.ts) — returns consistent errors without sensitive internals.
- [backend/src/modules/analytics/analytics.router.ts](../backend/src/modules/analytics/analytics.router.ts) — validate analytics query periods.
- [backend/src/modules/analytics/analytics.service.ts](../backend/src/modules/analytics/analytics.service.ts) — validate analytics query periods.
- [backend/src/modules/appointments/appointment.router.ts](../backend/src/modules/appointments/appointment.router.ts) — persist viewing transitions and history.
- [backend/src/modules/appointments/appointment.service.ts](../backend/src/modules/appointments/appointment.service.ts) — persist viewing transitions and history.
- [backend/src/modules/auth/auth.router.ts](../backend/src/modules/auth/auth.router.ts) — secure account and recovery flows.
- [backend/src/modules/auth/auth.schema.ts](../backend/src/modules/auth/auth.schema.ts) — secure account and recovery flows.
- [backend/src/modules/auth/auth.service.ts](../backend/src/modules/auth/auth.service.ts) — secure account and recovery flows.
- [backend/src/modules/dashboard/dashboard.service.ts](../backend/src/modules/dashboard/dashboard.service.ts) — count complete dashboard aggregates.
- [backend/src/modules/developers/developer.router.ts](../backend/src/modules/developers/developer.router.ts) — enforce approval and genuine provider contact.
- [backend/src/modules/developers/developer.service.ts](../backend/src/modules/developers/developer.service.ts) — enforce approval and genuine provider contact.
- [backend/src/modules/favorites/favorite.controller.ts](../backend/src/modules/favorites/favorite.controller.ts) — persist idempotent saved membership.
- [backend/src/modules/favorites/favorite.router.ts](../backend/src/modules/favorites/favorite.router.ts) — persist idempotent saved membership.
- [backend/src/modules/favorites/favorite.service.ts](../backend/src/modules/favorites/favorite.service.ts) — persist idempotent saved membership.
- [backend/src/modules/features/feature.service.ts](../backend/src/modules/features/feature.service.ts) — expose amenity category eligibility.
- [backend/src/modules/listings/listing.router.ts](../backend/src/modules/listings/listing.router.ts) — validate owned listing publication.
- [backend/src/modules/listings/listing.service.ts](../backend/src/modules/listings/listing.service.ts) — validate owned listing publication.
- [backend/src/modules/notifications/notification.router.ts](../backend/src/modules/notifications/notification.router.ts) — preserve notification read semantics.
- [backend/src/modules/notifications/notification.service.ts](../backend/src/modules/notifications/notification.service.ts) — preserve notification read semantics.
- [backend/src/modules/properties/property.router.ts](../backend/src/modules/properties/property.router.ts) — enforce public listing visibility.
- [backend/src/modules/properties/property.service.ts](../backend/src/modules/properties/property.service.ts) — enforce public listing visibility.
- [backend/src/modules/uploads/upload.controller.ts](../backend/src/modules/uploads/upload.controller.ts) — validate and own uploaded images.
- [backend/src/modules/uploads/upload.router.ts](../backend/src/modules/uploads/upload.router.ts) — validate and own uploaded images.
- [backend/src/modules/uploads/upload.service.ts](../backend/src/modules/uploads/upload.service.ts) — validate and own uploaded images.
- [backend/src/server.ts](../backend/src/server.ts) — verifies SMTP and manages workers and shutdown.
- [backend/src/types/index.ts](../backend/src/types/index.ts) — aligns request claims with session validation.
- [backend/src/utils/auth.ts](../backend/src/utils/auth.ts) — uses scrypt, HMAC refresh hashes and revocation.
- [backend/src/utils/pagination.ts](../backend/src/utils/pagination.ts) — bounds page sizes and offsets.
- [database/full-database-design/README.md](../database/full-database-design/README.md) — documents current implementation, procedures and verification boundaries.
- [database/full-database-design/schema.prisma](../database/full-database-design/schema.prisma) — adds launch models while retaining legacy compatibility.
- [database/full-database-design/seeds/developers.seed.ts](../database/full-database-design/seeds/developers.seed.ts) — populates reference data with explicit demo safeguards.
- [database/full-database-design/seeds/features.seed.ts](../database/full-database-design/seeds/features.seed.ts) — populates reference data with explicit demo safeguards.
- [database/full-database-design/seeds/index.ts](../database/full-database-design/seeds/index.ts) — populates reference data with explicit demo safeguards.
- [database/full-database-design/seeds/locations.seed.ts](../database/full-database-design/seeds/locations.seed.ts) — populates reference data with explicit demo safeguards.
- [database/full-database-design/seeds/properties.seed.ts](../database/full-database-design/seeds/properties.seed.ts) — populates reference data with explicit demo safeguards.
- [docs/API_CONTRACT.md](../docs/API_CONTRACT.md) — documents current implementation, procedures and verification boundaries.
- [frontend/.prettierrc.json](../frontend/.prettierrc.json) — avoids repository-wide line-ending rewrites.
- [frontend/app/(dashboard)/listings/[id]/edit/page.tsx](../frontend/app/(dashboard)/listings/[id]/edit/page.tsx) — avoids unauthenticated server-side owner queries.
- [frontend/app/(public)/page.tsx](../frontend/app/(public)/page.tsx) — routes users to the implemented workflow.
- [frontend/components/auth/RegisterForm.tsx](../frontend/components/auth/RegisterForm.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/auth/RequireAuth.test.tsx](../frontend/components/auth/RequireAuth.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/auth/RequireAuth.tsx](../frontend/components/auth/RequireAuth.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/auth/ResetPasswordForm.test.tsx](../frontend/components/auth/ResetPasswordForm.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/auth/ResetPasswordForm.tsx](../frontend/components/auth/ResetPasswordForm.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/common/LanguageContext.tsx](../frontend/components/common/LanguageContext.tsx) — uses external-store state compatible with React checks.
- [frontend/components/common/LanguageToggle.tsx](../frontend/components/common/LanguageToggle.tsx) — aligns existing code with the formatter.
- [frontend/components/common/RouteError.test.tsx](../frontend/components/common/RouteError.test.tsx) — checks credential redaction in route failures.
- [frontend/components/common/RouteError.tsx](../frontend/components/common/RouteError.tsx) — logs safe events without request headers or tokens.
- [frontend/components/common/WhatsAppCTA.tsx](../frontend/components/common/WhatsAppCTA.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/home/RecentListings.tsx](../frontend/components/dashboard/home/RecentListings.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/listings/ListingAmenitiesSection.test.tsx](../frontend/components/dashboard/listings/ListingAmenitiesSection.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/dashboard/listings/ListingAmenitiesSection.tsx](../frontend/components/dashboard/listings/ListingAmenitiesSection.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/listings/ListingForm.tsx](../frontend/components/dashboard/listings/ListingForm.tsx) — serializes creation/update and retains unsent changes.
- [frontend/components/dashboard/listings/ListingPricingSection.test.tsx](../frontend/components/dashboard/listings/ListingPricingSection.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/dashboard/listings/ListingPricingSection.tsx](../frontend/components/dashboard/listings/ListingPricingSection.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/listings/ListingsTable.tsx](../frontend/components/dashboard/listings/ListingsTable.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/dashboard/listings/MediaUploader.test.tsx](../frontend/components/dashboard/listings/MediaUploader.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/dashboard/listings/MediaUploader.tsx](../frontend/components/dashboard/listings/MediaUploader.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/developer/DeveloperProfileView.tsx](../frontend/components/developer/DeveloperProfileView.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/layout/NavbarAuthSection.test.tsx](../frontend/components/layout/NavbarAuthSection.test.tsx) — aligns existing tests with the formatter.
- [frontend/components/layout/NavbarAuthSection.tsx](../frontend/components/layout/NavbarAuthSection.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/FavoriteButton.tsx](../frontend/components/property/FavoriteButton.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/PropertiesView.tsx](../frontend/components/property/PropertiesView.tsx) — connects query refetch to error recovery.
- [frontend/components/property/PropertyAmenities.tsx](../frontend/components/property/PropertyAmenities.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/PropertyCard.test.tsx](../frontend/components/property/PropertyCard.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/property/PropertyCard.tsx](../frontend/components/property/PropertyCard.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/PropertyDetailView.tsx](../frontend/components/property/PropertyDetailView.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/components/property/PropertyGrid.test.tsx](../frontend/components/property/PropertyGrid.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/property/PropertyGrid.tsx](../frontend/components/property/PropertyGrid.tsx) — provides optional error retry.
- [frontend/components/property/PropertyMediaGallery.tsx](../frontend/components/property/PropertyMediaGallery.tsx) — corrects measured text contrast.
- [frontend/components/property/SavedPropertiesView.test.tsx](../frontend/components/property/SavedPropertiesView.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/components/property/SavedPropertiesView.tsx](../frontend/components/property/SavedPropertiesView.tsx) — aligns domain behavior, validation, types or user feedback.
- [frontend/constants/features.ts](../frontend/constants/features.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/e2e/accessibility.spec.ts](../frontend/e2e/accessibility.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/analytics.spec.ts](../frontend/e2e/analytics.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/appointments.spec.ts](../frontend/e2e/appointments.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/auth-journey.spec.ts](../frontend/e2e/auth-journey.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/dashboard.spec.ts](../frontend/e2e/dashboard.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/error-states.spec.ts](../frontend/e2e/error-states.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/listing-editor.spec.ts](../frontend/e2e/listing-editor.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/listings.spec.ts](../frontend/e2e/listings.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/notifications.spec.ts](../frontend/e2e/notifications.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/protected-routes.spec.ts](../frontend/e2e/protected-routes.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/saved-properties.spec.ts](../frontend/e2e/saved-properties.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/theme-accessibility.spec.ts](../frontend/e2e/theme-accessibility.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/e2e/user-journey.spec.ts](../frontend/e2e/user-journey.spec.ts) — runs browser workflows against migrated synthetic API and mail data.
- [frontend/hooks/useAuth.ts](../frontend/hooks/useAuth.ts) — clears cached account data when signing out.
- [frontend/hooks/useAutosaveListing.test.ts](../frontend/hooks/useAutosaveListing.test.ts) — covers new edits before acknowledgment.
- [frontend/hooks/useAutosaveListing.ts](../frontend/hooks/useAutosaveListing.ts) — acknowledges saved snapshots while retaining later edits.
- [frontend/hooks/useFavorites.ts](../frontend/hooks/useFavorites.ts) — scopes cache keys and restores failed updates.
- [frontend/lib/api.ts](../frontend/lib/api.ts) — coordinates concurrent refresh and request retries.
- [frontend/lib/authRedirect.test.ts](../frontend/lib/authRedirect.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/lib/authRedirect.ts](../frontend/lib/authRedirect.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/lib/formatters.ts](../frontend/lib/formatters.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/lib/validation/auth.ts](../frontend/lib/validation/auth.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/lib/validation/listing.test.ts](../frontend/lib/validation/listing.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/lib/validation/listing.ts](../frontend/lib/validation/listing.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/lib/whatsapp.ts](../frontend/lib/whatsapp.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/next.config.ts](../frontend/next.config.ts) — supports standalone hosting and safe local media display.
- [frontend/package-lock.json](../frontend/package-lock.json) — records clean dependency resolution.
- [frontend/package.json](../frontend/package.json) — aligns Next, Zod, Vite and Vitest.
- [frontend/playwright.config.ts](../frontend/playwright.config.ts) — starts synthetic API and built frontend for browser checks.
- [frontend/proxy.test.ts](../frontend/proxy.test.ts) — checks proxy identity assumptions.
- [frontend/proxy.ts](../frontend/proxy.ts) — sets private shell caching without assuming shared cookies.
- [frontend/services/analytics.service.test.ts](../frontend/services/analytics.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/analytics.service.ts](../frontend/services/analytics.service.ts) — aligns existing service formatting.
- [frontend/services/appointment.service.test.ts](../frontend/services/appointment.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/appointment.service.ts](../frontend/services/appointment.service.ts) — aligns existing service formatting.
- [frontend/services/auth.service.ts](../frontend/services/auth.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/dashboard.service.test.ts](../frontend/services/dashboard.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/favorite.service.ts](../frontend/services/favorite.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/feature.service.test.ts](../frontend/services/feature.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/feature.service.ts](../frontend/services/feature.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/listing.service.test.ts](../frontend/services/listing.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/listing.service.ts](../frontend/services/listing.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/mocks/properties.mock.test.ts](../frontend/services/mocks/properties.mock.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/mocks/properties.mock.ts](../frontend/services/mocks/properties.mock.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/notification.service.test.ts](../frontend/services/notification.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/property.service.test.ts](../frontend/services/property.service.test.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/services/property.service.ts](../frontend/services/property.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/services/upload.service.ts](../frontend/services/upload.service.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/test/fixtures.ts](../frontend/test/fixtures.ts) — covers current UI, transport, contract or fixture behavior.
- [frontend/test/integration/developer-profile-flow.test.tsx](../frontend/test/integration/developer-profile-flow.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/test/integration/listing-editor.test.tsx](../frontend/test/integration/listing-editor.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/test/integration/property-detail-flow.test.tsx](../frontend/test/integration/property-detail-flow.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/test/integration/session-lifecycle.test.tsx](../frontend/test/integration/session-lifecycle.test.tsx) — covers current UI, transport, contract or fixture behavior.
- [frontend/types/index.ts](../frontend/types/index.ts) — aligns domain behavior, validation, types or user feedback.
- [frontend/vitest.config.ts](../frontend/vitest.config.ts) — limits resource use during UI regression checks.
