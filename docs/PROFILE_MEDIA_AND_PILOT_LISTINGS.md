# Profile media and country-aware property creation

Lumavok is the company. This reference covers the account-media and listing-editor upgrade for Lumavok Real State, with Burkina Faso as the pilot default.

## Account photos and company logos

Signed-in accounts can upload a personal photo. Property providers can also upload a company logo, which appears on their public profile and listing contact cards. These are separate images. Initials remain the fallback.

The mobile-friendly preview lets users position and zoom a personal photo before confirming. Logos are fitted inside the frame without cropping their contents. The browser prepares a 512-pixel image before sending it, reducing mobile upload size. Source files must be JPEG, PNG or WebP, at most 20 MB and 25 megapixels. The API separately enforces its configured request limit, decodes actual content, accepts only a single JPEG/PNG/WebP frame, strips source metadata and stores WebP through the existing Supabase storage adapter. Production retains its existing server-only service-role key; no new environment variable or client key is needed.

Previewing and cancelling do not write to the server. Uploads/removals save immediately, with progress, error/retry feedback and a removal confirmation. Text edits must be saved or discarded first, preventing an image-driven profile revision from invalidating an unsaved business edit. A successful image operation refreshes account identity and the profile revision.

### API

All routes require a bearer session and retain the existing origin, disabled-account and suspension checks. Responses use the existing success/error envelope and no-store policy.

| Method and path | Input | Result and side effects |
| --- | --- | --- |
| POST `/api/v1/account/images/:kind` | `kind` is `avatar` or `logo`; multipart `file` only | 201 with the updated private account/profile DTO. The server derives ownership. Non-providers cannot upload logos. No arbitrary storage URL, owner, role or image identifier is accepted. |
| DELETE `/api/v1/account/images/:kind` | Same kind; no storage identifier | 200 with the updated private account/profile DTO and the image association removed. |
| GET `/api/v1/account/profile` | Existing authenticated read | Adds optional `user.avatarUrl` and `provider.logoUrl`. Auth login/refresh also return the account's optional avatar URL. |

Image writes share a 15-per-10-minute IP limit. Invalid kinds/content/metadata return 400, missing authentication 401, denied roles 403, oversized requests 413, rate limits 429, and unavailable storage 503. Unexpected failures retain the existing generic 500 response.

Image association and audit records are committed transactionally. Upload and account rows are locked during attachment; text/profile changes use the same account lock ordering. Failed attachment rolls back the new image. Superseded files are deleted when unreferenced; failed cleanup retains metadata for a later maintenance retry. Generic upload deletion and orphan cleanup now protect user avatars, company logos, existing cover images and listing media. Public storage objects can remain in intermediary caches until their cache lifetime expires after removal.

## Property creation

The editor uses the API location catalog instead of a separate hardcoded Ghana list. New listings start with Burkina Faso and XOF. Choosing Ghana suggests Ghanaian cities and sets GHS; Cameroon supplies the XAF default. The currency selector and new API writes accept only XOF, XAF and GHS. An explicit currency selection can override the country default within these three currencies; no currency conversion is performed.

