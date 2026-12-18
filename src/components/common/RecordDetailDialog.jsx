"use client";

import * as React from "react";
import { isSafeInputUrl } from "@/lib/sanitize";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Reusable modal displaying record metadata, safe media preview, custom sections,
 * and action controls so directory tables can stay minimal and uncluttered.
 */
export function RecordDetailDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  badges,
  imageUrl,
  imageAlt = "",
  fields = [],
  children,
  footer,
  maxWidthClass = "max-w-2xl",
}) {
  const safeImg =
    typeof imageUrl === "string" && isSafeInputUrl(imageUrl.trim(), { allowRelative: true })
      ? imageUrl.trim()
      : "";

  const visibleFields = Array.isArray(fields)
    ? fields.filter((f) => f && f.value !== undefined && f.value !== null && f.value !== "")
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${maxWidthClass} max-h-[90vh] overflow-y-auto`}>
        <DialogHeader>
          <div className="flex items-start gap-4 pr-6">
            {safeImg && (
              <div className="size-14 shrink-0 overflow-hidden rounded-md border bg-muted">
                <img
                  src={safeImg}
                  alt={imageAlt || String(title || "Preview")}
                  className="size-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle className="text-xl font-bold leading-tight break-words">
                {title || "Record Details"}
              </DialogTitle>
              {subtitle && (
                <DialogDescription className="text-xs break-words">{subtitle}</DialogDescription>
              )}
              {badges && <div className="flex flex-wrap items-center gap-1.5 pt-1">{badges}</div>}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 pt-1 text-sm">
          {visibleFields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-4">
              {visibleFields.map((field, idx) => (
                <div
                  key={`${field.label}-${idx}`}
                  className={field.fullWidth ? "sm:col-span-2" : undefined}
                >
                  <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {field.label}
                  </div>
                  <div
                    className={`mt-0.5 text-foreground break-words ${
                      field.mono ? "font-mono text-xs" : "text-sm font-medium"
                    }`}
                  >
                    {field.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {children}
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">{footer}</div>
          <Button variant="outline" size="sm" onClick={() => onOpenChange?.(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RecordDetailDialog;
