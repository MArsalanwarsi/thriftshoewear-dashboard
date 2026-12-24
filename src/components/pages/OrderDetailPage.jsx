"use client";

import * as React from "react";
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Printer,
  Receipt,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { orderApi } from "@/api/orderApi";
import { formatCurrency, formatDate, humanize } from "@/lib/format";
import { sanitizeSafeUrl } from "@/lib/url";
import StatusBadge from "@/components/StatusBadge";
import { CopyButton } from "@/components/common/CopyButton";
import { CancelOrderDialog, CourierDispatchDialog } from "@/components/common/OrderActionDialogs";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrderDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const token = useSelector((state) => state.auth?.token);

  // Order data states
  const [order, setOrder] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [mutating, setMutating] = React.useState(false);

  // Dialog visibility state
  const [showDispatchDialog, setShowDispatchDialog] = React.useState(false);
  const [showCancelDialog, setShowCancelDialog] = React.useState(false);

  // Fetch Order Details
  const fetchOrder = React.useCallback(async () => {
    if (!token || !id) return;
    try {
      setLoading(true);
      setError(null);
      const res = await orderApi.getOrder(id, token);
      const data = res?.data?.order || res?.data || res?.order;
      if (!data) throw new Error("Order not found");
      setOrder(data);
    } catch (err) {
      setError(err.message || "Failed to load order details");
      toast.error(err.message || "Order not found");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchOrder();
    });
    return () => {
      active = false;
    };
  }, [fetchOrder]);

  // Status Transition Handler
  const handleTransition = async (nextStatus) => {
    try {
      setMutating(true);
      const res = await orderApi.updateOrderStatus(id, { status: nextStatus }, token);
      const updated = res?.data?.order || res?.order;
      if (updated) setOrder(updated);
      else fetchOrder();
      toast.success(`Order advanced to ${humanize(nextStatus)}`);
    } catch (err) {
      toast.error(err.message || "Status update failed");
    } finally {
      setMutating(false);
    }
  };

  // Dispatch Shipment Handler
  const handleDispatchSubmit = async ({ courier, trackingNumber, trackingUrl }) => {
    if (!trackingNumber.trim()) {
      toast.error("Tracking number is required");
      return;
    }

    try {
      setMutating(true);
      const res = await orderApi.updateOrderStatus(
        id,
        {
          status: "shipped",
          courierName: courier,
          trackingNumber: trackingNumber.trim(),
          trackingUrl: trackingUrl.trim() || undefined,
        },
        token,
      );
      const updated = res?.data?.order || res?.order;
      if (updated) setOrder(updated);
      else fetchOrder();
      setShowDispatchDialog(false);
      toast.success(`Order dispatched with ${humanize(courier)}`);
    } catch (err) {
      toast.error(err.message || "Dispatch update failed");
    } finally {
      setMutating(false);
    }
  };

  // Cancel Order Handler
  const handleCancelSubmit = async ({ reason, notes }) => {
    try {
      setMutating(true);
      const res = await orderApi.updateOrderStatus(
        id,
        {
          status: "cancelled",
          reason,
          notes: notes?.trim() || undefined,
        },
        token,
      );
      const updated = res?.data?.order || res?.order;
      if (updated) setOrder(updated);
      else fetchOrder();
      setShowCancelDialog(false);
      toast.success("Order cancelled and stock inventory restored");
    } catch (err) {
      toast.error(err.message || "Cancellation failed");
    } finally {
      setMutating(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-6 w-48" />
        </div>
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-96 md:col-span-2 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center space-y-4">
        <AlertCircle className="size-12 text-destructive/80" />
        <h2 className="text-xl font-bold">Failed to load order</h2>
        <p className="text-sm text-muted-foreground">
          {error || "The requested order could not be located."}
        </p>
        <Button onClick={() => router.push("/orders")} variant="outline">
          <ArrowLeft className="mr-2 size-4" />
          Back to Orders
        </Button>
      </div>
    );
  }

  const customer = order.customerSnapshot || order.user || {};
  const shipping = order.shippingAddress || {};
  const items = order.items || [];
  const totals = order.totals || {};
  const payment = order.payment || {};
  const currentStatus = order.orderStatus;
  const isCancelled = currentStatus === "cancelled";

  // 5-Stage Stepper mapping
  const pipelineSteps = [
    { key: "placed", label: "Placed", icon: Receipt },
    { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
    { key: "packed", label: "Packed", icon: Boxes },
    { key: "shipped", label: "Shipped", icon: Truck },
    { key: "delivered", label: "Delivered", icon: CheckCircle2 },
  ];

  const statusRanks = {
    placed: 1,
    confirmed: 2,
    processing: 2,
    packed: 3,
    shipped: 4,
    delivered: 5,
    cancelled: -1,
  };

  const currentRank = statusRanks[currentStatus] || 1;

  return (
    <div className="space-y-6">
      {/* Top Navigation & Action Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/orders")}
            className="h-8 px-2"
          >
            <ArrowLeft className="size-3.5 mr-1" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold font-mono tracking-tight">{order.orderNumber}</h1>
              <CopyButton
                value={order.orderNumber}
                label="Copy order number"
                successMessage="Order number copied to clipboard"
                className="h-6 w-6"
              />
              <StatusBadge value={currentStatus} />
              <StatusBadge value={payment.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              Placed on {formatDate(order.createdAt)} · ID: <code>{order._id}</code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-8 text-xs"
          >
            <Printer className="mr-1.5 size-3.5" />
            Print Receipt
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/delivery-slips?orderId=${order._id}`)}
            className="h-8 text-xs"
          >
            <Printer className="mr-1.5 size-3.5" />
            Print Delivery Slip
          </Button>
        </div>
      </div>

      {/* 5-Stage Fulfillment Progression Stepper */}
      <Card className="overflow-hidden border-border/80">
        <CardHeader className="p-4 pb-2 bg-muted/20 border-b border-border/50">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fulfillment Stage Pipeline
            </CardTitle>
            <span className="text-xs font-medium">
              Current Status:{" "}
              <strong className="capitalize text-foreground">{humanize(currentStatus)}</strong>
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-4 md:p-6">
          {isCancelled ? (
            <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-destructive">
              <XCircle className="size-6 shrink-0" />
              <div>
                <p className="font-semibold text-sm">This order was cancelled</p>
                <p className="text-xs opacity-90 mt-0.5">
                  Reason: <strong>{order.cancellation?.reason || "Cancelled by store"}</strong>
                  {order.cancellation?.notes && ` · Notes: ${order.cancellation.notes}`}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2 relative">
              {pipelineSteps.map((step, idx) => {
                const isPassed = currentRank > idx + 1;
                const isCurrent = currentRank === idx + 1;
                const Icon = step.icon;

                return (
                  <div
                    key={step.key}
                    className="flex flex-col items-center text-center relative group"
                  >
                    {/* Connecting Bar */}
                    {idx < pipelineSteps.length - 1 && (
                      <div
                        className={`absolute top-4 left-1/2 w-full h-0.5 -z-0 transition-colors ${
                          currentRank > idx + 1 ? "bg-primary" : "bg-muted"
                        }`}
                      />
                    )}

                    {/* Step Icon Node */}
                    <div
                      className={`relative z-10 flex size-8 items-center justify-center rounded-full border-2 transition-all ${
                        isPassed
                          ? "bg-primary border-primary text-primary-foreground"
                          : isCurrent
                            ? "bg-background border-primary text-primary ring-4 ring-primary/20"
                            : "bg-muted/40 border-muted-foreground/30 text-muted-foreground"
                      }`}
                    >
                      {isPassed ? <CheckCircle2 className="size-4" /> : <Icon className="size-4" />}
                    </div>

                    <span
                      className={`mt-2 text-xs font-medium ${
                        isCurrent
                          ? "text-primary font-bold"
                          : isPassed
                            ? "text-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Contextual Action Bar */}
          {!isCancelled && currentStatus !== "delivered" && (
            <div className="mt-6 pt-4 border-t border-border/50 flex flex-wrap items-center justify-between gap-3 bg-muted/10 -mx-4 -mb-4 p-4 rounded-b-lg">
              <div className="text-xs text-muted-foreground">
                Next recommended action:{" "}
                <strong className="text-foreground">
                  {currentStatus === "placed"
                    ? "Verify order and confirm for processing"
                    : currentStatus === "confirmed" || currentStatus === "processing"
                      ? "Pack items in warehouse or prepare shipment dispatch"
                      : currentStatus === "packed"
                        ? "Assign courier and input tracking number"
                        : "Verify parcel handover and mark delivered"}
                </strong>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {currentStatus === "placed" && (
                  <Button
                    size="sm"
                    disabled={mutating}
                    onClick={() => handleTransition("confirmed")}
                  >
                    {mutating && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                    Confirm Order
                  </Button>
                )}

                {currentStatus === "confirmed" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={mutating}
                      onClick={() => handleTransition("processing")}
                    >
                      Set Processing
                    </Button>
                    <Button
                      size="sm"
                      disabled={mutating}
                      onClick={() => handleTransition("packed")}
                    >
                      Mark as Packed
                    </Button>
                  </>
                )}

                {currentStatus === "processing" && (
                  <Button size="sm" disabled={mutating} onClick={() => handleTransition("packed")}>
                    Mark as Packed
                  </Button>
                )}

                {(currentStatus === "packed" ||
                  currentStatus === "confirmed" ||
                  currentStatus === "processing") && (
                  <Button
                    size="sm"
                    variant={currentStatus === "packed" ? "default" : "outline"}
                    disabled={mutating}
                    onClick={() => setShowDispatchDialog(true)}
                  >
                    <Truck className="mr-1.5 size-3.5" />
                    Dispatch Shipment...
                  </Button>
                )}

                {currentStatus === "shipped" && (
                  <Button
                    size="sm"
                    disabled={mutating}
                    onClick={() => handleTransition("delivered")}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {mutating && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                    Mark Delivered
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  disabled={mutating}
                  onClick={() => setShowCancelDialog(true)}
                  className="text-destructive hover:bg-destructive/10 border-destructive/30"
                >
                  <XCircle className="mr-1.5 size-3.5" />
                  Cancel Order
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Grid: Order Details & Customer/Fulfillment Snapshots */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Line Items, Courier Tracking & Audit Trail */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items Table */}
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm font-semibold">Order Items ({items.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="w-24 text-center">Grade</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="w-16 text-center">Qty</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, idx) => (
                    <TableRow key={item._id || idx}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {item.productImage &&
                          sanitizeSafeUrl(item.productImage, { allowRelative: true }) ? (
                            <img
                              src={sanitizeSafeUrl(item.productImage, { allowRelative: true })}
                              alt={item.productName}
                              loading="lazy"
                              className="size-12 rounded-md object-cover border border-border"
                            />
                          ) : (
                            <div className="size-12 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground border">
                              TSW
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-semibold text-foreground">
                              {item.productName}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                              <span className="font-mono">SKU: {item.sku}</span>
                              {item.size && (
                                <span>
                                  · Size: <strong className="text-foreground">{item.size}</strong>
                                </span>
                              )}
                              {item.color && <span>· Color: {item.color}</span>}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge value={item.condition || "good"} />
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {formatCurrency(item.finalPrice || item.regularPrice, totals.currency)}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-right text-xs font-bold text-foreground">
                        {formatCurrency(
                          (item.finalPrice || item.regularPrice) * item.quantity,
                          totals.currency,
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Courier & Tracking Details Card */}
          {order.shipping?.trackingNumber && (
            <Card className="border-sky-200 dark:border-sky-900/50 bg-sky-50/30 dark:bg-sky-950/20">
              <CardHeader className="p-4 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="size-4 text-sky-600 dark:text-sky-400" />
                    <CardTitle className="text-sm font-semibold">
                      Shipment Dispatch Details
                    </CardTitle>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-sky-300 text-sky-700 dark:text-sky-300 capitalize text-xs"
                  >
                    {order.shipping?.deliveryStatus || "in_transit"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-2 text-xs space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-muted-foreground block">Courier:</span>
                    <strong className="text-foreground capitalize">
                      {humanize(order.shipping.courierName)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block">Tracking Number:</span>
                    <div className="flex items-center gap-1">
                      <code className="font-mono font-bold">{order.shipping.trackingNumber}</code>
                      <CopyButton
                        value={order.shipping.trackingNumber}
                        label="Copy tracking number"
                        successMessage="Tracking number copied to clipboard"
                        className="size-5"
                      />
                    </div>
                  </div>
                  {order.shipping.shippedAt && (
                    <div>
                      <span className="text-muted-foreground block">Dispatched At:</span>
                      <span>{formatDate(order.shipping.shippedAt)}</span>
                    </div>
                  )}
                </div>

                {sanitizeSafeUrl(order.shipping.trackingUrl) && (
                  <div className="pt-2 border-t border-border/40">
                    <a
                      href={sanitizeSafeUrl(order.shipping.trackingUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary underline flex items-center gap-1 font-medium"
                    >
                      <ExternalLink className="size-3.5" />
                      Track parcel on {humanize(order.shipping.courierName)} portal
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Audit Trail & Timeline */}
          {order.timeline && order.timeline.length > 0 && (
            <Card>
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-sm font-semibold">Order History & Audit Trail</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-2">
                <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-muted">
                  {order.timeline.map((event, i) => (
                    <div
                      key={event._id || i}
                      className="flex items-start gap-3 relative z-10 text-xs"
                    >
                      <div className="size-6 rounded-full bg-background border-2 border-primary/60 flex items-center justify-center shrink-0">
                        <Clock className="size-3 text-primary" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold capitalize text-foreground">
                            {event.status}
                          </span>
                          <span className="text-muted-foreground text-[11px]">
                            {formatDate(event.changedAt)}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{event.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Customer Profile, Shipping Address & Financials */}
        <div className="space-y-6">
          {/* Financial Breakdown Card */}
          <Card>
            <CardHeader className="p-4 pb-2 border-b border-border/40">
              <CardTitle className="text-sm font-semibold">Payment & Financials</CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-xs space-y-2.5">
              <div className="flex justify-between items-center pb-2 border-b border-border/40">
                <span className="text-muted-foreground">Payment Method:</span>
                <span className="font-semibold uppercase">{humanize(payment.method || "cod")}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-border/40">
                <span className="text-muted-foreground">Payment Status:</span>
                <StatusBadge value={payment.status || "pending"} />
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(totals.subtotal, totals.currency)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Shipping Fee:</span>
                  <span>{formatCurrency(totals.shippingFee || 0, totals.currency)}</span>
                </div>
                {totals.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>Discount ({order.couponSnapshot?.code || "Coupon"}):</span>
                    <span>-{formatCurrency(totals.couponDiscount, totals.currency)}</span>
                  </div>
                )}
                {totals.taxTotal > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax:</span>
                    <span>{formatCurrency(totals.taxTotal, totals.currency)}</span>
                  </div>
                )}
                <Separator className="my-1" />
                <div className="flex justify-between text-sm font-bold text-foreground">
                  <span>Grand Total:</span>
                  <span>{formatCurrency(totals.grandTotal, totals.currency)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground pt-1">
                  <span>Amount Paid:</span>
                  <span className="text-emerald-600 font-medium">
                    {formatCurrency(totals.amountPaid || 0, totals.currency)}
                  </span>
                </div>
                {totals.amountDue > 0 && (
                  <div className="flex justify-between text-xs text-amber-600 font-semibold">
                    <span>Amount Due (COD):</span>
                    <span>{formatCurrency(totals.amountDue, totals.currency)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Customer Profile Card */}
          <Card>
            <CardHeader className="p-4 pb-2 border-b border-border/40">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <User className="size-4 text-primary" />
                Customer Snapshot
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-xs space-y-2">
              <p className="font-semibold text-foreground text-sm">
                {customer.fullName || customer.displayName || "Customer"}
              </p>
              <div className="space-y-1 text-muted-foreground">
                <p>Email: {customer.email || "No email on record"}</p>
                <p>Phone: {customer.phone || shipping.phone || "Not set"}</p>
                <p>
                  Customer Type:{" "}
                  <strong className="capitalize text-foreground">
                    {customer.customerType || "retail"}
                  </strong>
                </p>
              </div>

              {order.customerNotes && (
                <div className="mt-3 pt-2 border-t border-border/40">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                    Customer Order Notes:
                  </span>
                  <p className="text-xs text-foreground italic mt-0.5 bg-muted/30 p-2 rounded-md">
                    &quot;{order.customerNotes}&quot;
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Shipping Address Destination Card */}
          <Card>
            <CardHeader className="p-4 pb-2 border-b border-border/40">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                <MapPin className="size-4 text-primary" />
                Shipping Destination
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-xs space-y-1 text-muted-foreground">
              <p className="font-semibold text-foreground text-sm">
                {shipping.fullName || customer.fullName}
              </p>
              <p>{shipping.addressLine1}</p>
              {shipping.addressLine2 && <p>{shipping.addressLine2}</p>}
              <p>{[shipping.area, shipping.city, shipping.province].filter(Boolean).join(", ")}</p>
              <p>
                {[shipping.postalCode, shipping.country || "Pakistan"].filter(Boolean).join(", ")}
              </p>
              {shipping.phone && (
                <p className="pt-1">
                  Contact: <strong className="text-foreground">{shipping.phone}</strong>
                </p>
              )}
              {shipping.landmark && (
                <p className="text-[11px] italic pt-1 text-muted-foreground/80">
                  Landmark: {shipping.landmark}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <CourierDispatchDialog
        open={showDispatchDialog}
        onOpenChange={setShowDispatchDialog}
        orderNumber={order.orderNumber}
        initialCourier={order.shipping?.courierName || "trax"}
        initialTrackingNumber={order.shipping?.trackingNumber || ""}
        initialTrackingUrl={order.shipping?.trackingUrl || ""}
        loading={mutating}
        onSubmit={handleDispatchSubmit}
      />

      <CancelOrderDialog
        open={showCancelDialog}
        onOpenChange={setShowCancelDialog}
        orderNumber={order.orderNumber}
        loading={mutating}
        onConfirm={handleCancelSubmit}
      />
    </div>
  );
}
