"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { InvalidResetLink } from "@/components/auth/InvalidResetLink";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Loading } from "@/components/common/Loading";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ROUTES } from "@/constants/routes";
import { getErrorMessage } from "@/lib/errors";
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/lib/validation/auth";
import { withPasswordMatchResolver } from "@/lib/validation/withPasswordMatchResolver";
import { authService } from "@/services";

interface ResetPasswordFormProps {
  token: string;
}

type TokenStatus = "checking" | "valid" | "invalid" | "expired" | "error";

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const ui = useUi();
  const router = useRouter();
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>("checking");
  const [formError, setFormError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    authService
      .validateResetToken(token)
      .then((result) => {
        if (cancelled) return;
        setTokenStatus(
          result.valid ? "valid" : result.expired ? "expired" : "invalid",
        );
      })
      .catch(() => {
        if (!cancelled) setTokenStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: withPasswordMatchResolver(resetPasswordSchema),
  });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);

    try {
      await authService.resetPassword({ token, password: values.password });
      // Force a fresh sign-in with the new password rather than auto-authenticating —
      // a password reset should invalidate whatever session state existed before it.
      router.push(`${ROUTES.LOGIN}?reset=success`);
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  }

  if (tokenStatus === "checking") {
    return <Loading />;
  }
  if (tokenStatus === "error")
    return (
      <div role="alert">
        <p>
          <UiText text={"Could not check this reset link. Please try again."} />
        </p>
        <Button
          onClick={() => {
            setTokenStatus("checking");
            setAttempt((value) => value + 1);
          }}
        >
          <UiText text={"Retry"} />
        </Button>
      </div>
    );

  if (tokenStatus === "invalid" || tokenStatus === "expired") {
    return <InvalidResetLink reason={tokenStatus} />;
  }

  // `method="post"` keeps a pre-hydration native submit out of the URL — see
  // the full explanation in LoginForm. This form carries both the new password
  // and the reset token, so the leak would be doubly sensitive.
  return (
    <form
      method="post"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormField
        label={ui("New password")}
        htmlFor="reset-password"
        error={errors.password?.message}
      >
        <PasswordInput
          id="reset-password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          {...register("password")}
        />
      </FormField>

      <FormField
        label={ui("Confirm new password")}
        htmlFor="reset-confirm-password"
        error={errors.confirmPassword?.message}
      >
        <PasswordInput
          id="reset-confirm-password"
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
          {...register("confirmPassword")}
        />
      </FormField>

      {formError && (
        <p role="alert" className="text-destructive text-sm">
          <UiText text={formError} />
        </p>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? ui("Resetting…") : ui("Reset password")}
      </Button>
    </form>
  );
}
