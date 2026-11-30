# Lumavok Real State — Product Overview and Development Status

Updated: 30 November 2026.

## Identity and purpose

**Lumavok** is the company. **Lumavok Real State** is its property discovery and listing-management project, originally described as ByTe. It connects people seeking property with developers and agents in African real estate markets, bringing listings, provider profiles, direct contact, and viewing-request management into a shared platform.

The initial product helps people discover and assess available properties and helps providers present and manage portfolios. It does not process property purchases, escrow, contracts, mortgages, or ownership transfers. Verification indicators do not guarantee legal title, inspection quality, or transaction safety.

## Users and product journey

Property seekers browse without an account, filter listings, inspect prices and disclosed fees, explore provider profiles, contact consenting providers through WhatsApp, and request viewings. Accounts enable persistent saved properties. A viewing request expresses interest in a proposed time; it is not an automatically reserved slot.

Providers register a business/profile and contact details, accept contact consent, and await administrative approval. They can prepare drafts before approval. Approved providers publish complete listings, maintain their portfolios, and manage viewing requests and notifications through the dashboard. The current account model covers developers and real estate agents under the provider role; there is no separate agency tenancy model.

Lumavok operators use a separate administrator console for provider approval, verification indicators, suspension, listing withdrawal, reports, and audit history. Sensitive verification evidence should be reviewed through an approved private operational process; this repository does not provide an evidence-document vault.

## Implemented in application code

| Area | Current behavior |
| --- | --- |
| Discovery | A compact search-first header, swipeable listing collections, API-backed city/neighborhood suggestions, URL-based filters, expanded photo galleries, mobile contact actions, related listings, and provider profiles. Shared visibility rules exclude drafts, withdrawn/deleted listings, unapproved providers, disabled accounts, and listings without a known currency. |
| Accounts | Registration/login, explicit roles, access tokens, single-use refresh rotation, revocation, account suspension checks, password recovery with expiring hashed tokens and SMTP delivery through an encrypted retryable outbox. |
| Saved properties | Authenticated, account-backed membership with idempotent save/remove operations, optimistic updates, and error handling. |
| Provider onboarding | Transactional account/profile creation, required business/city/contact consent, pending approval, and restrictions on publication until approved. |
| Listing management | Incomplete drafts, owner-only edits and previews, catalog-backed locations/amenities, image upload/reorder/detach, explicit currency/rental period/fee disclosure, publication validation, status changes, and soft deletion. |
| Media | Owner-recorded uploads, decoded image validation, limits, WebP conversion, server-controlled keys, attachment checks, orphan cleanup, persistent deployment volume, and backup/restore tooling. |
| Contact | Provider-specific WhatsApp links from validated consenting contact details, property context, and a fallback link. No conversation or sale is inferred from a click. |
| Viewings | Guest requests with consent and idempotency, future-date validation, correct provider routing, atomic history/notification/mail intent, provider state management, and expiring email management links for cancellation/rescheduling. |
| Provider operations | Dashboard totals and bounded previews, paginated appointment/inbox operations, notifications, and operational analytics derived from stored records. |
| Localization | French/English public pages, authentication, forms/validation, provider and administrator dashboards, system feedback, metadata, dates and number formatting; persistent cookie-backed language with isolated server rendering. Authored content retains its original language. |
| Moderation | Anonymous reporting and a responsive administrator workspace with live counts, searchable/paged provider/listing review, protected private inspection, record-specific confirmation/reason dialogs, suspension and withdrawal, verification reviewer/date, and transactional audit records. |
| Delivery tooling | Docker images, Compose services, HTTPS proxy configuration, separate runtime/migration database roles, readiness checks, redacted logs, forward migrations, lookup seeding, snapshot/restore checks, and CI gates. Vercel/Supabase production deployments are configured; operational acceptance remains separate. |

## Partial capabilities and release conditions

- Verification has an operator-controlled badge and audit trail, but document collection, formal evidence standards, appeals, and ongoing review remain operational work.
- Reviews and ratings have existing display/data foundations; a complete eligibility-controlled review submission and dispute lifecycle is not implemented.
- Analytics describe stored portfolio, appointment, and notification activity. Comprehensive real visitor/contact attribution and commercial conversion measurement remain incomplete.
- Account display names, photos, provider logos and business/contact information can be edited through authenticated account/profile screens. Business-name changes require renewed approval and preserve listings. Credential changes, advanced notification preferences, and broader self-service settings remain outside this editor. Property creation supports Burkina-first country/location guidance, custom places and richer optional specifications; see [profile media and pilot listings](PROFILE_MEDIA_AND_PILOT_LISTINGS.md).
- Responsive layouts and automated test infrastructure exist. Physical lower-end Android usability, constrained-network budgets, actual SMTP deliverability, production monitoring/alert routing, off-host backup retention, and a server release rehearsal remain release conditions.
- The frontend and API are deployed to Vercel Hobby, with Supabase database and image uploads. SMTP and retry scheduling remain unconfigured, so recovery and guest viewing requests are disabled in production. Provider-flow acceptance testing and operational monitoring/backup ownership remain release work.

## Planned enhancements

The [implementation roadmap](IMPLEMENTATION_ROADMAP.md) separates launch gates from later work. Later enhancements include availability freshness/reminders, low-bandwidth resilience, better discovery/comparison and public metadata, qualified-interest analytics, richer provider operations and trust workflows, and evidence-led geographic expansion.

Subscriptions and promoted listings are future commercial features. AI recommendations, market insights, and inspection partnerships are exploratory and depend on reliable data, partners, and validated demand. Native mobile apps, offline synchronization, in-app negotiation, and property transaction processing are not claimed as current capabilities.

## Architecture and data

The web application uses Next.js/React/TypeScript, Tailwind, TanStack Query, Zustand, and a shared Axios service layer. The API uses Express/TypeScript, Zod validation, and Prisma/PostgreSQL. Production tooling uses Node 24 LTS, PostgreSQL 16, Caddy, persistent media, and SMTP.

Forward migrations preserve existing records and legacy notification read state. Unknown historical currencies are not invented. New provider profiles require review; legacy approvals are retained for compatibility. Production seeds create lookup catalogs only; demo accounts and listings require explicit non-production opt-in.

See [schema](../database/full-database-design/schema.prisma), [API registration](../backend/src/app.ts), [integration baseline](API_INTEGRATION_BASELINE.md), and [deployment runbook](DEPLOYMENT.md). Older ByTe technical documents describe historical assumptions and must be reconciled against current code.

## Reusable description

Lumavok Real State is Lumavok's digital property discovery and provider-management platform for African real estate markets. It brings together public listings, provider profiles, saved properties, direct WhatsApp contact, guest viewing requests, and tools for managing portfolios and appointments. Its codebase includes provider approval, reporting, moderation, secure recovery and media handling, and deployment/recovery tooling. Live deployment and operational validation remain separate release steps; monetization, advanced trust workflows, and AI-assisted discovery remain future work.
