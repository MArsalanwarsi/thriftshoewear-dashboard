"use client";

import * as React from "react";
import { LockKeyhole, ShieldCheck, Truck } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { CANCELLATION_REASONS, COURIER_OPTIONS } from "@/config/orderConstants";
import { humanize } from "@/lib/format";
import { isSafeInputUrl, sanitizePlainText } from "@/lib/sanitize";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { toast } from "sonner";

const DEFAULT_COURIERS = COURIER_OPTIONS;
const DEFAULT_CANCELLATION_REASONS = CANCELLATION_REASONS.map((label) => ({
  value: label,
  label,
}));

/**
 * ConfirmActionDialog wraps Radix AlertDialog cleanly for async confirmations.
 */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  confirmVariant = "destructive",
  loading = false,
  confirmDisabled = false,
  onConfirm,
  children,
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !loading) onOpenChange?.(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={loading || confirmDisabled}
            onClick={(e) => {
              e.preventDefault();
              onConfirm?.();
            }}
            className={
              confirmVariant === "destructive"
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : undefined
            }
          >
            {loading && <Spinner className="mr-2 size-3.5" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CourierDispatchForm({
  orderNumber,
  initialCourier,
  initialTrackingNumber,
  initialTrackingUrl,
  normalizedCouriers,
  loading,
  onOpenChange,
  onSubmit,
}) {
  const [courier, setCourier] = React.useState(
    initialCourier || normalizedCouriers[0]?.value || "trax",
  );
  const [trackingNumber, setTrackingNumber] = React.useState(initialTrackingNumber || "");
  const [trackingUrl, setTrackingUrl] = React.useState(initialTrackingUrl || "");

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTrackingNumber = sanitizePlainText(trackingNumber, { maxLength: 80 });
    const cleanTrackingUrl = sanitizePlainText(trackingUrl, { maxLength: 500 });
    if (!cleanTrackingNumber) {
      toast.error("Tracking number is required.");
      return;
    }
    if (cleanTrackingUrl && !isSafeInputUrl(cleanTrackingUrl, { allowRelative: false })) {
      toast.error("Tracking URL must start with http:// or https://");
      return;
    }
    onSubmit?.({ courier, trackingNumber: cleanTrackingNumber, trackingUrl: cleanTrackingUrl });
  };

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={handleSubmit}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            Dispatch Order {orderNumber ? `#${orderNumber}` : ""}
          </DialogTitle>
          <DialogDescription>
            Assign the courier provider and tracking details to mark this order as shipped.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="dispatch-courier">Courier Service *</Label>
            <Select value={courier} onValueChange={setCourier} disabled={loading}>
              <SelectTrigger id="dispatch-courier">
                <SelectValue placeholder="Select courier" />
              </SelectTrigger>
              <SelectContent>
                {normalizedCouriers.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dispatch-tracking-number">Tracking Number *</Label>
            <Input
              id="dispatch-tracking-number"
              required
              placeholder="e.g. TRX-998877 or LEO-123456"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dispatch-tracking-url">Tracking URL (Optional)</Label>
            <Input
              id="dispatch-tracking-url"
              type="url"
              placeholder="https://track.trax.pk/..."
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              disabled={loading}
            />
            <p className="text-[11px] text-muted-foreground">
              If omitted, the backend will auto-generate the standard tracking link for{" "}
              {humanize(courier)}.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !trackingNumber.trim()}>
            {loading && <Spinner className="mr-2 size-4" />}
            Confirm Dispatch
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/**
 * CourierDispatchDialog unifies shipping carrier + tracking intake across OrdersPage, OrderDetailPage, and ResourcePage.
 */
export function CourierDispatchDialog({
  open,
  onOpenChange,
  orderNumber,
  initialCourier = DEFAULT_COURIERS[0]?.value || "trax",
  initialTrackingNumber = "",
  initialTrackingUrl = "",
  couriers = DEFAULT_COURIERS,
  loading = false,
  onSubmit,
}) {
  const normalizedCouriers = React.useMemo(
    () => couriers.map((item) => (typeof item === "string" ? { value: item, label: item } : item)),
    [couriers],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <CourierDispatchForm
          key={`${orderNumber || "order"}-${initialTrackingNumber}`}
          orderNumber={orderNumber}
          initialCourier={initialCourier}
          initialTrackingNumber={initialTrackingNumber}
          initialTrackingUrl={initialTrackingUrl}
          normalizedCouriers={normalizedCouriers}
          loading={loading}
          onOpenChange={onOpenChange}
          onSubmit={onSubmit}
        />
      )}
    </Dialog>
  );
}

