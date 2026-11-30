import { getServerUi } from "@/lib/server-locale";

import { AuthCard } from "@/components/auth/AuthCard";
import { InvalidResetLink } from "@/components/auth/InvalidResetLink";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { APP_NAME } from "@/constants/config";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Reset password") + " | " + APP_NAME,
    description: ui("Choose a new password for your {{brand}} account.", {
      brand: APP_NAME,
    }),
  };
}

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;

  return (
    <AuthCard
      title="Reset your password"
      description="Choose a new password below"
    >
      {token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <InvalidResetLink reason="missing" />
      )}
    </AuthCard>
  );
}
