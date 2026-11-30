"use client";
import { UiText, useUi } from "@/components/common/UiText";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const MAX_NUMBERED_PAGES = 7;

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: PaginationProps) {
  const ui = useUi();
  if (totalPages <= 1) return null;

  const pages =
    totalPages <= MAX_NUMBERED_PAGES
      ? Array.from({ length: totalPages }, (_, index) => index + 1)
      : null;

  return (
    <nav
      aria-label={ui("Pagination")}
      className="flex items-center justify-center gap-1"
    >
      <Button
        variant="outline"
        size="icon"
        aria-label={ui("Previous page")}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft />
      </Button>

      {pages ? (
        pages.map((pageNumber) => (
          <Button
            key={pageNumber}
            variant={pageNumber === page ? "default" : "outline"}
            size="icon"
            aria-current={pageNumber === page ? "page" : undefined}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </Button>
        ))
      ) : (
        <span className="text-muted-foreground px-3 text-sm" aria-live="polite">
          <UiText text={"Page "} />
          {page}
          <UiText text={" of "} />
          {totalPages}
        </span>
      )}

      <Button
        variant="outline"
        size="icon"
        aria-label={ui("Next page")}
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <ChevronRight />
      </Button>
    </nav>
  );
}