function CancelOrderBody({ orderNumber, normalizedReasons, loading, onConfirm }) {
  const [reasonCode, setReasonCode] = React.useState(normalizedReasons[0]?.value || "");
  const [customReason, setCustomReason] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const isOther = reasonCode === "other" || reasonCode === "Other administrative reason";
  const selectedLabel = normalizedReasons.find((r) => r.value === reasonCode)?.label || reasonCode;
  const cleanCustomReason = sanitizePlainText(customReason, { maxLength: 200 });
  const finalReason = isOther && cleanCustomReason ? cleanCustomReason : selectedLabel;

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle className="text-destructive">
          Cancel Order {orderNumber ? `#${orderNumber}` : ""}?
        </AlertDialogTitle>
        <AlertDialogDescription>
          Restores 1-of-1 thrift stock where applicable and notifies the customer.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div className="space-y-3 py-2">
        <div className="space-y-1.5">
          <Label htmlFor="cancel-order-reason">Cancellation Reason *</Label>
          <Select value={reasonCode} onValueChange={setReasonCode} disabled={loading}>
            <SelectTrigger id="cancel-order-reason">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {normalizedReasons.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isOther && (
          <div className="space-y-1.5">
            <Label htmlFor="cancel-custom-reason">Specify Reason *</Label>
            <Input
              id="cancel-custom-reason"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Enter reason..."
              disabled={loading}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="cancel-order-notes">Internal Notes (Optional)</Label>
          <Textarea
            id="cancel-order-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional internal audit note..."
            disabled={loading}
          />
        </div>
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={loading}>Keep Order</AlertDialogCancel>
        <AlertDialogAction
          disabled={loading || !finalReason}
          onClick={(e) => {
            e.preventDefault();
            onConfirm?.({
              reasonCode,
              reason: finalReason,
              notes: sanitizePlainText(notes, { multiline: true, maxLength: 500 }),
            });
          }}
          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
        >
          {loading && <Spinner className="mr-2 size-3.5" />}
          Cancel Order
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}

/**
 * CancelOrderDialog unifies order cancellation with structured reasons across OrdersPage & OrderDetailPage.
 */
export function CancelOrderDialog({
  open,
  onOpenChange,
  orderNumber,
  reasons = DEFAULT_CANCELLATION_REASONS,
  loading = false,
  onConfirm,
}) {
  const normalizedReasons = React.useMemo(
    () => reasons.map((item) => (typeof item === "string" ? { value: item, label: item } : item)),
    [reasons],
  );

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !loading && onOpenChange?.(false)}>
      {open && (
        <CancelOrderBody
          key={orderNumber || "cancel"}
          orderNumber={orderNumber}
          normalizedReasons={normalizedReasons}
          loading={loading}
          onConfirm={onConfirm}
        />
      )}
    </AlertDialog>
  );
}

function SuperAdminAuthForm({
  title,
  description,
  icon,
  inputId,
  type = "password",
  confirmLabel,
  confirmVariant,
  loading,
  error,
  onOpenChange,
  onConfirm,
}) {
  const [password, setPassword] = React.useState("");
  const IconComp = icon === "lock" ? LockKeyhole : ShieldCheck;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password) return;
    onConfirm?.(password);
  };

  return (
    <DialogContent className="sm:max-w-md">
      <form onSubmit={handleSubmit}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IconComp className="size-5 text-primary" />
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-3 py-4">
          <div className="space-y-2">
            <Label htmlFor={inputId}>Super Admin Password *</Label>
            <Input
              id={inputId}
              type={type}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password to authorize"
              disabled={loading}
              required
            />
          </div>
          {error && <InlineAlertBanner variant="error">{error}</InlineAlertBanner>}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button type="submit" variant={confirmVariant} disabled={loading || !password}>
            {loading && <Spinner className="mr-2 size-4" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

/**
 * SuperAdminAuthDialog centralizes password re-entry gates shared across FeaturesPage & LogsPage.
 */
export function SuperAdminAuthDialog({
  open,
  onOpenChange,
  title = "Confirm Super Admin Password",
  description,
  icon = "shield",
  inputId = "superadmin-password-confirm",
  type = "password",
  confirmLabel = "Confirm",
  confirmVariant = "default",
  loading = false,
  error = "",
  onConfirm,
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange?.(next)}>
      {open && (
        <SuperAdminAuthForm
          key={title}
          title={title}
          description={description}
          icon={icon}
          inputId={inputId}
          type={type}
          confirmLabel={confirmLabel}
          confirmVariant={confirmVariant}
          loading={loading}
          error={error}
          onOpenChange={onOpenChange}
          onConfirm={onConfirm}
        />
      )}
    </Dialog>
  );
}
