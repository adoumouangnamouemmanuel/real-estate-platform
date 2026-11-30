# Lumavok Real State production reconciliation

Recorded 30 November 2026. Lumavok is the company; Lumavok Real State is the project. This report records the database reconciliation, subsequent production deployments and their verification boundaries.

## Completed production operations

- Exported the explicitly approved public-schema/data backup into ignored `infrastructure/backups/`, verified its SHA-256, and restored it into an isolated local PostgreSQL instance before changing production. The backup includes sensitive account records and password hashes; it must remain private and outside Git.
- Rehearsed the exact inspected August schema upgrade and account transfer against that restore. Regression tests cover schema preservation, notification status, access restrictions and rollback on a late reset failure.
- Applied the reviewed forward reconciliation, proved Prisma schema parity, recorded the equivalent November foundation with Prisma resolve, and applied the Data API boundary migration. Retained all six original migration rows, including the three explicitly rolled-back attempts; the ledger now contains eight rows. Missing historical August SQL was not fabricated.
- Reused the existing identity for `emmanuel.ouangnamou@gmail.com`, set its role to ADMIN and the password configured privately by the owner, invalidated its sessions, transferred every listing to its ownership profile, and removed the other three application accounts in one transaction. This operation concerns the application's public user table, not Supabase dashboard members or Supabase Auth identities.
- Confirmed the configured password matches in memory without printing it or its hash. Zero refresh-token records remained immediately after the reset. Later browser smoke checks created and revoked their own sessions; the final check found zero active refresh tokens.
- Compared all retained listing scalar content against the restored snapshot, excluding the deliberately changed ownership, favorite count and update timestamp. All nine listings match. All eight media records match exactly. IDs, slugs, original status and pricing were preserved.
- Confirmed all 22 public application tables have RLS enabled and neither `anon` nor `authenticated` has direct SELECT/INSERT/UPDATE/DELETE privileges. The backend owner connection remains usable.
- Uploaded a synthetic image using the real Supabase storage key, fetched its public URL, verified the checksum and deleted it. No synthetic object was retained.

| Item                        | Before | After                        |
| --------------------------- | ------ | ---------------------------- |
| Application accounts        | 4      | 1 administrator              |
| Provider/ownership profiles | 4      | 1 PENDING ownership profile  |
| Listings                    | 9      | 9 preserved                  |
| Listing media records       | 8      | 8 preserved                  |
| Refresh-token records       | 22     | 0                            |
| Migration ledger rows       | 6      | 8, original history retained |

The reset deliberately cleared account-linked favorites and ratings and recalculated favorite counts. It removed inherited contact/verification claims from the surviving ownership profile. ADMIN does not inherit provider write permissions. The private pending profile prevents unreviewed records becoming public advertisements; the administrator portfolio supports inspection.

## Initial CLI release checkpoint

The backend now has a Vercel Express entry without persistent listener/timers, Supabase image storage, bounded maintenance with a protected cron endpoint, optional email capabilities, and a read-only owned-listings administrator portfolio. The frontend uses a same-origin API proxy so refresh cookies remain on the web host. Its signed client-address forwarding preserves rate-limit identity across both Vercel projects. Uploads are capped at 3 MB for this hosting target.

Both projects were configured, built, promoted and checked on 30 November 2026:

| Project  | Production URL                            | Deployment                         |
| -------- | ----------------------------------------- | ---------------------------------- |
| Backend  | https://realstate-platform-api.vercel.app | `dpl_BbZ5PMTxeLr2YyQPavehUz96gi2E` |
| Frontend | https://apparts.lumavok.com               | `dpl_282uvC22okxZTDHpR8W5YPh6W85P` |

Both use Node 24 and the Ireland function region. Seventeen backend and five frontend production variables were configured. Backend credentials and the shared proxy/cron secrets use Vercel's sensitive variable type; ADMIN_PASSWORD was excluded. Independent proxy/cron secrets were generated and retained only in ignored local operator configuration. No production database migration was run by the builds.

