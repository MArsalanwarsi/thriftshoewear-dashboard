"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { userDisplayName } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * StaffActionDialog provides a shared modal shell for Super Admin user & access workflows.
 */
export function StaffActionDialog({
  user,
  open,
  onOpenChange,
  onSubmit,
  title,
  icon: IconComp,
  iconClassName,
  titleClassName,
  description,
  summaryExtra,
  summaryRight,
  isSuperAdmin = false,
  superAdminNotice = "Super Admin privileges are required to perform this action.",
  loading = false,
  confirmLabel = "Confirm",
  confirmVariant = "default",
  confirmClassName,
  maxWidthClass = "sm:max-w-lg",
  children,
}) {
  if (!user) return null;

  const displayName = userDisplayName(user);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(maxWidthClass, "max-h-[90vh] flex flex-col")}>
        <form onSubmit={onSubmit} className="flex flex-col gap-4 overflow-hidden">
          <DialogHeader>
            <DialogTitle className={cn("flex items-center gap-2", titleClassName)}>
              {IconComp && <IconComp className={cn("size-5", iconClassName)} />}
              {title}
            </DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto pr-1 text-sm">
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
              <div className="space-y-0.5 min-w-0">
                <div className="truncate font-semibold text-foreground">{displayName}</div>
                <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                {summaryExtra}
              </div>
              {summaryRight}
            </div>

            {children}

            {!isSuperAdmin && (
              <InlineAlertBanner variant="error">{superAdminNotice}</InlineAlertBanner>
            )}
          </div>

          <DialogFooter className="gap-2 border-t pt-3 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={confirmVariant}
              className={confirmClassName}
              disabled={loading || !isSuperAdmin}
            >
              {loading && <Spinner className="mr-2 size-4" />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default StaffActionDialog;
