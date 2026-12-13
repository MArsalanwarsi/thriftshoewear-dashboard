import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

/**
 * TableSkeleton renders standardized loading placeholder rows inside <TableBody>.
 */
export function TableSkeleton({ rows = 5, columns = 5, fullRow = false }) {
  return Array.from({ length: rows }).map((_, rIdx) => (
    <TableRow key={rIdx}>
      {fullRow ? (
        <TableCell colSpan={columns}>
          <Skeleton className="h-6 w-full" />
        </TableCell>
      ) : (
        Array.from({ length: columns }).map((__, cIdx) => (
          <TableCell key={cIdx}>
            <Skeleton className="h-4 w-full" />
          </TableCell>
        ))
      )}
    </TableRow>
  ));
}

/**
 * CardGridSkeleton renders standardized loading cards for grid views (Features, SiteAssets).
 */
export function CardGridSkeleton({ count = 6, aspect = "card", className }) {
  return (
    <div
      className={cn(
        aspect === "square"
          ? "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
          : "grid gap-4 md:grid-cols-2 xl:grid-cols-3",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn("w-full rounded-xl", aspect === "square" ? "aspect-square" : "h-36")}
        />
      ))}
    </div>
  );
}

/**
 * AdminEmptyState wraps ui/empty.jsx for consistent empty views across tables, cards, and dashed boxes.
 */
export function AdminEmptyState({
  icon: IconComp,
  title,
  description,
  action,
  variant = "card",
  colSpan = 6,
  className,
}) {
  const emptyBody = (
    <Empty
      className={cn(
        variant === "dashed-inline" && "border border-dashed py-8",
        variant === "table-row" && "border-0 p-6",
        className,
      )}
    >
      <EmptyHeader>
        {IconComp && (
          <EmptyMedia variant="icon">
            <IconComp className="size-5 text-muted-foreground" />
          </EmptyMedia>
        )}
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );

  if (variant === "table-row") {
    return (
      <TableRow>
        <TableCell colSpan={colSpan} className="h-44 text-center">
          {emptyBody}
        </TableCell>
      </TableRow>
    );
  }

  return emptyBody;
}
