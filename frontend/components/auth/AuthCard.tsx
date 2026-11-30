import { UiText } from "@/components/common/UiText";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, House } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";

import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { HERO_IMAGE_URL } from "@/lib/demoImagery";

interface AuthCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Shared centered-card shell for login/register/forgot-password/reset-password. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <div className="premium-auth bg-background flex min-h-dvh flex-1 flex-col">
      <header className="border-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-8">
        <Link
          href={ROUTES.HOME}
          className="flex min-h-11 items-center gap-2.5 text-xl font-semibold tracking-tight"
        >
          <span className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-2xl">
            <House className="size-5" aria-hidden />
          </span>
          {APP_NAME}
        </Link>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 lg:grid-cols-2">
        <aside className="bg-muted relative mx-5 mt-5 h-48 overflow-hidden rounded-[2rem] sm:mx-8 sm:h-60 lg:m-6 lg:h-auto">
          <Image
            src={HERO_IMAGE_URL}
            alt=""
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          <div className="absolute inset-x-5 bottom-5 rounded-2xl bg-white p-4 text-black sm:inset-x-8 sm:bottom-8 lg:rounded-3xl lg:p-7">
            <p className="mb-3 text-xs font-semibold tracking-widest uppercase">
              Lumavok Real State
            </p>
            <h2 className="text-xl leading-tight font-semibold tracking-tight lg:text-3xl">
              <UiText text="Your next chapter starts with a space." />
            </h2>
            <p className="mt-3 hidden text-sm leading-relaxed text-neutral-600 lg:block">
              <UiText text="Discover properties, save your favorites and connect with the people behind them." />
            </p>
            <p className="mt-2 text-xs text-neutral-600 lg:mt-5">
              <UiText text="Illustrative photography" />
            </p>
          </div>
        </aside>
        <div className="flex min-w-0 flex-col justify-center px-5 py-8 sm:px-12 lg:px-16 lg:py-12">
          <div className="mx-auto flex w-full max-w-md flex-col gap-7">
            <Link
              href={ROUTES.PROPERTIES}
              className="text-muted-foreground hover:text-foreground flex min-h-11 w-fit items-center gap-2 text-sm"
            >
              <ArrowLeft className="size-4" aria-hidden />
              <UiText text="Back to properties" />
            </Link>
            <div className="flex flex-col gap-3">
              <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                <UiText text={title} />
              </h1>
              {description && (
                <p className="text-muted-foreground leading-relaxed">
                  <UiText text={description} />
                </p>
              )}
            </div>
            {children}
            {footer && (
              <div className="border-border border-t pt-6 text-center text-sm">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
