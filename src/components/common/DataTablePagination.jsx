"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * DataTablePagination standardizes paginated footers across admin lists & media galleries.
 */
export function DataTablePagination({
  page = 1,
  pages = 1,
  total = 0,
  itemCount,
  entityLabel = "records",
  variant = "card-footer",
  hideOnSinglePage = false,
  canPrev,
  canNext,
  onPrev,
  onNext,
  className,
}) {
  if (hideOnSinglePage && pages <= 1) {
    return null;
  }

  const prevEnabled = canPrev ?? page > 1;
  const nextEnabled = canNext ?? page < pages;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground",
        variant === "card-footer" ? "border-t px-4 py-3" : "px-1 pt-2",
        className,
      )}
    >
      <div>
        {typeof itemCount === "number" ? (
          <span>
            Showing <strong className="text-foreground">{itemCount}</strong> of{" "}
            <strong className="text-foreground">{total}</strong> {entityLabel}
          </span>
        ) : (
          <span>
            Page <strong className="text-foreground">{page}</strong> of{" "}
            <strong className="text-foreground">{pages}</strong> ·{" "}
            <strong className="text-foreground">{total}</strong> {entityLabel}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!prevEnabled}
          onClick={onPrev}
          className="h-8 gap-1 px-2.5"
        >
          <ChevronLeft className="size-3.5" />
          Previous
        </Button>
        <span className="min-w-[4.5rem] text-center font-medium tabular-nums text-foreground">
          {page} / {pages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!nextEnabled}
          onClick={onNext}
          className="h-8 gap-1 px-2.5"
        >
          Next
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default DataTablePagination;
