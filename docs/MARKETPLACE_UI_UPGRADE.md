# Lumavok Real State marketplace UI upgrade

Updated: 30 November 2026. Implementation branch: `codex/premium-marketplace`.

Lumavok is the company; Lumavok Real State is the project. This redesign uses the supplied Airbnb references for navigation density, photography, horizontal discovery and mobile interaction, while retaining Lumavok branding and the sale/rental property model.

## Implemented behavior

- Desktop navigation uses a compact identity/navigation row and segmented property search. The home header contracts while scrolling and expands again at the top.
- Mobile discovery begins with a search pill and category chips. Property collections scroll horizontally with a visible next-card edge; desktop arrows scroll the actual track and disable at its boundaries.
- Home collections use the latest 24 publicly visible listings, with separate links for sale, rent, land, commercial and office searches. Empty or single-item secondary collections are omitted. Full paginated results remain available through each collection link.
- The search sheet supports a city, neighborhood or property keyword, sale/rent, property type and optional minimum/maximum price. Invalid, negative and reversed price ranges stay visible with localized messages and do not navigate.
- City and neighborhood suggestions come from the existing `/api/v1/locations` API, validate their response with Zod, cache for five minutes and cancel unused requests. A failed lookup offers a retry while retaining free-text search. There are no invented destinations, nearby results, availability dates or guest counts.
- Result filters remain URL-backed. Applying them resets pagination; switching to a nonresidential category clears an incompatible bedroom constraint. Public keyword matching now includes city and district names in addition to title, description and address.
- Cards use square photography, compact metadata, independent photo-preview controls and photo-overlay save controls. Authored titles and locations retain their original language.
- Property details use an actual-photo mosaic on desktop and a full-width leading photo with overlaid back/share/save controls on mobile. The expanded viewer supports thumbnails, arrow keys, Escape and mobile photo gestures. Missing photographs remain an explicit empty state.
- Desktop contact information stays beside the property content. The mobile price/contact bar links to the actual provider contact section. Empty fact sections and the inactive map frame are omitted; the provided address remains visible.
- Public forms use larger inputs and clearer spacing. Active controls use a pointer cursor; disabled controls retain a disabled cursor. Rem-based text respects enlarged-text preferences. Reduced motion and existing appearance/accessibility preferences remain supported.
- Mobile bottom navigation exposes exploration, saved properties, providers and the existing role-aware account menu. The provider signup link selects the provider form without permitting an administrator role.
- French and English resources cover the added interface, accessibility labels and errors. Demo photographs remain disclosed; no new ratings, transaction guarantees or artificial popularity labels are introduced.

## Data, deployment and rollback

No production accounts, listings, media objects, credentials, environment variables or migration history were changed for this redesign. No dependencies or schema migrations were added. Representative photographs/listings were added only to the disposable browser-test fixture.

The existing public visibility and authorization rules remain in force. The backend search change is a backward-compatible read-filter change. Currency conversion, an interactive map, payments and booking availability are outside this implementation. Production still requires its existing email capability gates; local mail-enabled tests do not enable SMTP in production.

Releases use a pull request into `master` and Git-triggered Vercel deployments for both applications. Confirm that both production targets reference the reviewed merge commit, then verify the public UI in French and English on mobile and desktop. Deployment status is recorded in the pull request and Vercel history. Rollback is an application redeployment to the preceding release; no database downgrade is required.

## Verification

- Frontend unit/integration suite: 679 tests passed across 120 files.
- Frontend type checking and ESLint: passed.
- Optimized Next.js build: passed as part of browser verification.
- Complete Chromium end-to-end suite: 49 tests passed, including public/admin accessibility, authentication, account persistence, inquiries, listing management and French/English switching.
- Targeted marketplace matrix: 18 tests passed, six each in desktop Chromium, Pixel/Android Chrome emulation and iPhone/WebKit Safari emulation. This includes collection arrows, header contraction and French/English 150% text/high-contrast regressions.
- Backend integration suite: 60 tests passed against isolated PostgreSQL schemas, including city-only keyword search. Backend build/runtime type checks and test type checks passed.
- Additional Axe scans: no WCAG 2 A/AA or 2.1 AA violations in the dark desktop home, French mobile search sheet and French mobile detail page.
- Responsive overflow checks covered 320, 390, 768, 1024 and 1440 pixel widths. Browser screenshots were visually inspected.
- Changed-file secret scan and whitespace diff check passed. Changed frontend files and the new documentation pass Prettier checks.

