# French/English support and administration

Updated 30 November 2026. **Lumavok** is the company; **Lumavok Real State** is the project.

## Language behaviour

The interface supports French and English across public discovery, authentication, property forms, provider operations, administration, loading/empty/error states, validation, and page metadata. French is the default. Language controls appear in the public header, authentication cards, provider top bar, and administration header.

The `lumavok-language` cookie supplies the initial server language and persists for one year. The existing `preferred-language` browser preference remains supported. Changing language refreshes server content while retaining client form state. Each application render owns an i18next instance; requests do not change a shared global locale. Dates, relative times, prices, counts, and ratings use the selected locale.

`frontend/public/locales/{en,fr}/common.json` retains existing navigation keys. The adjacent `ui.json` catalogues contain interface copy, validation messages, and parameterized system messages. Components use `UiText` for text-only server/client boundaries, `useUi` for client attributes and dynamic copy, and `getServerUi` for server attributes and metadata. `UiNumber` and the locale-aware formatters handle numbers. Add matching entries and interpolation parameters in both catalogues when introducing copy.

Property titles/descriptions, provider names, addresses, submitted reports, audit reasons, and other authored content retain their original language. Translation does not rewrite database records or translate arbitrary user content. Stored system notification templates can be translated when displayed. Browser-native date pickers and browser chrome follow the user's browser/OS language; application labels and validation use the chosen application language.

API requests send `Accept-Language`; the Vercel proxy forwards it. API error responses include `Content-Language` and vary on `Accept-Language`. English remains the API default when no supported preference is supplied. Error codes, field paths, enums, URLs, and payload contracts remain stable. Zod uses request/parse-specific locale configuration, never global mutable configuration.

## Administrative workspace

Only authenticated `ADMIN` accounts can access the workspace or administrative APIs. Provider permissions remain separate.

- **Overview:** provider, pending review, verification, portfolio, public listing, and open report counts; recent audited decisions. Cards navigate to the corresponding work section.
- **Providers:** server-side search and status filters, independent pagination, private inspection, approve/return to review/suspend, and record/remove verification.
- **Listings:** all non-deleted portfolios, including drafts and pending-provider records; search/status filters, private inspection with images and pricing, return to draft, and withdrawal.
- **Reports:** inspect the actual reported record, begin review, resolve, dismiss, or withdraw a reported listing.
- **Activity:** paginated administrative decisions and their original recorded reasons.

Each mutation opens a record-specific confirmation dialog and requires a trimmed reason of 5–1,000 characters. Pending actions prevent duplicate submission; failures retain the reason for retry. Successful actions refresh administrative queries. Suspension invalidates provider sessions. Verification records the reviewing administrator and timestamp; it does not certify property ownership. Inspection does not publish a private listing, and public links appear only when canonical publication conditions hold.

Portfolio and public counts are separate: an `ACTIVE` record can remain private because its provider is pending or its currency is unknown. Provider review excludes administrator ownership profiles. Soft-deleted records are excluded from listing results and linked-listing counts. No schema migration or account/listing cleanup is required for this release.

## API additions

All paths below have the `/api/v1` prefix. Authentication is a bearer session with the `ADMIN` role. Read endpoints do not mutate records. Existing API rate limits apply; search is submitted explicitly rather than on every keystroke.

| Method/path | Purpose and response |
| --- | --- |
| `GET /admin/summary` | `{success:true,data:{providers,pendingProviders,verifiedProviders,listings,publicListings,openReports}}` |
| `GET /admin/developers` | Paged private provider summaries, contact/approval/verification, selected user identity fields, and linked listing counts. No password/session fields. |
| `GET /admin/developers/:id` | One private provider summary. |
| `GET /admin/listings` | Paged private listing summaries with owning provider identity. |
| `GET /admin/listings/:id` | Listing details, address/description, and nullable `publicHref` using the real public slug. |

Paged responses contain `items`, `total`, `page`, `pageSize`, and `totalPages`. Provider/listing collections accept `page >= 1`, `pageSize` from 1–100, trimmed `q` up to 100 characters, and optional canonical `status`. Provider statuses: `PENDING`, `APPROVED`, `SUSPENDED`; listing statuses follow `PropertyStatus`. Invalid queries return 400; missing sessions 401; insufficient roles 403; unknown/deleted detail records 404. Error envelopes retain `success:false`, `message`, optional `code`, and field errors.

Existing `PATCH /admin/developers/:id`, `/admin/listings/:id`, and `/admin/reports/:id` contracts remain in use. Each mutation requires `reason`; explicit approval/verification/listing/report fields are selected by action. Mutations and audit writes remain transactional. No administrator creation or password-reset operation is exposed by this UI.

