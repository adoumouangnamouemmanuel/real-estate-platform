import { getServerUi } from "@/lib/server-locale";
import { UiText } from "@/components/common/UiText";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Create an account") + " | " + APP_NAME,
    description: ui("Create a free {{brand}} account.", { brand: APP_NAME }),
  };
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string }>;
}) {
  const { account } = await searchParams;
  return (
    <AuthCard
      title="Create your account"
      description="Browse and save properties across African markets"
      footer={
        <>
          <UiText text={"Already have an account?"} />{" "}
          <Link
            href={ROUTES.LOGIN}
            className="font-medium text-white underline underline-offset-2 hover:text-white/80"
          >
            <UiText text={"Sign in"} />
          </Link>
        </>
      }
    >
      <RegisterForm
        defaultRole={account === "provider" ? "PROPERTY_DEVELOPER" : "USER"}
      />
    </AuthCard>
  );
}
