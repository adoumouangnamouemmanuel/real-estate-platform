"use client";

import Link from "next/link";
import { useState } from "react";
import { AccountImageUploader } from "./AccountImageUploader";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { Building2, ExternalLink, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useUi } from "@/components/common/UiText";
import { ErrorState } from "@/components/common/ErrorState";
import { NavigationGuardDialog } from "@/components/common/NavigationGuardDialog";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { useAuthStore } from "@/store/authStore";
import {
  accountService,
  type AccountProfile,
} from "@/services/account.service";
import {
  accountFormSchema,
  type AccountFormValues,
} from "@/lib/validation/account";
import { localizedResolver } from "@/lib/validation/localizedResolver";
import { getErrorMessage } from "@/lib/errors";

function valuesFor(snapshot: AccountProfile): AccountFormValues {
  return {
    fullName: snapshot.user.fullName,
    provider: snapshot.provider,
  };
}

export function AccountProfileView() {
  const ui = useUi();
  const userId = useAuthStore((state) => state.user?.id);
  const query = useQuery({
    queryKey: ["account-profile", userId],
    queryFn: ({ signal }) => accountService.getProfile(signal),
    enabled: !!userId,
  });
  if (query.isError)
    return (
      <ErrorState
        title={ui("Couldn't load your profile.")}
        description={getErrorMessage(query.error)}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {ui("Retry")}
          </Button>
        }
      />
    );
  if (!query.data)
    return (
      <div aria-busy="true" className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  return <ProfileForm snapshot={query.data} />;
}

