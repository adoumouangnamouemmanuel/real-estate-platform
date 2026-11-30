import { getServerUi } from "@/lib/server-locale";
import { UiText } from "@/components/common/UiText";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Forgot password") + " | " + APP_NAME,
    description: ui("Reset your {{brand}} account password.", {
      brand: APP_NAME,
    }),
  };
}

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      description="Enter your email and we'll send you a reset link"
      footer={
        <Link
          href={ROUTES.LOGIN}
          className="text-primary hover:text-foreground font-semibold underline underline-offset-4"
        >
          <UiText text={"Back to sign in"} />
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
