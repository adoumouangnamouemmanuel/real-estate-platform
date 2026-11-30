# Lumavok Real State deployment and recovery

The selected hosted production target uses [Vercel Hobby and Supabase](VERCEL_SUPABASE_DEPLOYMENT.md). Follow that runbook for the supplied production projects and consult the [reconciliation report](PRODUCTION_RECONCILIATION_REPORT.md) for database changes already applied. The Docker instructions below remain an alternative self-hosted deployment.

Lumavok is the company. This runbook prepares deployment tooling; it does not represent a live release. Use Node 24 LTS and Docker Compose v2. Production SMTP, domains, DNS, TLS reachability, operator ownership, and external backup retention must be configured before release.

## Configuration and release

1. Copy `infrastructure/.env.example` to the ignored `infrastructure/.env`. Generate independent random secrets and URL-safe database passwords. Keep the 64-character hexadecimal mail key backed up securely: losing it makes queued mail unreadable. Never commit filled environment files.
2. Review `infrastructure/compose.yml`. Only Caddy publishes ports. API storage and PostgreSQL use persistent volumes. The application role has CRUD privileges, but no schema changes or audit mutation privileges. Only the migration role performs DDL.
3. Set `PROXY_IP` and `PROXY_SUBNET` together if the default network conflicts locally. The API trusts that exact proxy address for client IPs; direct requests cannot choose arbitrary forwarded addresses. Do not expose the API port or broaden proxy trust.
4. On a Linux Docker host, run `sh infrastructure/scripts/release.sh REVIEWED_IMAGE_TAG infrastructure/.env`. The script builds first, pauses API writers, takes a matching database/media snapshot, verifies restoration in a disposable database, deploys forward migrations, seeds lookup data, grants runtime privileges, and waits for health checks. An error leaves maintenance in place for operator investigation.
5. Bootstrap the first administrator explicitly with the migration image: `docker compose --env-file infrastructure/.env -f infrastructure/compose.yml run --rm -e ADMIN_BOOTSTRAP=true -e ADMIN_EMAIL -e ADMIN_PASSWORD migrate npm run admin:create`. Export a unique email and a password of at least 16 characters beforehand; unset the password afterward. Existing user accounts are not silently promoted.
6. Check public browsing, signup, approval, image publication, WhatsApp recipient, viewing receipt and management, password reset, and administrative withdrawal with synthetic accounts. Confirm mail delivery to the actual provider, readiness monitoring, and operational report handling before admitting users.

The manual GitHub release workflows validate and package tooling and build images. They do not connect to a server, publish images, or deploy. Configure a protected release environment separately when live deployment is authorized.

## Migrations and existing data

Never run `db push`, `migrate reset`, or `docker compose down -v` against a populated environment. The original migration is preserved; the launch foundation is a transactional forward migration. Test it against a restored copy of the actual database before production. PostgreSQL enum, column, constraint, and index changes may lock tables: plan a maintenance window proportional to the actual dataset.

Existing provider approvals are retained for compatibility; new signup profiles are pending. Existing notification types, messages, and read state are preserved, with a synchronization trigger for legacy readers. Legacy bcrypt refresh hashes are revoked, requiring sign-in after upgrade. Password hashes remain compatible. Unknown property currencies and rental periods are not guessed: review and complete those listings before publication. Existing media may remain linked to its original listing; new uploads must have an owner.

Production seeds populate cities, districts, amenities, and category eligibility only. Synthetic demonstration accounts/properties require explicit non-production `SEED_DEMO=true` and `DEMO_PASSWORD`; they are rejected in production. Review the starter city/district catalog for the chosen pilot geography.

## Backup and restore

Pause every application writer before `sh infrastructure/scripts/backup.sh NEW_PREFIX`. Keep the resulting `.dump`, `.media.tar.gz`, `.counts`, and `.media.sha256` together. The release script pauses the API automatically. Copy encrypted backups off the host using your operations platform and define retention and access controls.

Run `sh infrastructure/scripts/restore-test.sh PREFIX.dump PREFIX.media.tar.gz`. It creates a fresh PostgreSQL 16 container, restores the dump, compares every table's row count and every media checksum, and removes only its own temporary resources. It never restores over an existing database. A successful disposable restore proves artifact consistency, not application compatibility with an older release.

Recovery onto a replacement host requires separately provisioned empty database/media volumes, restored artifacts, the matching application revision and secrets, runtime grants, and smoke checks before routing traffic. Preserve the failed host and backups for investigation.

## Rollback and operations

Keep the previous image revision available. Roll back application images only after confirming compatibility with the migrated schema. Do not automatically reverse schema changes or replay a backup over new user data. Prefer a forward fix; a full restore requires a declared recovery point and explicit acceptance of writes lost after that point.

Monitor `/api/health` for process availability and `/api/ready` for database/configuration/outbox health. Worker retries are leased and bounded; exhausted or stalled mail causes readiness failure. Alert on readiness failures, repeated delivery errors, disk usage, certificate failures, and backup age. Logs contain route templates/request IDs rather than token-bearing query URLs. Configure host-level monitoring and a named responder before launch. Never log SMTP credentials, recovery links, cookies, or request bodies.

Physical low-end Android testing, production field-network measurements, real SMTP deliverability, server provisioning, alert routing, off-host backup replication, and a production rehearsal remain operator release gates.

Local desktop and mobile Chromium pass a synthetic constrained-network check; see the implementation report for its provisional budget and limits. The web shell restores sessions through the API host; do not broaden refresh cookies to unrelated hosts or infer authorization from proxy cookie presence.
