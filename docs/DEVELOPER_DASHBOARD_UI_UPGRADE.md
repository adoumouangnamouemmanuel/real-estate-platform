# Lumavok Real State developer workspace UI

Updated: 30 November 2026. Branch: `codex/premium-developer-dashboard`.

Lumavok is the company; Lumavok Real State is the property platform. This change extends the public marketplace's typography, rounded surfaces, photography, ink-teal controls and restrained spacing into the existing provider dashboard.

## Implemented behavior

- The workspace has a solid adaptive header, a marketplace return link, clearer desktop navigation, a responsive welcome panel and shared KPI/section styling. The mobile navigation reserves safe-area and enlarged-text clearance.
- My Properties opens with a photograph grid. Desktop users can switch to the existing table without losing their selection. Both presentations share the same status, edit, delete, pending-action and bulk-selection rules. Loading placeholders match the chosen presentation; existing error and empty states remain available.
- Status counts are actionable cards, horizontally scrollable on phones. Keyword search stays visible; an accessible Filters toggle reveals advanced controls on phones without clearing their values. Desktop keeps those controls visible. Inputs and filters use larger hit areas and responsive layouts.
- The listing editor provides direct links to basics, location, pricing, measurements, amenities and photographs. Related sections use two columns on wide displays and stack on phones. Draft autosave, explicit published-listing saves, publication readiness, upload behavior and unsaved-change confirmation retain their existing implementations.
- The editor's action bar stays above the mobile navigation. Appointment and deletion dialogs use larger controls; danger-action text has stronger contrast.
- The visible-input sizing rules exclude hidden file inputs. The real-upload publication regression checks that adding a photograph does not widen the document or move Publish out of its usable viewport.
- Mobile appointment cards expose a direct details action, with the existing lifecycle actions available through the detail drawer and action menu. Confirmation and rescheduling continue through the actual API and existing action policy.
- Analytics starts with its period control and actual portfolio/viewing statistics. The statistics rail is keyboard-focusable and named in both languages. Phone funnel charts put labels and counts above their bars; the chart/table toggle remains available. Operational attention items remain below the charts. No simulated trends, revenue estimates or comparison figures are introduced.
- Added UI copy is available in French and English. Authored property titles, descriptions, client names and company names retain their original language. Existing appearance, accessibility and reduced-motion preferences remain available.

## Data and security

This is a frontend change. There are no schema migrations, dependency additions, new environment variables, API contract changes or production-record mutations. Existing provider route guards, ownership checks on the server, status transitions, confirmation dialogs, media validation and capability gates continue to apply.

The photo grid reuses each listing's existing primary media. It does not fabricate property photographs. Browser tests create synthetic drafts and viewing requests only in the existing disposable local API/database harness.

## Verification

- Full frontend suite: 684 tests passed across 120 files, using `npm test -- --pool=threads --maxWorkers=2` on Windows.
- Focused dashboard/integration suite: 224 tests passed across 43 files. The new regression verifies that grid/table switching preserves selection and renders each checkbox once.
- Optimized Next.js production build and TypeScript check passed.
- Follow-up analytics, statistics, dashboard-home and locale checks: 18 tests passed across five files after the keyboard-access fix.
- Final filter, appointment, listing-management and locale checks: 52 tests passed across eight files after adding compact mobile filters.
- Final browser run: all 64 tests passed against the optimized build: the complete 54-case desktop Chromium suite, plus five provider/editor cases each on Android Chrome and iPhone/WebKit emulation.
- Six provider journeys cover French/English on all three browser projects, saved-draft reload, selection across listing views, advanced-filter toggling, actual appointment confirmation/rescheduling, analytics period changes, chart/table switching, dark mode and 150% text. Phone checks also cover 320-pixel width; desktop checks verify the enlarged-text sticky header/sidebar alignment.
- Axe WCAG 2 A/AA and 2.1 AA scans reported zero violations on the scanned listing, editor, appointment, rescheduling and analytics screens. The publication test verifies a decoded upload, document width and persistence after reload on desktop and both phone projects.
- Final ESLint, changed-file Prettier, whitespace and source-secret checks passed. Review screenshots are Git-ignored under `node_modules/lumavok-dashboard-preview/`.

The browser test waits for finite animations to complete before measuring contrast. This prevents measuring a modal halfway through its fade-in. Test assertions target the appointment row/card rather than matching hidden status-filter options or every details button on the page.

Reproduce with the existing disposable PostgreSQL/Mailpit setup and an explicit loopback `TEST_DATABASE_URL`:

```powershell
# frontend
npm run typecheck
npm run lint
npm test -- --pool=threads --maxWorkers=2
npm run e2e -- e2e/premium-dashboard.spec.ts --project=chromium-desktop --project=mobile-chrome --project=mobile-safari
```