The first backend build omitted TypeScript because production npm installation excluded development tools; both projects now explicitly install build dependencies. Vercel's second TypeScript compilation then rejected Helmet's dual-module default declarations, despite a successful normal build. The final backend entry is checked ESM in `backend/index.mjs` importing `dist/app.js`; the application still compiles with TypeScript and is not deployed with unchecked TypeScript errors. The compiled API's Helmet security headers were verified locally and the public backend subsequently passed readiness.

The native CLI dry run initially included Git-ignored local credentials and backups. Explicit root `.vercelignore` rules were added and both source manifests were verified before any upload. Private files were never uploaded in this release workflow.

Every content commit contains one file, as requested. These initial deployments were made through the authenticated CLI. The subsequent Git release is documented below; the linked Git production branch is `master`. Follow [the release runbook](VERCEL_SUPABASE_DEPLOYMENT.md) for future deployments and complete its provider-flow acceptance checklist.

## Subsequent Git release and demo portfolio workflow

GitHub master had been force-replaced with an unrelated implementation using Supabase authentication and a flattened database layout. The owner explicitly selected the deployed implementation as the release foundation. The former master tip `7e1f0c9f87e7e61cf1e42702d4f7a814a699ff81` is preserved at `codex/backup-master-before-deployed-2026-11-30`. A history-only merge retains that ancestry while keeping the selected code tree; it does not combine incompatible authentication/schema implementations and does not require force-pushing master.

