import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2 } from "lucide-react";
import { UiText } from "@/components/common/UiText";
import { CategoryNavigation } from "@/components/search/CategoryNavigation";
import { PropertyCollection } from "@/components/property/PropertyCollection";
import { PROPERTY_CATEGORIES } from "@/constants/categories";
import { getCategoryImageUrl, HERO_IMAGE_URL } from "@/lib/demoImagery";
import { propertyService } from "@/services";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { items } = await propertyService.getProperties({ pageSize: 24 });
  const collections = [
    { title: "New on Lumavok", properties: items, href: "/properties" },
    {
      title: "Properties for sale",
      properties: items.filter((property) => property.listingType === "SALE"),
      href: "/properties?listingType=SALE",
    },
    {
      title: "Spaces to rent",
      properties: items.filter((property) => property.listingType === "RENT"),
      href: "/properties?listingType=RENT",
    },
    {
      title: "Land and room to grow",
      properties: items.filter((property) => property.category === "land"),
      href: "/properties?category=land",
    },
    {
      title: "Commercial spaces",
      properties: items.filter(
        (property) => property.category === "commercial",
      ),
      href: "/properties?category=commercial",
    },
    {
      title: "Offices for your team",
      properties: items.filter((property) => property.category === "office"),
      href: "/properties?category=office",
    },
  ];
  return (
    <div className="min-w-0 pb-8">
      <h1 className="sr-only">
        <UiText text="Find your next home across African markets." />
      </h1>
      <div className="container-page border-border border-b lg:hidden">
        <CategoryNavigation variant="pills" />
      </div>
      <div className="container-page hidden pt-7 pb-2 lg:block">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[1.3125rem] font-semibold tracking-tight">
            <UiText text="Find your kind of space" />
          </h2>
          <span className="text-muted-foreground text-[0.6875rem]">
            <UiText text="Illustrative photography" />
          </span>
        </div>
        <div className="grid grid-cols-6 gap-4">
          {[
            {
              value: undefined,
              label: "All properties",
              image: HERO_IMAGE_URL,
            },
            ...PROPERTY_CATEGORIES.map((category) => ({
              ...category,
              image: getCategoryImageUrl(category.value),
            })),
          ].map((category) => (
            <Link
              key={category.value ?? "all"}
              href={
                category.value
                  ? "/properties?category=" + category.value
                  : "/properties"
              }
              className="group focus-visible:ring-ring/50 min-w-0 rounded-2xl outline-none focus-visible:ring-3"
            >
              <div className="bg-muted relative aspect-[16/9] overflow-hidden rounded-[20px]">
                <Image
                  src={category.image}
                  alt=""
                  fill
                  sizes="16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <p className="mt-2.5 px-1 text-[0.8125rem] font-semibold">
                <UiText text={category.label} />
              </p>
            </Link>
          ))}
        </div>
      </div>
      <div className="container-page flex min-w-0 flex-col gap-8 pt-5 sm:gap-10 lg:pt-9">
        {items.length ? (
          collections
            .filter(
              (collection, index) =>
                index === 0 || collection.properties.length >= 2,
            )
            .map((collection, index) => (
              <PropertyCollection
                key={collection.title}
                {...collection}
                priority={index === 0}
              />
            ))
        ) : (
          <section className="border-border flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-16 text-center">
            <Building2 className="text-muted-foreground size-10" />
            <h2 className="text-xl font-semibold">
              <UiText text="New possibilities are on their way" />
            </h2>
            <p className="text-muted-foreground text-sm">
              <UiText text="Explore property types or meet the people behind the listings." />
            </p>
            <Link
              href="/developers"
              className="text-primary min-h-11 rounded-lg px-4 py-3 text-sm font-semibold underline"
            >
              <UiText text="Meet the providers" />
            </Link>
          </section>
        )}
        <section className="border-border bg-muted/30 my-3 flex flex-wrap items-center justify-between gap-5 rounded-2xl border px-6 py-6 sm:px-8">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              <UiText text="Have a property to list?" />
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              <UiText text="Put your space in front of people planning their next move." />
            </p>
          </div>
          <Link
            href="/register?account=provider"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-12 items-center gap-3 rounded-xl px-5 text-sm font-semibold"
          >
            <UiText text="List your property" />
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