## Verification and release

Run frontend `typecheck`, `lint`, `format:check`, `test:coverage`, `build`, and Chromium `e2e`; run backend `typecheck`, `typecheck:tests`, `test`, and `test:integration`. Database/browser tests require an explicitly exported disposable loopback `TEST_DATABASE_URL` ending in `_test`, PostgreSQL, and Mailpit. Production credentials must never be used for these tests.

Locale tests check catalogue/parameter parity, cookie precedence, isolated i18next instances, interpolation, safe unknown-copy fallback, and locale formatting. Administrator tests cover authorization, private inspection, query validation, public-count semantics, audited actions, verification/session invalidation, and simultaneous API languages. Browser tests cover both languages, server markup, validation, persistence, switching without losing form input, administrative inspection/actions, and narrow-screen overflow.

Deploy the backend before the frontend when releasing manually; the existing Git integrations build both Vercel projects. No new environment variables or migrations are needed. Existing users, passwords, listings, and media remain unchanged. SMTP-dependent capabilities remain disabled until SMTP and scheduling are configured. The developer account is a demonstration identity.

Rollback consists of restoring the preceding backend/frontend Vercel deployments together or reverting the release commits. Existing administrative mutations remain real, audited database changes; a deployment rollback does not reverse those decisions. Review the audit history and use explicit follow-up decisions when reverting moderation.

## Release file inventory

Each content file is committed separately as requested. No files are moved or deleted.

<details>
<summary>Created and modified files</summary>

### Created

- `backend/src/modules/admin/admin.service.ts` — queries private provider/listing records and canonical counts.
- `backend/src/utils/locale.ts` — negotiates API language and translates system errors.
- `backend/test/admin.integration.test.ts` — checks admin authorization, private data, audit actions and concurrent locales.
- `docs/LOCALIZATION_AND_ADMINISTRATION.md` — documents language behaviour, admin contracts, release checks and rollback.
- `frontend/components/admin/AdminActionDialog.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/components/admin/AdminActionDialog.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminActivity.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminInspector.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/components/admin/AdminListings.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminOverview.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminProviders.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminReports.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/admin/AdminShared.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/common/UiText.tsx` — provides reactive text and numeric locale boundaries.
- `frontend/e2e/localization.spec.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/hooks/localized-mutations.test.tsx` — verifies bilingual mutation feedback without changing authored titles.
- `frontend/lib/locale.test.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/lib/locale.ts` — validates and persists cookie/browser language preferences.
- `frontend/lib/server-locale.ts` — reads request-scoped language for server rendering.
- `frontend/lib/translation-coverage.test.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/lib/ui-text.ts` — translates catalogued interface and parameterized system copy.
- `frontend/lib/validation/form.ts` — provides application-language form validation feedback.
- `frontend/lib/validation/localizedResolver.ts` — resolves validation language at submission time.
- `frontend/public/locales/en/ui.json` — supplies the matching interface translation catalogue.
- `frontend/public/locales/fr/ui.json` — supplies the matching interface translation catalogue.
- `frontend/services/admin.service.ts` — validates administrative response contracts and submits explicit review actions.

### Modified

