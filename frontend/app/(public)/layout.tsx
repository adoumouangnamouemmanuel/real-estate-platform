import { Suspense } from "react";
import { SkipToContentLink } from "@/components/common/SkipToContentLink";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PublicMobileNav } from "@/components/layout/PublicMobileNav";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="marketplace flex min-h-dvh flex-1 flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      {/* The dashboard shell has had this since Stage 6; the public site never
          did, so a keyboard visitor tabbed through the wordmark, four nav
          links and the display controls on every single page before reaching
          content. Same component, same target contract. */}
      <SkipToContentLink targetId="main-content" />
      <Suspense>
        <Navbar />
      </Suspense>
      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
        {children}
      </main>
      <Footer />
      <PublicMobileNav />
    </div>
  );
}