Do not point the browser harness at production. Mobile projects use device emulation; physical-device testing and production acceptance are separate checks. Releases use a pull request into `master` and Git-triggered Vercel deployments for both applications; deployment status is recorded in the pull request and Vercel history. Rollback is an application redeployment; no database downgrade is needed.

## Changed files

No files were moved, renamed or deleted. Existing shared primitives, services and hooks are reused.

| State    | File                                                                       | Purpose                                                                 |
| -------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Created  | `docs/DEVELOPER_DASHBOARD_UI_UPGRADE.md`                                   | Behavior, validation, constraints and file inventory.                   |
| Created  | `frontend/e2e/premium-dashboard.spec.ts`                                   | Bilingual provider journeys, responsive checks and accessibility scans. |
| Modified | `README.md`                                                                | Link this implementation note.                                          |
| Modified | `frontend/app/globals.css`                                                 | Scoped workspace surfaces, controls, contrast and responsive sizing.    |
| Modified | `frontend/components/dashboard/DashboardShell.tsx`                         | Scope provider workspace styles.                                        |
| Modified | `frontend/components/dashboard/DashboardTopBar.tsx`                        | Workspace branding and marketplace return link.                         |
| Modified | `frontend/components/dashboard/DashboardSidebar.tsx`                       | Larger navigation targets and active states.                            |
| Modified | `frontend/components/dashboard/DashboardMobileNav.tsx`                     | Wrapping labels, touch areas and safe-area spacing.                     |
| Modified | `frontend/components/dashboard/DashboardPageContainer.tsx`                 | Responsive workspace content spacing.                                   |
| Modified | `frontend/components/dashboard/DashboardPageHeader.tsx`                    | Responsive page-heading layout.                                         |
| Modified | `frontend/components/dashboard/DashboardSection.tsx`                       | Shared section surfaces and wrapping headers.                           |
| Modified | `frontend/components/dashboard/StatCard.tsx`                               | Clearer KPI typography and icon treatment.                              |
| Modified | `frontend/components/dashboard/SwipeableStatRow.tsx`                       | Keyboard-focusable, localized statistics rail.                          |
| Modified | `frontend/components/dashboard/home/DashboardWelcome.tsx`                  | Workspace welcome surface.                                              |
| Modified | `frontend/components/dashboard/listings/ListingsView.tsx`                  | Photo-grid/table selection controls.                                    |
| Modified | `frontend/components/dashboard/listings/ListingsTable.tsx`                 | Shared photo cards, matching skeletons and larger row actions.          |
| Modified | `frontend/components/dashboard/listings/ListingsFilterBar.tsx`             | Responsive filter layout.                                               |
| Modified | `frontend/components/dashboard/listings/ListingsStatusSummary.tsx`         | Actionable status cards and mobile rail.                                |
| Modified | `frontend/components/dashboard/listings/ListingForm.tsx`                   | Section navigation and responsive editor grid.                          |
| Modified | `frontend/components/dashboard/listings/ListingPublishBar.tsx`             | Sticky action surface above mobile navigation.                          |
| Modified | `frontend/components/dashboard/listings/DeleteListingDialog.tsx`           | Scoped accessible dialog sizing.                                        |
| Modified | `frontend/components/dashboard/appointments/AppointmentsTable.tsx`         | Mobile appointment cards and direct details action.                     |
| Modified | `frontend/components/dashboard/appointments/AppointmentsFilterBar.tsx`     | Responsive appointment filters.                                         |
| Modified | `frontend/components/dashboard/appointments/AppointmentsStatusSummary.tsx` | Actionable status cards and mobile rail.                                |
| Modified | `frontend/components/dashboard/appointments/AppointmentDetailsDrawer.tsx`  | Responsive schedule summary and dialog sizing.                          |
| Modified | `frontend/components/dashboard/appointments/RescheduleDialog.tsx`          | Mobile-friendly date/time control and actions.                          |
| Modified | `frontend/components/dashboard/analytics/AnalyticsView.tsx`                | Period-first analytics hierarchy.                                       |
| Modified | `frontend/components/dashboard/analytics/AnalyticsPeriodSelector.tsx`      | Larger period control and constrained option lookup.                    |
| Modified | `frontend/components/dashboard/analytics/AppointmentFunnelChart.tsx`       | Phone chart layout that gives labels and counts their own row.          |
| Modified | `frontend/components/dashboard/analytics/AnalyticsStatsRow.test.tsx`       | Keyboard-access regression for the statistics rail.                     |
| Modified | `frontend/public/locales/en/ui.json`                                       | English workspace copy.                                                 |
| Modified | `frontend/public/locales/fr/ui.json`                                       | Matching French workspace copy.                                         |
| Modified | `frontend/test/integration/listings-management.test.tsx`                   | Selection regression across presentations.                              |
| Modified | `frontend/e2e/listings.spec.ts`                                            | Account for table/phone-card presentations.                             |
| Modified | `frontend/e2e/listing-editor.spec.ts`                                      | Verify publication in table/phone-card presentations.                   |
