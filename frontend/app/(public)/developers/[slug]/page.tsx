import { getServerUi } from "@/lib/server-locale";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isAxiosError } from "axios";
import { z } from "zod";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

import { DeveloperProfileView } from "@/components/developer/DeveloperProfileView";
import { APP_NAME } from "@/constants/config";
import { developerService } from "@/services";
import { socialMetadata } from "@/lib/socialMetadata";

interface DeveloperProfilePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: DeveloperProfilePageProps): Promise<Metadata> {
  const ui = await getServerUi();
  const { slug } = await params;

  try {
    const developer = await developerService.getDeveloperBySlug(slug);
    return socialMetadata({
      title: developer.name,
      description: developer.bio,
      path: `/developers/${encodeURIComponent(developer.id)}`,
      image: developer.logoUrl || developer.coverImageUrl,
    });
  } catch {
    return { title: ui("Developer not found") + " | " + APP_NAME };
  }
}

export default async function DeveloperProfilePage({
  params,
  searchParams,
}: DeveloperProfilePageProps) {
  const { slug } = await params;
  const ui = await getServerUi();
  const raw = await searchParams;
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .catch(1)
    .parse(Array.isArray(raw.page) ? raw.page[0] : (raw.page ?? 1));

  const developer = await developerService
    .getDeveloperBySlug(slug)
    .catch((error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 404) notFound();
      throw error;
    });

  const activeListingsResult = await developerService.getDeveloperListings(
    developer.id,
    { page },
  );

  return (
    <DeveloperProfileView
      developer={developer}
      activeListings={activeListingsResult.items}
      pagination={
        activeListingsResult.totalPages > 1 && (
          <nav
            aria-label={ui("Pagination")}
            className="flex flex-wrap items-center justify-center gap-4 pt-4"
          >
            {page > 1 && (
              <Link
                href={`?page=${page - 1}#provider-listings`}
                aria-label={ui("Previous page")}
                className={buttonVariants({ variant: "outline", size: "icon" })}
              >
                <ArrowLeft aria-hidden />
              </Link>
            )}
            <span className="text-muted-foreground text-sm">
              {ui("Page ")}
              {page}
              {ui(" of ")}
              {activeListingsResult.totalPages}
            </span>
            {page < activeListingsResult.totalPages && (
              <Link
                href={`?page=${page + 1}#provider-listings`}
                aria-label={ui("Next page")}
                className={buttonVariants({ variant: "outline", size: "icon" })}
              >
                <ArrowRight aria-hidden />
              </Link>
            )}
          </nav>
        )
      }
    />
  );
}
