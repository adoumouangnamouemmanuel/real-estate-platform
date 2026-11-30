# Premium platform standard and account editing

Lumavok is the company; Lumavok Real State is the project. This reference describes the remaining public/account surface upgrade after the developer dashboard release in PR #55. It is intended for maintainers reviewing behavior, testing and release scope.

The subsequent [profile-media and pilot-listing upgrade](PROFILE_MEDIA_AND_PILOT_LISTINGS.md) adds photo/logo uploads and country-aware rich property creation; its contracts supersede the corresponding limits in this earlier release note.

## Implemented behavior

- Developer directory: responsive identity cards, consistent filter surfaces, real provider-city options, retry feedback and keyword fallback. Existing search/sort/pagination remain API backed.
- Public provider profile: clear business identity, available contact actions, real location text and paginated listings. Empty email links and unfinished map placeholders are removed. Listing counts use the provider total, rather than the current page size. Failed upstream requests reach the error boundary; only a missing provider becomes a 404.
- Favorites: consistent page hierarchy, useful empty states and a sign-in link that returns to saved properties. Favorites continue to use the existing account-backed API.
- Authentication: shared editorial desktop layout and compact mobile forms, French/English controls, visible field labels, validation, accessible password toggles and consistent input/button sizing. The photograph is illustrative and hidden on mobile.
- Shared controls: rounded menus, visible focus states, pointer cursors, comfortable touch controls and viewport-clamped dropdowns. Native selects progressively adopt the browser's customizable picker; unsupported browsers retain their native picker.
- Account editing: `/account` for signed-in account holders and `/profile` in the provider workspace. Display names, provider business/contact information and contact consent save through the real API. Loading, retry, validation, conflict, saving and success states are included. Unsaved changes prompt before intercepted internal links, discard actions and hard page exits.
- System pages and notification filters use the same spacing, borders and control conventions. French/English copy is stored in the existing locale catalogs; user-authored business text is not automatically translated.

## Data and authorization decisions

No migration, dependency or new environment variable is required. Existing profile columns are reused. The server derives ownership from the current session, rejects privileged fields, and records account/profile updates transactionally with audit events. Concurrent provider edits use an optimistic revision check.

Changing a business name requires renewed administrative review and clears verification. Listings are preserved and public visibility resumes after approval. Contact/bio edits preserve approval. Private account email and office address are not published through the provider DTO. The editor does not change email/password, upload avatars, grant approval or transfer listings.