Physical-device behavior, production acceptance and a live release are not asserted by emulation. The full frontend suite still prints existing React `act` warnings in the login/upload-queue tests; those tests pass. Next's existing standalone-output/start warning remains in the browser harness.

Commands (from the relevant workspace):

```powershell
# frontend
npm run typecheck
npm run lint
npm test
npm run e2e -- --project=chromium-desktop
npm run e2e -- e2e/premium-marketplace.spec.ts --project=chromium-desktop --project=mobile-chrome --project=mobile-safari

# backend, with an explicitly configured disposable local TEST_DATABASE_URL
npm run typecheck
npm run typecheck:tests
npm run test:integration
```

The existing integration runbook documents the disposable PostgreSQL and Mailpit setup. These commands must not target production. Browser previews use synthetic fixture names and disclosed demo photography.

The enlarged-text regression also covers native date-field intrinsic sizing and wrapping related-property actions. Both failures were traced and corrected rather than hidden with page-level overflow clipping.

## Release regression: pending viewing requests

The first pull-request CI run exposed a pre-existing dashboard contract mismatch: the API returns `PENDING_REQUESTS`, while the UI icon catalogue expects `NEW_APPOINTMENT_REQUESTS`. A genuine pending request could therefore cause an undefined React component and replace the dashboard with its error boundary. Test ordering had made the earlier browser check dependent on which provider happened to receive a viewing request.

The dashboard service now validates action items at runtime and normalizes the legacy wire value without changing the API contract or stored records. Unsupported action payloads fail through the existing query error state; the shared renderer also uses a generic attention icon if another caller supplies an unexpected type. The browser regression explicitly creates a request for the signed-in test provider and verifies the pending item before and after refresh. Unit checks cover normalization, invalid payloads and safe rendering of unexpected types. These test requests are restricted to the isolated browser harness.

## Changed-file inventory and one-file commit plan

No files were moved, renamed or deleted. Review the complete diff before staging. The following messages describe individual files, respecting the requested one-file-per-commit convention; the final branch must contain the whole feature before release checks are evaluated.