The reviewed source is published in [PR #48](https://github.com/adoumouangnamouemmanuel/real-estate-platform/pull/48). All applicable GitHub CI jobs and both Vercel previews passed for code commit `31288c209f2b6480e40bacae8f5a829ac0156985`: 653 frontend tests, 53 backend integration tests, type checks, lint, formatting, builds, backup restoration and all 38 Chromium browser tests. CI now includes `master`. One pre-existing recovery browser assertion was corrected to log out before checking a consumed link, since authenticated visitors are intentionally redirected away from auth pages. The fix passed locally and in CI. GitHub's active branch ruleset blocked a normal merge despite green checks; the owner explicitly approved an administrator merge for PR #48 only, without changing the ruleset.

The original image references were not binary assets in the project: the UI used Unsplash URLs and the database seed generated placeholder Cloudinary addresses. Eighteen original mock-photo references are now bundled as WebP assets with source URLs, categories, sizes and SHA-256 hashes in their manifest. Visual review corrected several house/apartment assignments. Cards, galleries and the editor identify these images as illustrative; they do not depict the listed addresses. The [Unsplash license](https://unsplash.com/license) permits their use within this application; they are not offered as a stock-image service.

A fresh pre-transfer production backup was exported into the approved ignored backup directory and restored into an isolated local database. The guarded transfer rehearsal preserved the administrator and all nine listing records, retained the eight existing media IDs and added ten rows to produce two demo images per listing. The operator command verifies every deployed asset checksum before applying; its transaction preserves listing scalar content, refuses real-upload replacement and creates/reuses only a pending, unverified provider. Credentials remain local operator inputs and are not committed or deployed. Approval/publication and real property photographs remain separate acceptance work.

For every Git release, verify that each Vercel production target is READY, its Git SHA matches the merged master commit, and public readiness/proxy checks pass. Then run the guarded operator dry-run/apply if requested and verify both account roles, ownership, photo checksums and logout. GitHub build success alone does not establish that database operations ran; the operator is never invoked by a build.

## Verification evidence

- Backend `npm run typecheck`, `npm run typecheck:tests`, `npm run build`: passed, including the Vercel root entry.
- Backend `npm test`: 8 tests passed.
- Backend `npm run test:migrations`: fresh migration application and schema parity passed.
- Backend `npm run test:integration`: 47 tests passed against isolated Docker PostgreSQL and Mailpit. A sandboxed rerun could not reach the loopback database; rerunning with approved local network access passed.
- Frontend full unit/integration suite: 647 tests passed across 113 files. Frontend type checking, lint and production build passed. The final proxy configuration validation also has focused regression coverage.
- Approved production backup restore, exact-schema rehearsal, live schema parity, live account/data checks and real storage round trip passed.
- Both remote Vercel builds completed successfully and their production domains were promoted. Public backend health/readiness returned JSON HTTP 200. The frontend-host API proxy returned HTTP 200 with email capabilities false and the 3 MB upload limit.
- Live Chromium verified administrator sign-in, the nine-record portfolio, an HttpOnly/Secure/SameSite=Strict refresh cookie scoped to the web host, token rotation and portfolio restoration after reload, logout/cookie removal, protected-route redirection and the mobile login layout without horizontal overflow.
- Live recovery returned 503 while mail was disabled. Maintenance returned 401 without its secret and processed a bounded batch with the configured secret. The login HTML and all 20 referenced client scripts contained none of the configured administrator password, service key, JWT, refresh, proxy or cron secrets.
- The Supabase uploads bucket now enforces 3 MB and image/webp. A subsequent upload/public-read/checksum/delete passed and the synthetic object was removed.
- Vercel confirmed the enabled daily `0 3 * * *` maintenance cron belongs to the promoted backend deployment.
- Final read-only database checks: one administrator, one ownership profile, nine listings, eight media records and zero active refresh tokens.

Complete provider onboarding/approval/publication, WhatsApp contact and mail delivery/recovery/viewing flows remain acceptance work. The nine preserved records are intentionally not public while their profile is pending. The browser smoke checks did not create additional providers or replace missing images. Previous Chromium results from the P0 baseline are not evidence for these untested hosted flows.

## Remaining data and operational work

1. All eight original Cloudinary URLs returned HTTP 404. Demo records can use the bundled illustrative photos through the guarded operator workflow; real advertising requires original property photographs. Old references remain recoverable from the pre-transfer backup.
2. Review each listing's currency, rental period, fees, contact consent and provider approval before publication. The source inspection found three invalid WhatsApp numbers, one nonpositive draft price and one draft without media. No missing business facts were invented.
3. For future changes, preserve master protections and verify the resulting production Git deployments through the reviewed release workflow. Do not redeploy the archived incompatible implementation over this database.
4. Retain the verified deployment exclusions, server-only credentials and bucket restrictions. Rotate secrets through a deliberate configuration/redeployment process, preserving the matching proxy secret in both projects.
5. Keep MAIL_ENABLED=false. Password recovery and new viewing requests remain unavailable until SMTP, mail encryption and frequent retry scheduling are configured and tested. Hobby's daily cron is insufficient for short-lived recovery retries.
6. Establish encrypted off-host backup retention, monitoring and an operator incident/recovery process. The approved local backup is a rollback checkpoint, not a complete production backup service.

## Rollback boundary

The reset transaction would have rolled back on any preservation failure. It committed successfully and has an audit event. Recovering removed accounts now requires a reviewed restore/merge from the approved pre-change backup. Do not overwrite subsequent production writes or run a database reset as a shortcut. The forward schema changes were additive; reverting access restrictions requires explicit security review rather than globally disabling RLS.

## Changed files

### Created

- `.vercelignore` — exclude credentials, private backups and local artifacts from CLI uploads.
- `backend/index.mjs` — export the compiled API as the Vercel Express application with bounded post-response work.
- `frontend/vercel.json` — install frontend build tools explicitly and configure the Ireland function region.
- `backend/src/middleware/clientAddress.ts` — verify signed proxy client addressing.
- `backend/src/modules/admin/pilot-reset.service.ts` — transactionally transfer listings and reset application accounts with preservation checks.
- `backend/src/modules/uploads/storage.ts` — store and remove validated images using local files or Supabase.
- `backend/src/scripts/reconcileSupabase.ts` — guard backup/project identity and reconcile the inspected legacy schema.
- `backend/src/scripts/resetPilotAccounts.ts` — provide dry-run and explicit operator account reset modes.
- `backend/test/client-address.test.ts` — verify signed addressing and reject spoofed headers.
- `backend/test/fixtures/supabase-august.prisma` — retain audited pre-launch structural metadata without account data.
- `backend/test/mail-disabled.integration.test.ts` — verify honest readiness/capabilities and maintenance authorization.
- `backend/test/pilot-reset.integration.test.ts` — verify transfer, preserved content, session invalidation and transaction rollback.
- `backend/test/supabase-reconciliation.integration.test.ts` — verify legacy upgrade, notification status, history retention and RLS boundary.
- `backend/test/supabase-storage.integration.test.ts` — verify storage round trips and database/storage failure handling.
- `backend/tsconfig.vercel.json` — type-check the root Vercel entry.
- `backend/vercel.json` — configure build, region, function duration and daily cron.
- `database/full-database-design/migrations/20261130000000_backend_data_api_boundary/migration.sql` — restrict Supabase browser roles on server-owned tables.
- `database/full-database-design/reconciliation/supabase-launch.sql` — upgrade the exact inspected August schema without resetting tables or data.
- `docs/PRODUCTION_RECONCILIATION_REPORT.md` — record production operations, evidence, limitations and changed files.
- `docs/VERCEL_SUPABASE_DEPLOYMENT.md` — document configuration, endpoints, release checks and rollback boundaries.
- `frontend/.env.example` — document public URLs and server-only proxy configuration.
- `frontend/app/api/[...path]/route.ts` — proxy versioned API requests and refresh cookies with signed addressing.
- `frontend/components/property/ViewingRequestForm.test.tsx` — regress availability, retry and idempotency behavior.
- `frontend/services/platform.service.ts` — validate and fetch platform capabilities.
- `frontend/test/integration/api-proxy.test.ts` — verify cookie/header filtering, signatures, limits and safe failures.

### Modified

- `.gitignore` — ignore local Vercel metadata.
- `README.md` — describe the hosted target and actual database status.
- `backend/.env.example` — document server-only storage, proxy, scheduling and mail configuration.
- `backend/package-lock.json` — lock the Vercel functions dependency and engine metadata.
- `backend/package.json` — add Vercel and guarded operator commands, checks and Node 24.
- `backend/src/app.ts` — expose capabilities and protected bounded maintenance; support response lifecycle work.
- `backend/src/config/env.ts` — validate hosting, durable storage and optional email settings.
- `backend/src/middleware/rateLimit.ts` — use verified client addresses for existing rate limits.
- `backend/src/modules/admin/admin.router.ts` — expose the authenticated administrator ownership portfolio.
- `backend/src/modules/auth/auth.service.ts` — reject password recovery while email is disabled.
- `backend/src/modules/mail/mail.service.ts` — disable unavailable delivery and bound delivery batches.
- `backend/src/modules/properties/property.service.ts` — resolve stored images through the selected storage adapter.
- `backend/src/modules/uploads/upload.router.ts` — enforce the configured upload byte limit.
- `backend/src/modules/uploads/upload.service.ts` — coordinate storage ownership, failure cleanup and bounded reclamation.
- `backend/src/modules/viewings/viewing.router.ts` — reject unavailable email-dependent requests before creating records.
- `backend/src/server.ts` — respect disabled mail in the persistent server entry.
- `backend/test/database-safety.test.ts` — regress inherited production-credential isolation.
- `backend/test/support/api-fixture.ts` — isolate storage/mail/Vercel settings from local operator configuration.
- `backend/test/support/database.ts` — fail closed before application imports can capture production credentials.
- `docs/DEPLOYMENT.md` — route hosted deployments to the selected target runbook.
- `frontend/.gitignore` — allow the safe environment example to be tracked.
- `frontend/components/admin/AdminConsole.tsx` — display the preserved ownership portfolio with paging and error states.
- `frontend/components/dashboard/listings/MediaUploader.tsx` — honor the hosted upload size limit.
- `frontend/components/property/ViewingRequestForm.tsx` — show unavailable/retry states from server capabilities.
- `frontend/next.config.ts` — allow configured Supabase public image URLs.
- `frontend/package-lock.json` — align lockfile engine metadata.
- `frontend/package.json` — declare Node 24 for the hosted runtime.

The initial `backend/index.ts` deployment entry was replaced by `backend/index.mjs` in separate deletion/creation commits to preserve the requested one-file commit rule. Sensitive backup files and local rehearsal tools are ignored and are excluded from this source change inventory.

### Git/demo follow-up file inventory

- `.github/workflows/ci.yml` — validate master pushes and pull requests.
- `backend/.env.example` — describe local demo portfolio operator inputs.
- `backend/package.json` — expose the demo portfolio operator command.
- `docs/VERCEL_SUPABASE_DEPLOYMENT.md` — document demo portfolio preparation.
- `frontend/components/dashboard/listings/MediaUploader.test.tsx` — cover the illustrative photo editor notice.
- `frontend/components/dashboard/listings/MediaUploader.tsx` — disclose illustrative photos in the editor.
- `frontend/components/property/PropertyCard.test.tsx` — cover the demo photo card label.
- `frontend/components/property/PropertyCard.tsx` — label cards with illustrative demo photos.
- `frontend/components/property/PropertyMediaGallery.test.tsx` — cover the demo gallery disclosure.
- `frontend/components/property/PropertyMediaGallery.tsx` — identify illustrative gallery photographs.
- `frontend/lib/demoImagery.ts` — serve category photos from bundled assets.
- `frontend/next.config.ts` — allow bundled demo photo URLs.
- `backend/src/modules/admin/demo-portfolio.service.ts` — transfer demo listings to a pending provider.
- `backend/src/scripts/prepareDemoPortfolio.ts` — verify backups and assets before demo transfer.
- `backend/test/demo-portfolio.integration.test.ts` — cover demo transfer ownership and rollback.
- `frontend/lib/demoImagery.test.ts` — verify asset integrity and category assignment.
- `frontend/public/demo/property-photos/1497215728101-856f4ea42174.webp` — bundle photo 1497215728101-856f4ea42174.
- `frontend/public/demo/property-photos/1497366216548-37526070297c.webp` — bundle photo 1497366216548-37526070297c.
- `frontend/public/demo/property-photos/1497366811353-6870744d04b2.webp` — bundle photo 1497366811353-6870744d04b2.
- `frontend/public/demo/property-photos/1500382017468-9049fed747ef.webp` — bundle photo 1500382017468-9049fed747ef.
- `frontend/public/demo/property-photos/1512915922686-57c11dde9b6b.webp` — bundle photo 1512915922686-57c11dde9b6b.
- `frontend/public/demo/property-photos/1512917774080-9991f1c4c750.webp` — bundle photo 1512917774080-9991f1c4c750.
- `frontend/public/demo/property-photos/1522708323590-d24dbb6b0267.webp` — bundle photo 1522708323590-d24dbb6b0267.
- `frontend/public/demo/property-photos/1560448204-e02f11c3d0e2.webp` — bundle photo 1560448204-e02f11c3d0e2.
- `frontend/public/demo/property-photos/1565793298595-6a879b1d9492.webp` — bundle photo 1565793298595-6a879b1d9492.
- `frontend/public/demo/property-photos/1570129477492-45c003edd2be.webp` — bundle photo 1570129477492-45c003edd2be.
- `frontend/public/demo/property-photos/1587293852726-70cdb56c2866.webp` — bundle photo 1587293852726-70cdb56c2866.
- `frontend/public/demo/property-photos/1590674899484-d5640e854abe.webp` — bundle photo 1590674899484-d5640e854abe.
- `frontend/public/demo/property-photos/1599809563132-4b678fb6f611.webp` — bundle photo 1599809563132-4b678fb6f611.
- `frontend/public/demo/property-photos/1600585154340-be6161a56a0c.webp` — bundle photo 1600585154340-be6161a56a0c.
- `frontend/public/demo/property-photos/1600596542815-ffad4c1539a9.webp` — bundle photo 1600596542815-ffad4c1539a9.
- `frontend/public/demo/property-photos/1600607687939-ce8a6c25118c.webp` — bundle photo 1600607687939-ce8a6c25118c.
- `frontend/public/demo/property-photos/1613977257363-707ba9348227.webp` — bundle photo 1613977257363-707ba9348227.
- `frontend/public/demo/property-photos/1697627903173-e22b6e04734d.webp` — bundle photo 1697627903173-e22b6e04734d.
- `frontend/public/demo/property-photos/manifest.json` — catalog bundled property photographs.
- `frontend/e2e/auth-journey.spec.ts` — check consumed recovery links after logout, respecting the auth-page redirect.

The README and this report also track the published source and preserve the initial release checkpoint above.