- `CHANGELOG.md` — records the bilingual administration release.
- `README.md` — describes the bilingual interface and administrative workspace.
- `backend/package.json` — registers the administrative integration test gate.
- `backend/src/app.ts` — passes negotiated language to provider contact links.
- `backend/src/middleware/errorHandler.ts` — localizes API error envelopes and language headers.
- `backend/src/middleware/validation.ts` — uses request-specific Zod validation language.
- `backend/src/modules/admin/admin.router.ts` — adds protected summary, search and inspection endpoints.
- `backend/src/modules/analytics/analytics.service.ts` — normalizes category keys to the frontend contract.
- `backend/src/modules/developers/developer.service.ts` — localizes generated WhatsApp inquiries.
- `backend/test/api.integration.test.ts` — checks the normalized analytics category contract.
- `docs/PROJECT_OVERVIEW.md` — updates localization, administration and deployed-service status.
- `frontend/app/(admin)/layout.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(auth)/error.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(auth)/forgot-password/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(auth)/login/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(auth)/register/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(auth)/reset-password/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/analytics/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/appointments/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/dashboard/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/error.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/listings/[id]/edit/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/listings/new/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/listings/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(dashboard)/notifications/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/developers/[slug]/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/developers/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/error.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/forbidden/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/not-found.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/properties/[slug]/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/properties/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/saved/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/search/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/unauthorized/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/(public)/viewings/manage/page.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/api/[...path]/route.ts` — localizes page metadata, attributes and interface copy.
- `frontend/app/global-error.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/layout.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/app/providers.tsx` — localizes page metadata, attributes and interface copy.
- `frontend/components/admin/AdminConsole.tsx` — implements the focused administrative workspace, review actions or private inspection.
- `frontend/components/auth/AuthCard.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/ForgotPasswordForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/InvalidResetLink.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/LoginForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/PasswordInput.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/RegisterForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/auth/ResetPasswordForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/AccessibilityPanel.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/EmptyState.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/ErrorState.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/FilterChips.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/LanguageContext.tsx` — scopes language state and refreshes server-rendered content on selection.
- `frontend/components/common/Loading.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/MapPlaceholder.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/NavigationGuardDialog.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/PageHeader.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/Pagination.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/ReportIssue.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/RouteError.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/ShareButton.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/SkipToContentLink.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/ThemeToggle.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/common/WhatsAppCTA.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/ActionNeededList.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/ActivityTimeline.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/Breadcrumbs.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardMobileNav.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardPageHeader.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardSidebar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardTopBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/DashboardUserMenu.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/StatCard.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/StatusBadge.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/analytics/AnalyticsPeriodSelector.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/analytics/AnalyticsStatsRow.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/analytics/AnalyticsView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/analytics/AppointmentFunnelChart.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/analytics/PortfolioCompositionTable.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentDetailsDrawer.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentsBulkActionsBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentsFilterBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentsStatusSummary.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentsTable.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/AppointmentsView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/appointments/RescheduleDialog.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/AppointmentOverview.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/DashboardActivity.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/DashboardKpis.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/DashboardWelcome.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/NotificationsPreview.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/QuickActions.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/home/RecentListings.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/DeleteListingDialog.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/EditListingView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingAmenitiesSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingBasicsSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingLocationSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingMeasurementsSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingPricingSection.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingPublishBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingsBulkActionsBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingsFilterBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingsStatusSummary.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/ListingsTable.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/listings/MediaUploader.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/notifications/NotificationDetailsDrawer.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/notifications/NotificationsFilterBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/notifications/NotificationsList.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/dashboard/notifications/NotificationsView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperCard.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperFilterPanel.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperGrid.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperInfoCard.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperProfileView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DeveloperStats.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/developer/DevelopersView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/layout/Footer.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/layout/NavbarAuthSection.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/components/layout/NavbarLinks.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/components/motion/AnimatedNumber.tsx` — formats animated values with the selected locale.
- `frontend/components/property/FavoriteButton.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertiesView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertyAmenities.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertyCard.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertyDetailView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertyGrid.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/PropertyMediaGallery.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/SavedPropertiesView.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/ViewingManagement.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/property/ViewingRequestForm.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/search/FilterPanel.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/search/SearchBar.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/search/SortSelect.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/badge.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/button.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/dialog.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/form-field.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/input.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/components/ui/table.tsx` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/e2e/auth-journey.spec.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/e2e/fixtures.ts` — applies selected-language copy, labels, validation or formatting to this UI.
- `frontend/e2e/protected-routes.spec.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/e2e/saved-properties.spec.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/e2e/user-journey.spec.ts` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/hooks/useAppointments.ts` — localizes appointment mutation feedback.
- `frontend/hooks/useListings.ts` — localizes listing mutation feedback.
- `frontend/hooks/useNotifications.ts` — localizes inbox mutation feedback.
- `frontend/lib/api.ts` — sends the selected Accept-Language header.
- `frontend/lib/errors.ts` — localizes visible error messages.
- `frontend/lib/formatters.ts` — formats prices, dates, counts and times by locale.
- `frontend/lib/i18n.ts` — creates isolated i18next instances.
- `frontend/lib/propertyFilters.ts` — localizes filter price and bedroom summaries.
- `frontend/lib/similarProperties.test.ts` — checks French similarity explanations and unchanged place names.
- `frontend/lib/similarProperties.ts` — localizes explanations from their actual matching signals.
- `frontend/lib/validation/withPasswordMatchResolver.ts` — uses the localized resolver while preserving independent password-match validation.
- `frontend/test/integration/dashboard-shell.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/test/integration/login-flow.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/test/integration/password-recovery-flow.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/test/integration/register-flow.test.tsx` — tests bilingual behaviour or updates integration fixtures for the localized application.
- `frontend/vitest.config.ts` — resolves the server-only marker in the test environment.
- `frontend/vitest.setup.ts` — sets an explicit English baseline for existing tests.

</details>