function ProfileForm({ snapshot }: { snapshot: AccountProfile }) {
  const ui = useUi(),
    router = useRouter(),
    cache = useQueryClient();
  const form = useForm<AccountFormValues>({
    resolver: localizedResolver(accountFormSchema),
    defaultValues: valuesFor(snapshot),
  });
  const { errors, isDirty } = form.formState;
  const [imageBusy, setImageBusy] = useState(false);
  function acceptProfile(updated: AccountProfile) {
    form.reset(valuesFor(updated));
    cache.setQueryData(["account-profile", updated.user.id], updated);
    const state = useAuthStore.getState();
    if (state.accessToken) state.setAuth(updated.user, state.accessToken);
    void cache.invalidateQueries();
    toast.success(ui("Profile updated."));
  }
  const mutation = useMutation({
    mutationFn: accountService.updateProfile,
    onSuccess: acceptProfile,
  });
  const guard = useNavigationGuard({
    shouldBlock: isDirty && !mutation.isPending,
    onNavigate: (href) => router.push(href),
  });
  const businessName = useWatch({
    control: form.control,
    name: "provider.businessName",
  });
  const identityChanged =
    snapshot.provider && businessName !== snapshot.provider.businessName;
  const fields = [
    { name: "businessName", label: "Business name" },
    { name: "city", label: "City of operation" },
    { name: "whatsappNumber", label: "WhatsApp number with country code" },
    { name: "phoneNumber", label: "Phone number" },
    { name: "specialization", label: "Specialization" },
    { name: "languagesSpoken", label: "Languages spoken" },
    { name: "address", label: "Office address (private)" },
  ] as const;
  return (
    <div
      className={`premium-account flex min-w-0 flex-col gap-6 ${snapshot.provider ? "" : "mx-auto w-full max-w-xl"}`}
    >
      <div
        className={`grid gap-4 ${snapshot.provider ? "md:grid-cols-2" : ""}`}
      >
        <AccountImageUploader
          kind="avatar"
          url={snapshot.user.avatarUrl}
          disabled={isDirty || mutation.isPending || imageBusy}
          onSaved={acceptProfile}
          onBusy={setImageBusy}
        />
        {snapshot.provider && (
          <AccountImageUploader
            kind="logo"
            url={snapshot.provider.logoUrl}
            disabled={isDirty || mutation.isPending || imageBusy}
            onSaved={acceptProfile}
            onBusy={setImageBusy}
          />
        )}
      </div>
      {snapshot.provider && (
        <div className="border-border bg-card flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5">
          <div>
            <p className="font-semibold">{snapshot.provider.businessName}</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {ui(
                snapshot.provider.approvalStatus === "APPROVED"
                  ? "Approved provider"
                  : "Awaiting business review",
              )}
            </p>
          </div>
          {snapshot.provider.approvalStatus === "APPROVED" && (
            <Link
              href={`/developers/${snapshot.provider.id}`}
              className={buttonVariants({ variant: "outline" })}
            >
              {ui("View public profile")}
              <ExternalLink aria-hidden />
            </Link>
          )}
        </div>
      )}
      <form
        method="post"
        noValidate
        onSubmit={form.handleSubmit((values) => {
          mutation.mutate(values);
        })}
        className="flex min-w-0 flex-col gap-6"
      >
        <fieldset
          disabled={mutation.isPending || imageBusy}
          className={`grid min-w-0 items-start gap-6 ${snapshot.provider ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]" : ""}`}
        >
          <legend className="sr-only">{ui("Edit your profile")}</legend>
          <DashboardSection
            className="h-auto lg:sticky lg:top-28"
            title="Your account"
            description="Your sign-in identity and display name."
            icon={UserRound}
          >
            <div className="flex flex-col gap-5">
              <FormField
                htmlFor="account-name"
                label={ui("Full name")}
                error={errors.fullName?.message}
              >
                <Input
                  id="account-name"
                  autoComplete="name"
                  aria-invalid={!!errors.fullName}
                  {...form.register("fullName")}
                />
              </FormField>
              <FormField htmlFor="account-email" label={ui("Email")}>
                <Input
                  id="account-email"
                  type="email"
                  value={snapshot.user.email}
                  readOnly
                />
                <p className="text-muted-foreground mt-2 text-xs">
                  {ui("Your sign-in email cannot be changed here.")}
                </p>
              </FormField>
            </div>
          </DashboardSection>
          {snapshot.provider && (
            <DashboardSection
              className="h-auto"
              title="Your business"
              description="Keep your provider information up to date."
              icon={Building2}
            >
              <div className="flex flex-col gap-5">
                {fields.map(({ name, label }) => (
                  <FormField
                    key={name}
                    htmlFor={`account-${name}`}
                    label={ui(label)}
                    error={errors.provider?.[name]?.message}
                  >
                    <Input
                      id={`account-${name}`}
                      type={
                        name === "whatsappNumber" || name === "phoneNumber"
                          ? "tel"
                          : "text"
                      }
                      aria-invalid={!!errors.provider?.[name]}
                      {...form.register(`provider.${name}`)}
                    />
                  </FormField>
                ))}
                <FormField
                  htmlFor="account-experience"
                  label={ui("Years of experience")}
                  error={errors.provider?.yearsOfExperience?.message}
                >
                  <Input
                    id="account-experience"
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    aria-invalid={!!errors.provider?.yearsOfExperience}
                    {...form.register("provider.yearsOfExperience", {
                      setValueAs: (value) =>
                        value === "" || value == null ? null : Number(value),
                    })}
                  />
                </FormField>
                <FormField
                  htmlFor="account-bio"
                  label={ui("About your business")}
                  error={errors.provider?.bio?.message}
                >
                  <textarea
                    id="account-bio"
                    aria-invalid={!!errors.provider?.bio}
                    {...form.register("provider.bio")}
                  />
                </FormField>
                <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                  <input
                    type="checkbox"
                    className="accent-primary mt-1 size-5 shrink-0"
                    {...form.register("provider.contactConsent")}
                  />
                  {ui(
                    "Allow visitors to contact my business through WhatsApp.",
                  )}
                </label>
              </div>
            </DashboardSection>
          )}
        </fieldset>
        {identityChanged && (
          <p
            role="status"
            className="border-border bg-muted/40 rounded-2xl border p-4 text-sm leading-relaxed"
          >
            {ui(
              "Changing your business name requires a new review. Your listings are preserved and public visibility resumes after approval.",
            )}
          </p>
        )}
        {mutation.isError && (
          <ErrorState
            title={ui("Couldn't save your profile.")}
            description={getErrorMessage(mutation.error)}
          />
        )}
        <div className="border-border bg-background sticky bottom-24 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm md:bottom-4">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || mutation.isPending}
            onClick={() =>
              guard.guardNavigation(() => form.reset(valuesFor(snapshot)))
            }
          >
            {ui("Discard changes")}
          </Button>
          <Button type="submit" disabled={!isDirty || mutation.isPending}>
            {ui(mutation.isPending ? "Saving…" : "Save profile")}
          </Button>
        </div>
      </form>
      <NavigationGuardDialog
        open={guard.isDialogOpen}
        message={guard.message}
        onConfirm={() => {
          form.reset(valuesFor(snapshot));
          guard.confirmNavigation();
        }}
        onCancel={guard.cancelNavigation}
      />
    </div>
  );
}
