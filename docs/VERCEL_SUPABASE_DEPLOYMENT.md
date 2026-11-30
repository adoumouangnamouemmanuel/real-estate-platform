# Lumavok Real State — Vercel and Supabase release

Lumavok is the company. This is the production target-specific runbook for `apparts` (web), `realstate-platform-api` (API), and Supabase project `haxzufwizwqfrqzzzmsa`.

## Release state and boundaries

The supplied web and API endpoints returned HTTP 500 during initial inspection on 30 November 2026. Both projects were subsequently configured, deployed and promoted through the authenticated Vercel CLI. Public API health/readiness, the web-host proxy, administrator sign-in/portfolio, refresh rotation, logout and mobile login checks passed at that checkpoint. The release branch has since been pushed as [PR #48](https://github.com/adoumouangnamouemmanuel/real-estate-platform/pull/48), with all applicable CI jobs and both Vercel preview builds passing. See the [production reconciliation report](PRODUCTION_RECONCILIATION_REPORT.md) for the historical checkpoint and Git release procedure.

Keep the administrator using `emmanuel.ouangnamou@gmail.com` separate from property providers. ADMIN does not inherit provider permissions. The administrator console exposes its owned records for inspection. When the optional demo workflow below is applied, the nine preserved listings move to the requested pending developer and the administrator's own portfolio becomes empty. Provider publication/editing remains a separate permission boundary. Existing currencies, rental periods, contacts, verification claims and fees must be reviewed; missing values are not invented to make listings public.

## Migration reconciliation

For the subsequent avatar/logo and country-aware editor release, follow [profile media and pilot-listing migration safety](PROFILE_MEDIA_AND_PILOT_LISTINGS.md#migration-verification-and-release). Its additive migration must precede the new app deployments. Rehearse it on an isolated restore, preserve existing account/listing/media rows and ledger checksums, then run the idempotent location seed. Do not rerun the historical reconciliation or reset the database for this upgrade.

The database already had the initial migration, two successful August migrations, and three rolled-back attempts. The original August SQL files are absent from Git; do not fabricate replacement files or edit those ledger checksums. The inspected structural snapshot is retained in `backend/test/fixtures/supabase-august.prisma` for regression tests; it contains schema metadata, not user records or database credentials.

`database/full-database-design/reconciliation/supabase-launch.sql` is an alternate forward path for this exact inspected schema. It retains existing objects/data and backfills the new `is_read` column from the authoritative live notification status, including ARCHIVED. This differs deliberately from the fresh-install migration, where legacy `is_read` is authoritative.

The guarded operator command `npm run db:reconcile-supabase` defaults to dry-run. It requires explicit project identity, an approved backup and SHA-256, matching runtime/admin connection targets, the original migration checksum, no unresolved failed migration, and exact schema preflight. With `RECONCILE_APPLY=true` and `--apply`, it applies only the necessary forward path, proves schema parity, uses Prisma resolve to record equivalent launch state, and deploys subsequent canonical migrations. Old migration rows remain intact. Never run the November migration directly over the August schema or reset production.

The additional Data API boundary migration enables RLS and revokes direct anon/authenticated access to server-owned application tables on Supabase. PostgreSQL without these Supabase roles keeps its existing access model. Prisma's database owner connection remains usable. A future custom runtime role needs deliberately scoped grants/policies; do not assume RLS can be disabled globally to fix permission errors.

## Vercel project setup

Use Node 24 for both projects. Set Root Directory to `backend` and `frontend` respectively. Enable inclusion of source files outside the backend root because Prisma schema/migrations and database workspace dependencies live in `database/full-database-design`.

The backend uses the Express export in `backend/index.mjs`, which imports the checked build output in `dist/app.js`; the persistent listener/interval entry remains `src/server.ts`. Vercel's second TypeScript compiler rejected Helmet's dual-module declarations even though the normal TypeScript build passed. Serving the compiled ESM output avoids that conflicting compilation without skipping application type checking. `npm run typecheck` builds the API and checks the JavaScript entry against its generated declarations.

Both Vercel configurations explicitly use `npm ci --include=dev`: TypeScript and other build tools must be installed even with NODE_ENV=production. `backend/vercel.json` runs `npm run vercel-build`, pins the region near the Ireland database, bounds function duration, and schedules daily protected maintenance. Do not run production migrations as a build step: a preview build must never mutate production.

Keep the root `.vercelignore` in place. The native CLI dry run included Git-ignored environment files and local backups until explicit Vercel exclusions were added. Before any CLI upload, run a non-uploading dry run from the repository root with the intended project ID and inspect every source path. The two release manifests were verified to exclude credentials, private backups and local tooling while retaining the shared Prisma schema. A Git ignore rule alone was insufficient in this CLI workflow.

### Backend production environment

| Variable                          | Value or source                                                                                           |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| DATABASE_URL                      | Supabase transaction pooler (6543), with `pgbouncer=true`; use a deliberately bounded connection limit.   |
| DIRECT_URL                        | Supabase session pooler (5432) for migration/operator work. Keep it server-only.                          |
| JWT_SECRET / REFRESH_TOKEN_SECRET | Independent random secrets; preserve deliberately or rotate with an explicit session invalidation plan.   |
| CORS_ORIGIN / PUBLIC_WEB_URL      | `https://apparts.lumavok.com`                                                                             |
| PUBLIC_API_URL                    | `https://realstate-platform-api.vercel.app`                                                               |
| STORAGE_DRIVER                    | `supabase`                                                                                                |
| SUPABASE_URL                      | `https://haxzufwizwqfrqzzzmsa.supabase.co`                                                                |
| SUPABASE_SERVICE_ROLE_KEY         | Server-only service_role key from the project's API Keys settings. Never NEXT_PUBLIC.                     |
| SUPABASE_STORAGE_BUCKET           | `uploads`                                                                                                 |
| MAX_UPLOAD_MB                     | `3`                                                                                                       |
| MAIL_ENABLED                      | `false` until SMTP and retry scheduling are configured.                                                   |
| MAIL_RETRY_SCHEDULER              | `none` while mail is disabled; `external` after frequent protected scheduling is configured.              |
| API_PROXY_SECRET                  | Same independent random secret of at least 32 characters in the frontend server environment.              |
| CRON_SECRET                       | Independent random secret of at least 32 characters; Vercel sends it as a Bearer token to the cron route. |

SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_SECURE, MAIL_FROM and a 64-hexadecimal-character MAIL_ENCRYPTION_KEY become required when enabling mail. Keep ADMIN_PASSWORD only in the local operator environment for bootstrap/reset; it is not needed by the deployed application and must not be added to frontend or logs.

### Frontend production environment

Use the values in `frontend/.env.example`:

- `NEXT_PUBLIC_API_URL=https://apparts.lumavok.com/api/v1`
- `API_PROXY_ORIGIN=https://realstate-platform-api.vercel.app`
- `API_PROXY_SECRET` matching the backend, server-only.
- `NEXT_PUBLIC_SUPABASE_URL=https://haxzufwizwqfrqzzzmsa.supabase.co`
- `NEXT_PUBLIC_UPLOAD_MAX_MB=3`

The two supplied hosts belong to different sites. Direct browser refresh-cookie calls between them would conflict with the strict cookie policy. The frontend `/api/v1/*` route proxies only the fixed configured API origin, forwards only the refresh cookie, and returns its HttpOnly Set-Cookie on the web host. It forwards allowed request headers and binds client addressing to a short-lived HMAC proof, preventing arbitrary client IP headers from bypassing rate limits. Internal maintenance is not proxied.

## Release API additions

All paths below are direct API paths. The web proxy exposes only `/api/v1/*`. No endpoint accepts a request body.

| Method/path                     | Authorization and parameters                                                         | Response and errors                                                                                                                                       | Side effects                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| GET `/api/v1/capabilities`      | Public; no query parameters                                                          | Standard success envelope containing `viewingRequests`, `passwordRecovery` booleans and `maxUploadBytes` number                                           | None; describes configured availability, not verified SMTP receipt                                |
| GET `/api/v1/admin/portfolio`   | Bearer access token, ADMIN only; `page` integer >=1, `pageSize` 1–100, defaults 1/12 | Standard success envelope containing `items`, `total`, `page`, `pageSize`, `totalPages`; 400 invalid paging, 401 missing/invalid identity, 403 wrong role | None; reads only listings owned by the authenticated administrator's profile, including drafts    |
| GET `/api/internal/maintenance` | Exact Bearer CRON_SECRET; no query parameters                                        | `{"status":"processed"}`; 401 missing/wrong secret; standard server error on storage/database failure                                                     | Attempts one pending mail delivery and reclaims at most one unattached upload older than 24 hours |

These additions have no dedicated HTTP rate limiter. Portfolio access requires authentication and bounded paging; protect the maintenance secret and schedule bounded invocations. Storage operations time out, mail deliveries use leases, and public capability responses contain no credentials. Existing authentication/upload route limits still apply through the proxy with signed client addressing.

## Storage

The existing public `uploads` bucket was empty at inspection; eight legacy photo references pointed to Cloudinary. All eight saved URLs returned HTTP 404 on 30 November 2026; the seed generates placeholder Cloudinary URLs. The bundled-photo workflow below provides explicitly illustrative replacements for demo testing. It does not recover original property photographs. New user uploads are decoded, bounded and converted to WebP on the backend, then stored in Supabase with owner metadata. Public read URLs are used for property photographs; private identity/verification documents do not belong in this bucket.

The bucket was configured and verified through the Storage API on 30 November 2026 with a 3 MB file limit and `image/webp` MIME restriction. A subsequent synthetic upload/read/checksum/delete passed. Retain these settings and deny anonymous writes. The backend uses its server key; database credentials are not storage API credentials. Do not modify `storage.objects` directly to create/delete files.

The 3 MB app limit leaves headroom below Vercel Hobby's default 4.5 MB request limit. Larger uploads require a separately designed direct signed-upload/validation workflow; the prior 10 MB local limit is not promised on this hosting target.

## Email and scheduling

With mail disabled, core readiness and sign-in can work, while capabilities explicitly disable new viewing requests and password recovery returns an unavailable error. No fake delivery is claimed. Existing email-backed flows must not be described as operational until configured and tested.

Vercel's daily Hobby cron is suitable for small maintenance batches, not timely retries of 30-minute recovery links. The Express Vercel entry registers one bounded post-response mail attempt with `waitUntil`; persisted failures still need a frequent external scheduler. Prepare Supabase Cron/pg_net or another trusted scheduler to GET the direct API `/api/internal/maintenance` with `Authorization: Bearer <CRON_SECRET>` every minute before setting `MAIL_ENABLED=true` and `MAIL_RETRY_SCHEDULER=external`. Store scheduler secrets in its private vault, not committed SQL or URLs. The handler processes bounded batches, leases deliveries and checks the token in constant time. Monitor backlog/readiness and expired/repeated failures.

## Account reset and rollback

### Optional demo provider and bundled photographs

The repository's original mock photography references were Unsplash URLs, not checked-in image binaries. The bundled `frontend/public/demo/property-photos/` assets now contain the 18 reviewed WebP photographs and a manifest recording their source URLs, categories, dimensions and checksums. They deploy as frontend static assets; real provider uploads continue to use Supabase. These photos illustrate categories and do not depict the listed addresses. Cards, galleries and the editor label demo media explicitly.

`npm run admin:prepare-demo-portfolio` is a separate, operator-only workflow. Set the commented local variables in `backend/.env.example` using ignored `backend/.env`. It checks the project identity, approved backup SHA-256, local asset checksums and every deployed image before allowing changes. Default mode is dry-run; applying requires both `DEMO_PORTFOLIO_APPLY=true` and `--apply`.

The transaction preserves the administrator and all listing content, transfers the explicitly counted portfolio to a PROPERTY_DEVELOPER identity, assigns two category-matched photographs per record, retains existing media IDs and creates only the missing media rows. It refuses to overwrite real uploads or replace an administrator/disabled identity. The provider remains PENDING, unverified and without contact consent. Repeat runs reuse identities/media and invalidate old provider sessions. Credentials are local operator inputs, never committed defaults or Vercel variables. A known/shared test password must be replaced before approving the account for real publication.

This workflow does not infer missing currency, prices, contact details or consent. Review those separately. Reverting ownership/photo changes requires a reviewed restoration of the pre-transfer backup; changing the Git version does not undo database writes.

### Original account reset

`npm run admin:reset-pilot` defaults to dry-run. Applying requires `PILOT_RESET=true`, `--apply`, project identity, a non-empty reviewed backup, and exact expected user/property counts. The transaction locks relevant tables, resets or creates the specified administrator, invalidates its old sessions, transfers listing ownership before removing other users, clears account-linked favorites/ratings and recomputes counts, and proves every listing's retained content and media count. A failure rolls back all account changes. The operation is operator-only and has no HTTP endpoint.

The approved backup is in the ignored `infrastructure/backups/` directory and contains sensitive account records/password hashes. Keep access restricted, do not commit it, and establish encrypted off-host retention before a real release. Restore was rehearsed in a disposable local PostgreSQL instance. Reverting account removal requires restoring reviewed backup data; re-running a SQL down migration is not a substitute. No untested automatic rollback over new writes is provided.

## User acceptance checklist

1. Deploy the backend with the prepared environment and verify `/api/health`, `/api/ready`, and `/api/v1/capabilities`.
2. Deploy the frontend after setting build-time public variables. Verify sign-in through the web-host proxy, HttpOnly/Secure/Strict refresh cookie, reload, and logout. Inspect that no server key appears in browser requests or assets.
3. Sign in as the administrator using its local configured password. Confirm nine preserved records under their current owner. After the demo workflow, use the demo provider's dashboard to inspect nine records and 18 illustrative media rows; the administrator remains accessible and owns zero listings.
4. Confirm missing currency/contact/approval details do not silently become public advertisements. ADMIN must still be denied provider endpoints.
5. For provider-flow testing, register a separate synthetic provider through the normal onboarding flow, approve it explicitly, upload a small image, and publish a complete listing with truthful currency, fees and contact consent.
6. Check a real Supabase image survives reload; cross-owner attachment/deletion must fail. Check oversized images fail clearly.
7. While mail is disabled, viewing requests and password recovery must show unavailability rather than success. After SMTP/scheduler configuration, separately verify actual receipt, single-use recovery, management links and retries.
8. Verify public browsing, mobile layout, reports, operator withdrawal and audit history. Record Vercel invocation logs for any remaining 500 without copying secrets.

Official references: [Express on Vercel](https://vercel.com/docs/frameworks/backend/express), [function limits](https://vercel.com/docs/functions/limitations), [Hobby cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing), [waitUntil](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package), [Supabase Prisma connections](https://supabase.com/docs/guides/database/prisma), [storage access controls](https://supabase.com/docs/guides/storage/security/access-control).