| State    | File                                                         | Purpose                                                                         | Suggested commit message                                          |
| -------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Modified | `README.md`                                                  | Link the marketplace redesign documentation.                                    | `docs: link the marketplace redesign report`                      |
| Modified | `backend/src/modules/properties/property.service.ts`         | Include city and district names in public keyword search.                       | `fix(search): match public listings by city and district`         |
| Modified | `backend/test/api.integration.test.ts`                       | Regress city-only keywords and unmatched searches on PostgreSQL.                | `test(search): cover city-only public property queries`           |
| Modified | `backend/test/browser-server.ts`                             | Seed isolated browser listings and disclosed bundled photographs.               | `test(ui): seed representative browser listing photographs`       |
| Created  | `docs/MARKETPLACE_UI_UPGRADE.md`                             | Record behavior, verification, limitations and the full file inventory.         | `docs(ui): document the marketplace redesign and verification`    |
| Modified | `docs/PROJECT_OVERVIEW.md`                                   | Synchronize implemented discovery capabilities.                                 | `docs: describe the upgraded marketplace discovery flow`          |
| Modified | `frontend/app/(auth)/register/page.tsx`                      | Honor the provider registration entry point.                                    | `feat(auth): select provider signup from the listing entry point` |
| Modified | `frontend/app/(public)/layout.tsx`                           | Compose the responsive marketplace shell and navigation.                        | `feat(layout): compose the responsive marketplace shell`          |
| Modified | `frontend/app/(public)/page.tsx`                             | Replace the marketing hero with actual property collections.                    | `feat(home): lead with swipeable property collections`            |
| Modified | `frontend/app/globals.css`                                   | Add marketplace typography, spacing, rails, controls and cursors.               | `style(ui): define the premium marketplace visual system`         |
| Modified | `frontend/components/auth/RegisterForm.test.tsx`             | Verify provider entry shows required business fields.                           | `test(auth): cover the provider registration entry point`         |
| Modified | `frontend/components/auth/RegisterForm.tsx`                  | Accept a constrained initial seeker/provider role.                              | `feat(auth): initialize the provider registration form`           |
| Modified | `frontend/components/dashboard/DashboardUserMenu.tsx`        | Reuse the account menu with optional role-specific dashboard links.             | `feat(account): reuse role-aware navigation in the public menu`   |
| Modified | `frontend/components/developer/DeveloperInfoCard.tsx`        | Simplify provider identity and enlarge the real contact action.                 | `style(contact): simplify the property provider contact card`     |
| Modified | `frontend/components/layout/Footer.tsx`                      | Localize headings and organize links and display controls.                      | `style(layout): refine and localize the marketplace footer`       |
| Modified | `frontend/components/layout/Navbar.tsx`                      | Use responsive search-first navigation and scroll contraction.                  | `feat(navigation): add the adaptive marketplace search header`    |
| Modified | `frontend/components/layout/NavbarAuthSection.test.tsx`      | Exercise localized account identity, role links and logout.                     | `test(account): cover localized public account menu actions`      |
| Modified | `frontend/components/layout/NavbarAuthSection.tsx`           | Use the shared account menu and a compact sign-in control.                      | `feat(account): expose the public account menu`                   |
| Modified | `frontend/components/layout/NavbarLinks.test.tsx`            | Keep navigation touch targets covered.                                          | `test(navigation): verify the updated navigation hit areas`       |
| Modified | `frontend/components/layout/NavbarLinks.tsx`                 | Present illustrated navigation with responsive hit areas.                       | `style(navigation): refine the primary marketplace tabs`          |
| Created  | `frontend/components/layout/PublicMobileNav.tsx`             | Provide exploration, favorites, providers and account tabs.                     | `feat(navigation): add mobile marketplace navigation`             |
| Modified | `frontend/components/property/FavoriteButton.tsx`            | Support photo-overlay hearts and accessible touch targets.                      | `style(favorites): add photo-overlay save controls`               |
| Modified | `frontend/components/property/PropertiesView.tsx`            | Use compact filters and clear incompatible bedroom constraints.                 | `feat(search): streamline results and category filtering`         |
| Modified | `frontend/components/property/PropertyCard.test.tsx`         | Verify image previews remain independent of detail navigation.                  | `test(properties): cover independent card photo previews`         |
| Modified | `frontend/components/property/PropertyCard.tsx`              | Introduce square photo cards, compact captions and image previews.              | `feat(properties): redesign photo-led marketplace cards`          |
| Modified | `frontend/components/property/PropertyCardSkeleton.tsx`      | Match the new card geometry during loading.                                     | `style(properties): align loading placeholders with photo cards`  |
| Created  | `frontend/components/property/PropertyCollection.tsx`        | Render responsive swipeable rows with real scroll controls.                     | `feat(ui): add premium property collection browsing`              |
| Modified | `frontend/components/property/PropertyDetailView.tsx`        | Use photo-first mobile details and real sticky contact actions.                 | `feat(properties): redesign responsive property details`          |
| Modified | `frontend/components/property/PropertyGrid.tsx`              | Increase desktop density while retaining mobile columns.                        | `style(properties): refine responsive listing density`            |
| Modified | `frontend/components/property/PropertyLocation.tsx`          | Present the address without an unavailable interactive map frame.               | `style(properties): remove the inactive map frame from details`   |
| Modified | `frontend/components/property/PropertyMediaGallery.test.tsx` | Cover the expanded viewer, thumbnails and keyboard cycling.                     | `test(gallery): cover expanded photo navigation`                  |
| Modified | `frontend/components/property/PropertyMediaGallery.tsx`      | Add photo mosaics, mobile counters and keyboard gallery navigation.             | `feat(gallery): add the responsive property photo viewer`         |
| Modified | `frontend/components/property/ViewingRequestForm.tsx`        | Improve public form spacing, input size and feedback styling.                   | `style(viewings): refine the property inquiry form`               |
| Created  | `frontend/components/search/CategoryNavigation.tsx`          | Offer linked or controlled category tabs and mobile pills.                      | `feat(search): add reusable property category navigation`         |
| Modified | `frontend/components/search/FilterPanel.tsx`                 | Use modal-ready controls and complete filter clearing.                          | `feat(filters): add the modal-ready property filter panel`        |
| Created  | `frontend/components/search/LocationSuggestions.tsx`         | Offer cached API-backed city and neighborhood suggestions.                      | `feat(search): suggest actual cities and neighborhoods`           |
| Modified | `frontend/components/search/SearchBar.test.tsx`              | Cover combined location, transaction and category URLs.                         | `test(search): cover combined property search parameters`         |
| Modified | `frontend/components/search/SearchBar.tsx`                   | Share location, type and price state between desktop and search sheet.          | `feat(search): unify desktop and mobile property search`          |
| Created  | `frontend/components/search/SearchLauncher.test.tsx`         | Verify lazy location loading, selection, range errors and offline fallback.     | `test(search): cover search sheet selection and failure states`   |
| Created  | `frontend/components/search/SearchLauncher.tsx`              | Open an accessible search sheet from compact header controls.                   | `feat(search): add the responsive property search sheet`          |
| Modified | `frontend/components/search/SortSelect.tsx`                  | Improve sorting hit areas and guard selected enum values.                       | `fix(search): validate sort choices and improve touch targets`    |
| Modified | `frontend/e2e/auth-journey.spec.ts`                          | Exercise logout through the new public account menu.                            | `test(auth): use the public account menu in browser logout`       |
| Modified | `frontend/e2e/dashboard.spec.ts`                             | Verify providers can return through the marketplace account menu.               | `test(dashboard): cover account access from the marketplace`      |
| Created  | `frontend/e2e/premium-marketplace.spec.ts`                   | Check bilingual search, galleries, viewports, rails and navigation.             | `test(ui): cover premium marketplace browser interactions`        |
| Modified | `frontend/lib/propertyLocation.test.ts`                      | Regress missing-region display.                                                 | `test(location): cover missing region formatting`                 |
| Modified | `frontend/lib/propertyLocation.ts`                           | Avoid trailing punctuation when region information is absent.                   | `fix(location): omit separators for missing region information`   |
| Modified | `frontend/public/locales/en/ui.json`                         | Add the English marketplace interface catalogue.                                | `feat(i18n): add English marketplace redesign copy`               |
| Modified | `frontend/public/locales/fr/ui.json`                         | Add the matching French marketplace interface catalogue.                        | `feat(i18n): add French marketplace redesign copy`                |
| Created  | `frontend/services/location.service.test.ts`                 | Check response validation, cancellation forwarding and failures.                | `test(locations): cover the public location response contract`    |
| Created  | `frontend/services/location.service.ts`                      | Validate the public locations API response and forward cancellation.            | `feat(locations): add the validated public location client`       |
| Modified | `frontend/test/integration/properties-listing.test.tsx`      | Cover modal filtering and nonresidential constraint clearing.                   | `test(filters): cover modal and category navigation`              |
| Modified | `frontend/test/integration/session-lifecycle.test.tsx`       | Keep restored-session identity covered through account controls.                | `test(session): verify restored public account controls`          |
| Modified | `frontend/services/dashboard.service.ts`                     | Validate dashboard actions and normalize the legacy pending-request wire value. | `fix(dashboard): normalize pending-request API actions`           |
| Modified | `frontend/services/dashboard.service.test.ts`                | Regress action normalization and reject malformed action payloads.              | `test(dashboard): validate action-needed API compatibility`       |
| Modified | `frontend/components/dashboard/ActionNeededList.tsx`         | Keep an unexpected action icon from crashing the page.                          | `fix(dashboard): keep unknown action icons renderable`            |
| Modified | `frontend/components/dashboard/ActionNeededList.test.tsx`    | Verify an unexpected external action remains renderable.                        | `test(dashboard): cover unexpected action types`                  |

Example for one new file, after reviewing it:

```powershell
git add -- frontend/components/property/PropertyCollection.tsx
git commit -m "feat(ui): add premium property collection browsing" --only -- frontend/components/property/PropertyCollection.tsx
```

Do not include local environment files, backups, generated browser output or preview screenshots in commits. Review screenshots are kept under the Git-ignored `node_modules/lumavok-premium-preview/` directory.
