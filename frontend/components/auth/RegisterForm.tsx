"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { useLocations } from "@/hooks/useLocations";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { getPostLoginDestination } from "@/lib/authRedirect";
import { getErrorMessage } from "@/lib/errors";
import { registerSchema, type RegisterValues } from "@/lib/validation/auth";
import { withPasswordMatchResolver } from "@/lib/validation/withPasswordMatchResolver";
import { authService } from "@/services";

export function RegisterForm({
  defaultRole = "USER",
}: {
  defaultRole?: "USER" | "PROPERTY_DEVELOPER";
}) {
  const ui = useUi();
  const locations = useLocations();
  const router = useRouter();
  const { setAuth } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: withPasswordMatchResolver(registerSchema),
    defaultValues: { role: defaultRole },
  });

  const role = useWatch({ control, name: "role" });
  async function onSubmit(values: RegisterValues) {
    setFormError(null);

    try {
      const session = await authService.register(values);
      // Auto-login after registration — low-friction onboarding matches the
      // product's public-access-first philosophy (docs/ARCHITECTURE.md §1).
      setAuth(session.user, session.accessToken);
      router.push(getPostLoginDestination(session.user));
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  }

  // `method="post"` keeps a pre-hydration native submit out of the URL — see
  // the full explanation in LoginForm.
  return (
    <form
      method="post"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormField label={ui("Account type")} htmlFor="register-role">
        <select
          id="register-role"
          className="border-input rounded-md border p-2"
          {...register("role")}
        >
          <option value="USER">
            <UiText text={"Property seeker"} />
          </option>
          <option value="PROPERTY_DEVELOPER">
            <UiText text={"Developer or agent"} />
          </option>
        </select>
      </FormField>
      {role === "PROPERTY_DEVELOPER" && (
        <>
          <FormField
            label={ui("Business name")}
            htmlFor="register-business"
            error={errors.businessName?.message}
          >
            <Input id="register-business" {...register("businessName")} />
          </FormField>
          <FormField
            label={ui("City of operation")}
            htmlFor="register-city"
            error={errors.city?.message}
          >
            <Input
              id="register-city"
              list="register-city-options"
              maxLength={100}
              placeholder={ui("Choose a suggestion or type your city")}
              {...register("city")}
            />
            <datalist id="register-city-options">
              {locations.data?.map((city) => (
                <option key={city.id} value={city.name} />
              ))}
            </datalist>
          </FormField>
          <FormField
            label={ui("WhatsApp number with country code")}
            htmlFor="register-phone"
            error={errors.whatsappNumber?.message}
          >
            <Input
              id="register-phone"
              type="tel"
              placeholder="+226..."
              {...register("whatsappNumber")}
            />
          </FormField>
          <label>
            <input type="checkbox" {...register("contactConsent")} />
            <UiText
              text={" I agree to receive property inquiries on this number."}
            />
          </label>
          {errors.contactConsent && (
            <p role="alert">{errors.contactConsent.message}</p>
          )}
          <p className="text-muted-foreground text-sm">
            <UiText
              text={
                "You can prepare drafts immediately. Lumavok reviews your provider application before listings can be published."
              }
            />
          </p>
        </>
      )}
      <FormField
        label={ui("Full name")}
        htmlFor="register-name"
        error={errors.fullName?.message}
      >
        <Input
          id="register-name"
          autoComplete="name"
          aria-invalid={!!errors.fullName}
          {...register("fullName")}
        />
      </FormField>

      <FormField
        label={ui("Email")}
        htmlFor="register-email"
        error={errors.email?.message}
      >
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          {...register("email")}
        />
      </FormField>

      <FormField
        label={ui("Password")}
        htmlFor="register-password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="register-password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          {...register("password")}
        />
      </FormField>

      <FormField
        label={ui("Confirm password")}
        htmlFor="register-confirm-password"
        error={errors.confirmPassword?.message}
      >
        <PasswordInput
          id="register-confirm-password"
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
          {...register("confirmPassword")}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="register-terms"
          className="flex items-start gap-2 text-sm"
        >
          {/* This field predates FormField's layout and can't use it — the
              control sits inside its label rather than beside it. The error
              association is therefore wired by hand, following the same
              contract FormField applies everywhere else: id derived from the
              control id, referenced only while the error exists. */}
          <Checkbox
            id="register-terms"
            className="mt-0.5"
            aria-invalid={!!errors.acceptTerms}
            aria-describedby={
              errors.acceptTerms ? "register-terms-error" : undefined
            }
            {...register("acceptTerms")}
          />
          <span>
            <UiText
              text={"I agree to the Terms of Service and Privacy Policy."}
            />
          </span>
        </label>
        {errors.acceptTerms?.message && (
          <p
            id="register-terms-error"
            role="alert"
            className="text-destructive text-xs"
          >
            {errors.acceptTerms.message}
          </p>
        )}
      </div>

      {formError && (
        <p role="alert" className="text-destructive text-sm">
          <UiText text={formError} />
        </p>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? ui("Creating account…") : ui("Create account")}
      </Button>
    </form>
  );
}
