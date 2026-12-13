"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * AdminPageHeader standardizes top page headers across all admin list, detail, and form views.
 */
export function AdminPageHeader({
  title,
  description,
  icon: IconComp,
  backHref,
  onBack,
  badges,
  actions,
  meta,
  titleAs = "h1",
  variant = "page",
  className,
}) {
  const Heading = titleAs;

  if (variant === "detail") {
    return (
      <div
        className={cn(
          "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          {backHref ? (
            <Button variant="outline" size="sm" asChild className="mt-0.5 h-8 px-2">
              <Link href={backHref}>
                <ArrowLeft className="mr-1 size-4" />
                Back
              </Link>
            </Button>
          ) : onBack ? (
            <Button
              variant="outline"
              size="icon"
              type="button"
              onClick={onBack}
              className="mt-0.5"
              aria-label="Go back"
            >
              <ArrowLeft className="size-4" />
            </Button>
          ) : null}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Heading className="text-xl font-bold tracking-tight sm:text-2xl">{title}</Heading>
              {badges}
            </div>
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {(actions || meta) && (
          <div className="flex flex-wrap items-center gap-2">
            {meta}
            {actions}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          {backHref && (
            <Button variant="ghost" size="icon" asChild className="size-8 -ml-1">
              <Link href={backHref} aria-label="Go back">
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
          )}
          <Heading className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            {IconComp && <IconComp className="size-6 text-primary" />}
            {title}
          </Heading>
          {badges}
        </div>
        {description && (
          <p className={cn("text-sm text-muted-foreground", backHref && "pl-9")}>{description}</p>
        )}
      </div>
      {(actions || meta) && (
        <div className="flex flex-wrap items-center gap-2">
          {meta}
          {actions}
        </div>
      )}
    </div>
  );
}

export default AdminPageHeader;