See [API contract](API_CONTRACT.md#account-profile-additions) for payloads, bounds, side effects and error codes.

## Verification and release

Use the repository's frontend typecheck, lint, unit tests and production build, backend typechecks and integration tests, and `premium-surfaces.spec.ts` browser journeys. Browser tests require the disposable PostgreSQL/Mailpit setup described in [the API baseline](API_INTEGRATION_BASELINE.md). New API integration cases cover ownership, mass assignment, validation, concurrent/stale edits, rollback, consent, review and disabled/suspended access.

The premium browser journeys cover English/French profile saves, unsaved-change confirmation, public profiles, directory controls, saved properties and authentication surfaces, with layout checks, screenshots and WCAG Axe checks. Existing browser journeys remain regression gates for listings, appointments, administration and public discovery. Record actual test results in the PR; a passing local build does not establish production deployment.

Release the backend and frontend from the same reviewed Git commit. No production account or listing changes are required for deployment. After deployment, verify readiness, both Git SHA targets, login/profile reads, public pages and both languages without changing production business identity. The preceding Git release can be restored on both apps if rollback is necessary; account edits already saved are data and are not reversed by an application rollback.

## Remaining limits

Native picker appearance varies by browser/OS. Browser emulation does not replace physical-device acceptance. Browser-history back navigation is not intercepted by the unsaved-link guard. Advanced account settings, profile-image uploads and credential editing are not part of this release. SMTP-dependent viewing/recovery features remain disabled in the current production configuration.

## Changed files

No files are moved or deleted. The implementation reuses existing services, components and profile columns.

| State    | File                                                                   | Purpose                                                                        |
| -------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Created  | backend/src/modules/account/account.router.ts                          | Validated, authenticated account/profile editing.                              |
| Created  | backend/src/modules/account/account.schema.ts                          | Validated, authenticated account/profile editing.                              |
| Created  | backend/src/modules/account/account.service.ts                         | Validated, authenticated account/profile editing.                              |
| Created  | backend/test/account.integration.test.ts                               | Behavior and regression verification.                                          |
| Created  | docs/PREMIUM_PLATFORM_STANDARD.md                                      | Current behavior, contracts and release reference.                             |
| Created  | frontend/app/(dashboard)/profile/page.tsx                              | Connect the implemented profile route and consistent page conventions.         |
| Created  | frontend/app/(public)/account/page.tsx                                 | Validated, authenticated account/profile editing.                              |
| Created  | frontend/components/account/AccountProfileView.test.tsx                | Behavior and regression verification.                                          |
| Created  | frontend/components/account/AccountProfileView.tsx                     | Validated, authenticated account/profile editing.                              |
| Created  | frontend/e2e/premium-surfaces.spec.ts                                  | Behavior and regression verification.                                          |
| Created  | frontend/lib/validation/account.ts                                     | Validated, authenticated account/profile editing.                              |
| Created  | frontend/services/account.service.test.ts                              | Behavior and regression verification.                                          |
| Created  | frontend/services/account.service.ts                                   | Validated, authenticated account/profile editing.                              |
| Modified | README.md                                                              | Current behavior, contracts and release reference.                             |
| Modified | backend/package.json                                                   | Connect the implemented profile route and consistent page conventions.         |
| Modified | backend/src/app.ts                                                     | Connect the implemented profile route and consistent page conventions.         |
| Modified | backend/src/modules/developers/developer.controller.ts                 | Provider discovery, profile presentation and real location options.            |
| Modified | backend/src/modules/developers/developer.router.ts                     | Provider discovery, profile presentation and real location options.            |
| Modified | backend/src/modules/developers/developer.service.ts                    | Provider discovery, profile presentation and real location options.            |
| Modified | backend/src/utils/locale.ts                                            | Connect the implemented profile route and consistent page conventions.         |
| Modified | docs/API_CONTRACT.md                                                   | Current behavior, contracts and release reference.                             |
| Modified | docs/PROJECT_OVERVIEW.md                                               | Current behavior, contracts and release reference.                             |
| Modified | frontend/app/(public)/developers/[slug]/page.tsx                       | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/app/(public)/developers/page.tsx                              | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/app/(public)/forbidden/page.tsx                               | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/app/(public)/not-found.tsx                                    | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/app/(public)/unauthorized/page.tsx                            | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/app/globals.css                                               | Shared premium controls, surfaces, focus and touch behavior.                   |
| Modified | frontend/components/auth/AuthCard.tsx                                  | Responsive authentication presentation.                                        |
| Modified | frontend/components/auth/PasswordInput.tsx                             | Responsive authentication presentation.                                        |
| Modified | frontend/components/common/EmptyState.tsx                              | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/components/common/PageHeader.tsx                              | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/components/dashboard/DashboardMobileNav.test.tsx              | Behavior and regression verification.                                          |
| Modified | frontend/components/dashboard/DashboardSection.tsx                     | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/components/dashboard/DashboardSidebar.test.tsx                | Behavior and regression verification.                                          |
| Modified | frontend/components/dashboard/DashboardUserMenu.tsx                    | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/components/dashboard/home/QuickActions.test.tsx               | Behavior and regression verification.                                          |
| Modified | frontend/components/dashboard/notifications/NotificationsFilterBar.tsx | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/components/developer/DeveloperCard.tsx                        | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/components/developer/DeveloperCardSkeleton.tsx                | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/components/developer/DeveloperFilterPanel.tsx                 | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/components/developer/DeveloperProfileView.tsx                 | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/components/developer/DevelopersView.tsx                       | Provider discovery, profile presentation and real location options.            |
| Modified | frontend/components/property/SavedPropertiesView.test.tsx              | Behavior and regression verification.                                          |
| Modified | frontend/components/property/SavedPropertiesView.tsx                   | Account-backed shortlist presentation and session loading.                     |
| Modified | frontend/components/ui/button.tsx                                      | Shared premium controls, surfaces, focus and touch behavior.                   |
| Modified | frontend/components/ui/dropdown-menu.tsx                               | Shared premium controls, surfaces, focus and touch behavior.                   |
| Modified | frontend/components/ui/input.tsx                                       | Shared premium controls, surfaces, focus and touch behavior.                   |
| Modified | frontend/components/ui/sonner.tsx                                      | Shared premium controls, surfaces, focus and touch behavior.                   |
| Modified | frontend/constants/features.ts                                         | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/constants/routes.ts                                           | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/e2e/protected-routes.spec.ts                                  | Behavior and regression verification.                                          |
| Modified | frontend/hooks/useNavigationGuard.ts                                   | Unsaved-edit navigation confirmation.                                          |
| Modified | frontend/proxy.ts                                                      | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/public/locales/en/ui.json                                     | Matching French/English interface copy.                                        |
| Modified | frontend/public/locales/fr/ui.json                                     | Matching French/English interface copy.                                        |
| Modified | frontend/services/developer.service.ts                                 | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/test/integration/developer-profile-flow.test.tsx              | Behavior and regression verification.                                          |
| Modified | frontend/test/integration/developers-listing.test.tsx                  | Behavior and regression verification.                                          |
| Modified | frontend/types/index.ts                                                | Connect the implemented profile route and consistent page conventions.         |
| Modified | frontend/app/(auth)/login/page.tsx                                     | Keep the registration link visible on the new light authentication surface.    |
| Modified | frontend/app/(auth)/register/page.tsx                                  | Keep the sign-in link visible on the new light authentication surface.         |
| Modified | frontend/app/(auth)/forgot-password/page.tsx                           | Keep the return-to-login link visible on the new light authentication surface. |
| Modified | frontend/e2e/fixtures.ts | Wait for successful login and settled WebKit navigation. |
