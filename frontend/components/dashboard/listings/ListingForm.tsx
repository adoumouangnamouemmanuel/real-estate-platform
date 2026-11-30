"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { localizedResolver } from "@/lib/validation/localizedResolver";
import { FormProvider, useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";

import { NavigationGuardDialog } from "@/components/common/NavigationGuardDialog";
import { PropertyStatusBadge } from "@/components/dashboard/StatusBadge";
import { DeleteListingDialog } from "@/components/dashboard/listings/DeleteListingDialog";
import { ListingAmenitiesSection } from "@/components/dashboard/listings/ListingAmenitiesSection";
import { ListingBasicsSection } from "@/components/dashboard/listings/ListingBasicsSection";
import {
  ListingEditorProvider,
  useListingEditorContext,
  type ListingIdentity,
} from "@/components/dashboard/listings/ListingEditorProvider";
import { ListingLocationSection } from "@/components/dashboard/listings/ListingLocationSection";
import { ListingMeasurementsSection } from "@/components/dashboard/listings/ListingMeasurementsSection";
import { ListingDetailsSection } from "@/components/dashboard/listings/ListingDetailsSection";
import { ListingEditorGuide } from "@/components/dashboard/listings/ListingEditorGuide";
import { ListingPricingSection } from "@/components/dashboard/listings/ListingPricingSection";
import { ListingPublishBar } from "@/components/dashboard/listings/ListingPublishBar";
import { MediaUploader } from "@/components/dashboard/listings/MediaUploader";
import {
  useAutosaveListing,
  acknowledgeSavedValues,
  type AutosaveStatus,
} from "@/hooks/useAutosaveListing";
import { useCreateListing, useUpdateListing } from "@/hooks/useListingEditor";
import { useDeleteListing, useUpdateListingStatus } from "@/hooks/useListings";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { ROUTES } from "@/constants/routes";
import { getErrorMessage } from "@/lib/errors";
import {
  listingSchema,
  validateForPublish,
  type ListingFormValues,
} from "@/lib/validation/listing";
import {
  canDeleteListing,
  getAvailableTransitions,
  type ListingPatch,
  type StatusTransition,
} from "@/services";
import type { Property, PropertyStatus } from "@/types";

/**
 * The editor header's status line: current listing status, always, plus one
 * gap the always-visible sticky action bar can't otherwise cover — the
 * moment right after a keystroke, before autosave has even started trying
 * (dirty, but still "idle"). Once autosave actually starts ("saving"),
 * fails ("error"), or the listing is clean, the sticky bar already shows
 * that same information every time it's on screen, so this line goes quiet
 * rather than repeating it in a second place with different wording.
 */
function ListingEditorStatusLine({
  status,
  isDirty,
  autosaveStatus,
}: {
  status: PropertyStatus;
  isDirty: boolean;
  autosaveStatus: AutosaveStatus;
}) {
  const showUnsaved = isDirty && autosaveStatus === "idle";

  return (
    <div className="flex items-center gap-2">
      <PropertyStatusBadge status={status} />
      {showUnsaved && (
        <span aria-live="polite" className="text-muted-foreground text-sm">
          <UiText text={"Unsaved changes"} />
        </span>
      )}
    </div>
  );
}

/**
 * Isolates the full-form `useWatch` subscription publish readiness needs
 * into its own leaf component. Subscribing at the `ListingFormInner` level
 * instead would re-render every section (including the heavier
 * `MediaUploader`) on every single keystroke, for no benefit — only this bar
 * needs the live values.
 */
function ListingPublishBarConnected({
  control,
  isDraft,
  ...rest
}: {
  control: Control<ListingFormValues>;
  isDraft: boolean;
} & Omit<React.ComponentProps<typeof ListingPublishBar>, "publishReadiness">) {
  const watchedValues = useWatch({ control }) as ListingFormValues;
  const publishReadiness = isDraft
    ? validateForPublish(watchedValues)
    : undefined;

  return (
    <ListingPublishBar
      isDraft={isDraft}
      publishReadiness={publishReadiness}
      {...rest}
    />
  );
}

interface ListingFormProps {
  mode: "create" | "edit";
  listing?: Property;
  /** Overrides the default 2s autosave debounce — exists for tests, which use a short real delay instead of fake timers to avoid the well-documented fake-timer/userEvent interaction pitfalls. */
  autosaveDebounceMs?: number;
}

function toFormValues(listing?: Property): ListingFormValues {
  return {
    countryCode: listing ? listing.countryCode : "BF",
    details: {
      condition: undefined,
      furnishing: undefined,
      waterSupply: undefined,
      electricity: undefined,
      roadAccess: undefined,
      landDocument: undefined,
      livingRooms: undefined,
      kitchens: undefined,
      floorNumber: undefined,
      totalFloors: undefined,
      availableFrom: undefined,
      minimumLeaseMonths: undefined,
      depositMonths: undefined,
      documentNotes: "",
      additional: [],
      ...listing?.details,
    },
    title: listing?.title ?? "",
    description: listing?.description ?? "",
    price: listing?.price ? listing.price : undefined,
    currency: (listing?.currency ??
      (listing ? "" : "XOF")) as ListingFormValues["currency"],
    rentPeriod: listing?.rentPeriod ?? "",
    feesDescription: listing?.feesDescription ?? "",
    listingType: listing?.listingType ?? "SALE",
    category: listing?.category ?? "house",
    city: listing?.city ?? "",
    district: listing?.district ?? "",
    region: listing?.region ?? "",
    address: listing?.address ?? "",
    amenities: listing?.amenities ?? [],
    bedrooms: listing?.bedrooms ?? null,
    bathrooms: listing?.bathrooms ?? null,
    carSpaces: listing?.carSpaces ?? null,
    yearBuilt: listing?.yearBuilt ?? null,
    landSizeSqm: listing?.landSizeSqm ?? null,
    buildingSizeSqm: listing?.buildingSizeSqm ?? null,
    media: listing?.media ?? [],
  };
}

/**
 * Top-level orchestrator for both /listings/new and /listings/[id]/edit —
 * one component, parameterized by mode, since the fields are identical and
 * only the initial values / submit semantics differ. Sets up the single React
 * Hook Form instance (the source of truth for field values, shared with every
 * section via FormProvider) and wraps it in ListingEditorProvider (cross-
 * cutting editor metadata — identity, autosave status, publish-in-flight —
 * that isn't itself a form field).
 */
export function ListingForm({
  mode,
  listing,
  autosaveDebounceMs,
}: ListingFormProps) {
  return (
    <ListingEditorProvider
      mode={mode}
      initialIdentity={listing ? { id: listing.id, slug: listing.slug } : null}
    >
      <ListingFormInner
        listing={listing}
        autosaveDebounceMs={autosaveDebounceMs}
      />
    </ListingEditorProvider>
  );
}

function ListingFormInner({
  listing,
  autosaveDebounceMs,
}: {
  listing?: Property;
  autosaveDebounceMs?: number;
}) {
  const ui = useUi();
  const router = useRouter();
  const {
    identity,
    setIdentity,
    isPublishing,
    setIsPublishing,
    setAutosaveStatus,
  } = useListingEditorContext();

  const identityRef = useRef(identity);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const [isSavingExplicit, setIsSavingExplicit] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const form = useForm<ListingFormValues>({
    resolver: localizedResolver(listingSchema),
    defaultValues: toFormValues(listing),
  });

  const createListing = useCreateListing();
  const updateListing = useUpdateListing();
  const updateStatus = useUpdateListingStatus();
  const deleteListing = useDeleteListing();

  const currentStatus = listing?.status ?? "DRAFT";
  const isDraft = currentStatus === "DRAFT";

  /**
   * The single write path for both autosave and explicit save: creates the
   * listing on its very first save (adopting the id/slug it mints) or PATCHes
   * the existing one.
   *
   * The address bar is updated to the real edit URL via `history.replaceState`
   * directly — deliberately NOT `router.replace()`. `/listings/new` and
   * `/listings/[id]/edit` are different leaf routes in the App Router, so a
   * real `router.replace()` navigation between them unmounts this component
   * and remounts a fresh one from the server-fetched listing, discarding
   * whatever the developer typed after the autosave snapshot that triggered
   * the create and orphaning any in-flight continuation (e.g. handlePublish's
   * follow-up status update). A plain History API call only fixes up what a
   * refresh or copy-pasted link would land on — it never touches React or
   * Next's router, so this component keeps running uninterrupted.
   */
  function persist(
    patch: Partial<ListingFormValues>,
  ): Promise<ListingIdentity> {
    const write = writes.current
      .catch(() => undefined)
      .then(async () => {
        const current = identityRef.current;
        if (!current) {
          const created = await createListing.mutateAsync({
            ...form.getValues(),
            ...patch,
          } as ListingPatch);
          const next = { id: created.id, slug: created.slug };
          identityRef.current = next;
          setIdentity(next);
          window.history.replaceState(
            null,
            "",
            ROUTES.EDIT_LISTING(created.id),
          );
          return next;
        }
        const updated = await updateListing.mutateAsync({
          id: current.id,
          patch: patch as ListingPatch,
        });
        return { id: updated.id, slug: updated.slug };
      });
    writes.current = write;
    return write;
  }

  const { status: autosaveStatus, saveNow } = useAutosaveListing({
    form,
    // Also disabled the instant Publish/Delete starts: both navigate away on
    // success, and a debounced autosave that was already scheduled (or, worse,
    // one whose network call was already in flight) could otherwise resolve
    // afterward and call router.replace back to the edit URL, undoing the
    // navigation the user just triggered. Gating `enabled` off here cancels
    // any not-yet-fired timer immediately (see useAutosaveListing's cleanup).
    enabled: isDraft && !isPublishing && !deleteListing.isPending,
    onSave: persist,
    ...(autosaveDebounceMs !== undefined && { debounceMs: autosaveDebounceMs }),
  });

  useEffect(() => {
    setAutosaveStatus(autosaveStatus);
  }, [autosaveStatus, setAutosaveStatus]);

  // Blocks on any dirty state, draft or published: a draft is "dirty" only
  // for the brief window between a keystroke and the debounced autosave
  // actually firing (or failing), and leaving during exactly that window
  // would otherwise silently drop the change with no warning at all.
  const shouldBlockNavigation = form.formState.isDirty;

  const {
    isDialogOpen: isNavGuardOpen,
    message: navGuardMessage,
    guardNavigation,
    confirmNavigation,
    cancelNavigation,
  } = useNavigationGuard({
    shouldBlock: shouldBlockNavigation,
    onNavigate: (href) => router.push(href),
  });

  function handleBack() {
    guardNavigation(() => router.push(ROUTES.LISTINGS));
  }

  // Both actions read the form's values through form.handleSubmit — the
  // react-hook-form-idiomatic way to get the current values, and it also
  // re-runs the (lenient) draft schema first so a stray invalid value can't
  // slip through to persist().
  async function handleSaveChanges() {
    await form.handleSubmit(async () => {
      setIsSavingExplicit(true);
      try {
        const snapshot = structuredClone(form.getValues());
        await persist(snapshot);
        acknowledgeSavedValues(form, snapshot);
        toast.success(ui("Changes saved."));
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setIsSavingExplicit(false);
      }
    })();
  }

  async function handlePublish() {
    await form.handleSubmit(async (values) => {
      const validation = validateForPublish(values);
      if (!validation.success) {
        toast.error(ui(validation.errors[0].message));
        return;
      }

      setIsPublishing(true);
      try {
        const savedIdentity = await persist(values);
        form.reset(form.getValues(), { keepDirty: false });
        await updateStatus.mutateAsync({
          id: savedIdentity.id,
          status: "ACTIVE",
        });
        router.push(ROUTES.LISTINGS);
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setIsPublishing(false);
      }
    })();
  }

  async function handleStatusTransition(transition: StatusTransition) {
    if (currentStatus === "DRAFT" && transition.target === "ACTIVE") {
      await handlePublish();
      return;
    }
    if (!identity) return;
    await updateStatus.mutateAsync({
      id: identity.id,
      status: transition.target,
    });
  }

  async function handleConfirmDelete() {
    if (identity) {
      await deleteListing.mutateAsync(identity.id);
    }
    setIsDeleteDialogOpen(false);
    router.push(ROUTES.LISTINGS);
  }

  return (
    <FormProvider {...form}>
      <ListingEditorStatusLine
        status={currentStatus}
        isDirty={form.formState.isDirty}
        autosaveStatus={autosaveStatus}
      />

      <form
        onSubmit={(event) => event.preventDefault()}
        className="workspace-editor flex flex-1 flex-col gap-6 pb-4 [&_[data-slot=card]]:overflow-visible"
      >
        <ListingEditorGuide />
        <nav
          aria-label={ui("Listing sections")}
          className="workspace-editor-nav flex gap-2 overflow-x-auto pb-2"
        >
          {[
            "Basics",
            "Location",
            "Pricing",
            "Details",
            "Amenities",
            "Photos",
          ].map((label, index) => (
            <a
              key={label}
              href={`#listing-section-${index}`}
              className="border-border bg-background hover:border-primary shrink-0 rounded-full border px-4 py-2.5 text-sm font-medium"
            >
              {ui(label)}
            </a>
          ))}
        </nav>
        <div className="workspace-editor-grid mx-auto grid w-full max-w-4xl min-w-0 gap-7">
          <div id="listing-section-0" className="scroll-mt-28">
            <ListingBasicsSection />
          </div>
          <div id="listing-section-1" className="scroll-mt-28">
            <ListingLocationSection />
          </div>
          <div id="listing-section-2" className="scroll-mt-28">
            <ListingPricingSection />
          </div>
          <div
            id="listing-section-3"
            className="flex scroll-mt-28 flex-col gap-6"
          >
            <ListingMeasurementsSection />
            <ListingDetailsSection />
          </div>
          <div id="listing-section-4" className="scroll-mt-28">
            <ListingAmenitiesSection />
          </div>
          <div id="listing-section-5" className="scroll-mt-28">
            <MediaUploader />
          </div>
        </div>
      </form>

      <ListingPublishBarConnected
        control={form.control}
        isDraft={isDraft}
        status={currentStatus}
        autosaveStatus={autosaveStatus}
        isSaving={isSavingExplicit}
        isTransitioning={updateStatus.isPending || isPublishing}
        transitions={getAvailableTransitions(currentStatus)}
        canDelete={!!identity && canDeleteListing(currentStatus)}
        onStatusTransition={handleStatusTransition}
        onSaveChanges={handleSaveChanges}
        onRetrySave={saveNow}
        onDeleteRequest={() => setIsDeleteDialogOpen(true)}
        onBack={handleBack}
      />

      {isDeleteDialogOpen && (
        <DeleteListingDialog
          open
          onOpenChange={setIsDeleteDialogOpen}
          target={{ title: form.getValues("title") || "this listing" }}
          onConfirm={handleConfirmDelete}
          isPending={deleteListing.isPending}
        />
      )}

      <NavigationGuardDialog
        open={isNavGuardOpen}
        message={navGuardMessage}
        onConfirm={confirmNavigation}
        onCancel={cancelNavigation}
      />
    </FormProvider>
  );
}
