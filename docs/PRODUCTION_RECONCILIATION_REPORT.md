# Lumavok Real State production reconciliation

Recorded 30 November 2026. Lumavok is the company; Lumavok Real State is the project. This report distinguishes completed database operations from deployment preparation.

## Completed production operations

- Exported the explicitly approved public-schema/data backup into ignored `infrastructure/backups/`, verified its SHA-256, and restored it into an isolated local PostgreSQL instance before changing production. The backup includes sensitive account records and password hashes; it must remain private and outside Git.
- Rehearsed the exact inspected August schema upgrade and account transfer against that restore. Regression tests cover schema preservation, notification status, access restrictions and rollback on a late reset failure.
- Applied the reviewed forward reconciliation, proved Prisma schema parity, recorded the equivalent November foundation with Prisma resolve, and applied the Data API boundary migration. Retained all six original migration rows, including the three explicitly rolled-back attempts; the ledger now contains eight rows. Missing historical August SQL was not fabricated.
- Reused the existing identity for `emmanuel.ouangnamou@gmail.com`, set its role to ADMIN and the password configured privately by the owner, invalidated its sessions, transferred every listing to its ownership profile, and removed the other three application accounts in one transaction. This operation concerns the application's public user table, not Supabase dashboard members or Supabase Auth identities.
- Confirmed the configured password matches in memory without printing it or its hash. Confirmed zero refresh-token records remain.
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

## Prepared release changes

The backend now has a Vercel Express entry without persistent listener/timers, Supabase image storage, bounded maintenance with a protected cron endpoint, optional email capabilities, and a read-only owned-listings administrator portfolio. The frontend uses a same-origin API proxy so refresh cookies remain on the web host. Its signed client-address forwarding preserves rate-limit identity across both Vercel projects. Uploads are capped at 3 MB for this hosting target.

Neither project was deployed or pushed as part of this work. The supplied endpoints returned HTTP 500 at initial inspection; a successful local build does not establish that their current deployments are healthy. Configure and deploy using [the Vercel/Supabase runbook](VERCEL_SUPABASE_DEPLOYMENT.md), then perform its user acceptance checklist.

## Verification evidence

- Backend `npm run typecheck`, `npm run typecheck:tests`, `npm run build`: passed, including the Vercel root entry.
- Backend `npm test`: 8 tests passed.
- Backend `npm run test:migrations`: fresh migration application and schema parity passed.
- Backend `npm run test:integration`: 47 tests passed against isolated Docker PostgreSQL and Mailpit. A sandboxed rerun could not reach the loopback database; rerunning with approved local network access passed.
- Frontend full unit/integration suite: 647 tests passed across 113 files. Frontend type checking, lint and production build passed. The final proxy configuration validation also has focused regression coverage.
- Approved production backup restore, exact-schema rehearsal, live schema parity, live account/data checks and real storage round trip passed.

Hosted sign-in/cookie behavior, Vercel invocation lifecycle, live frontend/backend connectivity and deployed mobile/user flows remain unverified until deployment. Previous Chromium results from the P0 baseline are not evidence for this new hosted configuration.

## Remaining data and operational work

1. All eight preserved Cloudinary image URLs returned HTTP 404 when fetched on 30 November 2026. The Supabase uploads bucket was initially empty. The images are unavailable at the saved addresses; this does not establish whether a separate Cloudinary backup exists. Recover the original files or supply replacements before re-uploading them. No listing or media reference was discarded.
2. Review each listing's currency, rental period, fees, contact consent and provider approval before publication. The source inspection found three invalid WhatsApp numbers, one nonpositive draft price and one draft without media. No missing business facts were invented.
3. Configure Vercel roots, Node 24, outside-root backend sources and all environment variables in the runbook. Set the shared server-only API proxy secret and independent cron secret. Do not deploy ADMIN_PASSWORD or any service key as a public variable.
4. Configure the public uploads bucket to a 3 MB file limit and image/webp MIME restriction; anonymous writes must remain denied. The real storage test establishes key access and the round trip, not this outstanding bucket hardening.
5. Keep MAIL_ENABLED=false. Password recovery and new viewing requests remain unavailable until SMTP, mail encryption and frequent retry scheduling are configured and tested. Hobby's daily cron is insufficient for short-lived recovery retries.
6. Establish encrypted off-host backup retention, monitoring and an operator incident/recovery process. The approved local backup is a rollback checkpoint, not a complete production backup service.

## Rollback boundary

The reset transaction would have rolled back on any preservation failure. It committed successfully and has an audit event. Recovering removed accounts now requires a reviewed restore/merge from the approved pre-change backup. Do not overwrite subsequent production writes or run a database reset as a shortcut. The forward schema changes were additive; reverting access restrictions requires explicit security review rather than globally disabling RLS.

## Changed files

### Created

- `backend/index.ts` — export the Vercel Express application and bounded post-response work.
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

No tracked files were moved, renamed or deleted. Sensitive backup files and local rehearsal tools are ignored and are excluded from this source change inventory.