The curated starter catalog has 24 cities and 30 neighborhoods. Burkina suggestions include Ouagadougou, Bobo-Dioulasso and eleven additional cities, with expanded Ouagadougou neighborhoods. It is a starter catalog rather than an exhaustive address register. Catalog sources include [Burkina Faso's education resource on principal cities](https://fasoeducation.bf/cours_esu/primaire/cm2/geographie/carte_burkina_faso_principales_villes/co/grain_villes_moyennes.html), [the national urban profile](https://sisa.bf/wp-content/uploads/2020/10/bf-sap-profil_urbain_ouaga-vf-3.pdf), [Ghana's metropolitan directory](https://imccod.gov.gh/metropolitans/), and [Yaoundé City Council](https://yaounde.cm/). Existing seed locations remain in place.

City and neighborhood suggestions are optional. Users can type a city, sector, neighborhood or village that is absent from the catalog, add a region/province, and give useful public directions. Custom entries are stored on that listing and do not expand the global catalog. Known cities keep normalized relationships; contradictory known city/country combinations are rejected. Changing country clears dependent location fields and updates the default currency. Failed suggestions offer retry while preserving free entry. Custom locations participate in public keyword/city search and private portfolio search.

The form has a readiness guide and section navigation, readable single-column section cards, mobile-friendly controls, draft autosave and unsaved-link protection. The compact mobile action bar keeps Publish and readiness reachable, with secondary actions in the listing-actions menu. Existing publication and provider-approval rules remain enforced on the server.

Descriptions allow up to 10,000 characters. Bedroom/bathroom inputs no longer stop at ten; optional measurements can be cleared using explicit null values. The details section adds optional furnishing/condition, living rooms, kitchens, floor information, water/electricity, road access, document notes, availability and rental/deposit terms. Category and listing type determine which built-in fields are shown. Up to 12 custom label/value specifications cover facts beyond the built-in fields. Each label is limited to 80 characters and each value to 500. Incomplete custom rows can remain in a draft but must be completed or removed before publication. These specifications persist and appear on the public property page; authored text is not automatically translated. Document statements are not ownership verification.

### Listing contract additions

Existing owner-only draft/create/PATCH routes accept optional `countryCode` (`BF`, `GH`, `CM`) and `details`. `region` now persists. City/district remain bounded text inputs; unknown names no longer produce a catalog-membership error. The details object is strictly validated and replaces the stored details object when supplied. Omitting it preserves existing details; `{}` clears them. Unknown detail keys, unsupported currencies, invalid dates, excessive lengths/counts and out-of-range values return 400. Ownership and publication checks remain unchanged.

Optional `bedrooms`, `bathrooms`, `carSpaces`, `yearBuilt`, `landSizeSqm` and `buildingSizeSqm` accept explicit null to remove a value; omission leaves it unchanged. Public DTOs continue omitting unavailable numeric values. Existing currencies are not rewritten by the migration; editing or publishing with a new currency requires an explicit supported choice.

## Migration, verification and release

`20261130160000_profile_media_country_details` is an additive transaction: it adds a nullable user avatar reference, nullable country classification on catalog cities, and nullable property country/custom-place/region/JSON-details columns. It classifies only named, known existing cities and their listings. It does not delete accounts/listings/media, reassign ownership, alter prices/currencies or rewrite migration history. PostgreSQL requires brief table locks for the column additions; the country backfill updates known linked rows. Country/city seeds are idempotent and non-destructive.

Before production deployment, save an approved local backup, restore it into an isolated database, apply the migration/seeds, prove schema parity and compare every existing record and historical migration checksum. Production backup contents include private account data and belong only in the Git-ignored backup directory. Apply the tested additive migration before deploying the new API/frontend; the previous apps tolerate the extra columns. Keep existing Supabase browser-role restrictions intact. Prefer a forward fix for post-release issues: older app versions cannot display newly introduced custom places/specifications, although leaving additive columns in place preserves them.

On 30 November 2026, the isolated restore rehearsal and production schema update passed. A fresh local backup preceded the production update. All original fields and records were preserved, including two accounts, eleven stored listings and nineteen media records, and historical migration entries/checksums remained unchanged. Schema parity passed; the location catalog contains 24 cities and 30 neighborhoods. This records the schema rollout, not completion of the subsequent application deployment.

Verification uses backend API/storage/migration regressions, frontend units/types/lint/build, and English/French browser journeys on desktop Chromium, Android Chrome and iPhone WebKit. New browser cases perform real uploads/canvas preparation, public logo reads, removals, and rich Burkina listing publication/search. Screenshots and Axe checks accompany the journeys. Physical-device acceptance and the user's actual company artwork remain manual; test imagery must not be assigned to production accounts.

No dependency, secret, or environment-variable changes are required. SMTP-dependent features remain disabled by the existing production configuration. Deployment verification should read existing profiles/listings and use a temporary storage probe without replacing users' actual images.

## Changed files

### Contact, session and mobile follow-up

WhatsApp contact messages now include a permanent public listing or provider link in both languages. Public pages expose canonical, Open Graph and Twitter metadata using the real listing cover or company logo where available. The frontend's optional `NEXT_PUBLIC_SITE_URL` defaults to the production domain; it should match the backend's existing `PUBLIC_WEB_URL`. Click-to-chat prefills text rather than attaching image files. WhatsApp determines whether and when it displays the supplied link's image preview; previously cached previews may take time to update.

Refresh failures caused by connection problems, server errors or rate limits no longer clear an existing client identity. Only definitive authentication rejection clears it, and stale refresh responses cannot overwrite a newer login or reverse a logout. Refresh rotation uses an origin-scoped Web Lock when supported, coordinating the HttpOnly cookie across tabs without persisting or broadcasting access tokens. Older browsers retain the existing within-tab coalescing fallback. Server token expiry, single-use refresh rotation and authorization remain unchanged. A failed initial restore offers a localized retry instead of treating network failure as proof that the visitor is logged out.

The auth-page photographic panel and home-page photographic category collection are visible on mobile again. The home collection scrolls horizontally within the page. These are existing illustrative assets, not new property photography.


### Follow-up file inventory

| File | Purpose |
| --- | --- |
| backend/src/modules/developers/developer.service.ts | Include canonical property/provider references in contact messages. |
| backend/test/listings.integration.test.ts | Regression coverage for session, contact or mobile behavior. |
| docs/PROFILE_MEDIA_AND_PILOT_LISTINGS.md | Document contact previews, session behavior and mobile restoration. |
| frontend/.env.example | Optional public website origin for canonical links. |
| frontend/app/(public)/developers/[slug]/page.tsx | Canonical links and real-image social preview metadata. |
| frontend/app/(public)/page.tsx | Restore mobile photography using existing assets. |
| frontend/app/(public)/properties/[slug]/page.tsx | Canonical links and real-image social preview metadata. |
| frontend/components/auth/AuthCard.tsx | Restore mobile photography using existing assets. |
| frontend/components/auth/RequireAuth.test.tsx | Regression coverage for session, contact or mobile behavior. |
| frontend/components/auth/RequireAuth.tsx | Session refresh coordination, stale-response protection and recoverable restoration. |
| frontend/constants/config.ts | Optional public website origin for canonical links. |
| frontend/e2e/session-contact-mobile.spec.ts | Regression coverage for session, contact or mobile behavior. |
| frontend/hooks/useAuthBootstrap.ts | Session refresh coordination, stale-response protection and recoverable restoration. |
| frontend/lib/api.test.ts | Regression coverage for session, contact or mobile behavior. |
| frontend/lib/api.ts | Session refresh coordination, stale-response protection and recoverable restoration. |
| frontend/lib/socialMetadata.test.ts | Regression coverage for session, contact or mobile behavior. |
| frontend/lib/socialMetadata.ts | Canonical links and real-image social preview metadata. |
| frontend/public/locales/en/ui.json | Localized session restore and retry feedback. |
| frontend/public/locales/fr/ui.json | Localized session restore and retry feedback. |
| frontend/store/authStore.ts | Session refresh coordination, stale-response protection and recoverable restoration. |
| frontend/test/integration/session-lifecycle.test.tsx | Exercise bootstrap through the real refresh service and store, with HTTP responses mocked at the transport. |

The logout endpoint currently revokes all sessions for the account. Verification must not call logout on a shared operator/demo account; local release helpers have been corrected accordingly. Use an isolated verification account where possible. No production records or authentication schema are changed by this follow-up.

## Original profile-media and pilot-editor file inventory

The inventory below records the original profile-media and pilot-editor implementation; no tracked files were moved or deleted.

| State | File | Purpose |
| --- | --- | --- |
| Created | backend/src/modules/account/account.media.service.ts | Validated media storage, attachment ownership and cleanup. |
| Created | backend/src/modules/uploads/upload.middleware.ts | Validated media storage, attachment ownership and cleanup. |
| Created | backend/test/pilot-listings.integration.test.ts | Regression coverage for the changed behavior. |
| Created | database/full-database-design/migrations/20261130160000_profile_media_country_details/migration.sql | Additive avatar, country and rich-listing persistence. |
| Created | docs/PROFILE_MEDIA_AND_PILOT_LISTINGS.md | Current behavior, contracts and release guidance. |
| Created | frontend/components/account/AccountImageUploader.test.tsx | Regression coverage for the changed behavior. |
| Created | frontend/components/account/AccountImageUploader.tsx | Personal photo/company logo controls and API integration. |
| Created | frontend/components/dashboard/listings/ListingDetailsSection.test.tsx | Regression coverage for the changed behavior. |
| Created | frontend/components/dashboard/listings/ListingDetailsSection.tsx | Optional structured and custom property specifications. |
| Created | frontend/components/dashboard/listings/ListingEditorGuide.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Created | frontend/components/property/PropertySpecifications.test.tsx | Regression coverage for the changed behavior. |
| Created | frontend/components/property/PropertySpecifications.tsx | Optional structured and custom property specifications. |
| Created | frontend/constants/countries.ts | Country-aware suggestions and precise custom locations. |
| Created | frontend/constants/propertyDetails.ts | Optional structured and custom property specifications. |
| Created | frontend/e2e/profile-media-pilot.spec.ts | Regression coverage for the changed behavior. |
| Created | frontend/hooks/useLocations.ts | Country-aware suggestions and precise custom locations. |
| Created | frontend/lib/profile-image.ts | Personal photo/company logo controls and API integration. |
| Created | frontend/lib/validation/property-details.ts | Optional structured and custom property specifications. |
| Modified | README.md | Current behavior, contracts and release guidance. |
| Modified | backend/package.json | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/app.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/modules/account/account.router.ts | Personal photo/company logo controls and API integration. |
| Modified | backend/src/modules/account/account.service.ts | Personal photo/company logo controls and API integration. |
| Modified | backend/src/modules/auth/auth.service.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/modules/listings/listing.schema.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/modules/listings/listing.service.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/modules/properties/property.service.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/src/modules/uploads/upload.router.ts | Validated media storage, attachment ownership and cleanup. |
| Modified | backend/src/modules/uploads/upload.service.ts | Validated media storage, attachment ownership and cleanup. |
| Modified | backend/src/utils/locale.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | backend/test/supabase-reconciliation.integration.test.ts | Regression coverage for the changed behavior. |
| Modified | backend/test/supabase-storage.integration.test.ts | Regression coverage for the changed behavior. |
| Modified | database/full-database-design/schema.prisma | Additive avatar, country and rich-listing persistence. |
| Modified | database/full-database-design/seeds/locations.seed.ts | Country-aware suggestions and precise custom locations. |
| Modified | docs/API_CONTRACT.md | Current behavior, contracts and release guidance. |
| Modified | docs/PREMIUM_PLATFORM_STANDARD.md | Current behavior, contracts and release guidance. |
| Modified | docs/PROJECT_OVERVIEW.md | Current behavior, contracts and release guidance. |
| Modified | docs/VERCEL_SUPABASE_DEPLOYMENT.md | Current behavior, contracts and release guidance. |
| Modified | frontend/app/globals.css | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/account/AccountProfileView.tsx | Personal photo/company logo controls and API integration. |
| Modified | frontend/components/auth/RegisterForm.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/components/auth/RegisterForm.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/DashboardUserMenu.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/listings/ListingBasicsSection.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/listings/ListingForm.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/listings/ListingLocationSection.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/components/dashboard/listings/ListingLocationSection.tsx | Country-aware suggestions and precise custom locations. |
| Modified | frontend/components/dashboard/listings/ListingMeasurementsSection.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/components/dashboard/listings/ListingMeasurementsSection.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/listings/ListingPricingSection.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/dashboard/listings/ListingPublishBar.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/developer/DeveloperAvatar.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/property/PropertyDetailView.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/components/property/PropertyLocation.tsx | Country-aware suggestions and precise custom locations. |
| Modified | frontend/components/search/FilterPanel.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/components/search/FilterPanel.tsx | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/constants/locations.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/e2e/auth-journey.spec.ts | Regression coverage for the changed behavior. |
| Modified | frontend/e2e/listing-editor.spec.ts | Regression coverage for the changed behavior. |
| Modified | frontend/lib/authSession.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/lib/validation/listing.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/public/locales/en/ui.json | Matching English/French copy. |
| Modified | frontend/public/locales/fr/ui.json | Matching English/French copy. |
| Modified | frontend/services/account.service.ts | Personal photo/company logo controls and API integration. |
| Modified | frontend/services/listing.service.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | frontend/services/location.service.ts | Country-aware suggestions and precise custom locations. |
| Modified | frontend/test/integration/listing-editor.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/test/integration/register-flow.test.tsx | Regression coverage for the changed behavior. |
| Modified | frontend/types/index.ts | Connect the richer pilot editor, media identity and accessible controls. |
| Modified | infrastructure/scripts/restore-test.sh | Wait for final PostgreSQL TCP readiness before restoring the isolated backup. |
