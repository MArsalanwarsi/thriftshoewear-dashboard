"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import {
  Boxes,
  CheckCircle2,
  Clock,
  Eye,
  MoreHorizontal,
  Receipt,
  RefreshCw,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { orderApi } from "@/api/orderApi";
import { formatCurrency, formatDate, humanize } from "@/lib/format";
import { isSafeInputUrl } from "@/lib/sanitize";
import { PAYMENT_METHODS, PAYMENT_STATUSES } from "@/config/orderConstants";
import StatusBadge from "@/components/StatusBadge";
import { SearchInput } from "@/components/common/AdminFilterBar";
import { AdminPageHeader } from "@/components/common/AdminPageHeader";
import { DataTablePagination } from "@/components/common/DataTablePagination";
import { KpiStatCard } from "@/components/common/KpiStatCard";
import { CancelOrderDialog, CourierDispatchDialog } from "@/components/common/OrderActionDialogs";
import { AdminEmptyState, TableSkeleton } from "@/components/common/TableStates";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function OrdersPage() {
  const router = useRouter();
  const token = useSelector((state) => state.auth?.token);

  // Data states
  const [orders, setOrders] = React.useState([]);
  const [pagination, setPagination] = React.useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  // Filter states
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [statusTab, setStatusTab] = React.useState("__all");
  const [paymentStatusFilter, setPaymentStatusFilter] = React.useState("__all");
  const [paymentMethodFilter, setPaymentMethodFilter] = React.useState("__all");
  const [page, setPage] = React.useState(1);

  // Dialog states for Quick Actions
  const [dispatchOrder, setDispatchOrder] = React.useState(null);
  const [dispatchSubmitting, setDispatchSubmitting] = React.useState(false);

  const [cancelOrderTarget, setCancelOrderTarget] = React.useState(null);
  const [cancelSubmitting, setCancelSubmitting] = React.useState(false);

  // Metric summaries
  const metrics = React.useMemo(() => {
    const total = pagination.total || orders.length;
    const placed = orders.filter((o) => o.orderStatus === "placed").length;
    const inFulfillment = orders.filter((o) =>
      ["confirmed", "processing", "packed"].includes(o.orderStatus),
    ).length;
    const inTransit = orders.filter((o) => o.orderStatus === "shipped").length;
    const delivered = orders.filter((o) => o.orderStatus === "delivered").length;
    return { total, placed, inFulfillment, inTransit, delivered };
  }, [orders, pagination.total]);

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch orders
  const fetchOrders = React.useCallback(
    async (isRefresh = false) => {
      if (!token) return;
      try {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);

        const params = {
          page,
          limit: 20,
          sort: "-createdAt",
          includeDeleted: "true",
        };

        if (statusTab !== "__all") params.orderStatus = statusTab;
        if (paymentStatusFilter !== "__all") params.paymentStatus = paymentStatusFilter;
        if (paymentMethodFilter !== "__all") params.paymentMethod = paymentMethodFilter;
        if (debouncedSearch.trim()) params.q = debouncedSearch.trim();

        const res = await orderApi.getOrders(params, token);

        const fetchedList =
          res?.data?.orders ||
          res?.data?.data?.orders ||
          res?.orders ||
          (Array.isArray(res?.data) ? res.data : []);

        const meta = res?.meta ||
          res?.data?.meta || {
            total: fetchedList.length,
            page,
            limit: 20,
            pages: Math.ceil(fetchedList.length / 20) || 1,
          };

        setOrders(fetchedList);
        setPagination(meta);
      } catch (err) {
        toast.error(err.message || "Failed to load orders");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, page, statusTab, paymentStatusFilter, paymentMethodFilter, debouncedSearch],
  );

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchOrders();
    });
    return () => {
      active = false;
    };
  }, [fetchOrders]);

  // Handle Quick Advance Status
  const handleAdvanceStatus = async (order, targetStatus) => {
    try {
      await orderApi.updateOrderStatus(order._id, { status: targetStatus }, token);
      toast.success(`Order #${order.orderNumber} updated to ${humanize(targetStatus)}`);
      fetchOrders(true);
    } catch (err) {
      toast.error(err.message || "Failed to update order status");
    }
  };

  // Handle Dispatch / Shipped Submission
  const handleDispatchSubmit = async ({ courier, trackingNumber, trackingUrl }) => {
    if (!dispatchOrder) return;
    if (!trackingNumber.trim()) {
      toast.error("Tracking number is required to mark order as shipped");
      return;
    }

    try {
      setDispatchSubmitting(true);
      await orderApi.updateOrderStatus(
        dispatchOrder._id,
        {
          status: "shipped",
          courierName: courier,
          trackingNumber: trackingNumber.trim(),
          trackingUrl: trackingUrl.trim() || undefined,
        },
        token,
      );
      toast.success(
        `Order #${dispatchOrder.orderNumber} marked as shipped via ${humanize(courier)}`,
      );
      setDispatchOrder(null);
      fetchOrders(true);
    } catch (err) {
      toast.error(err.message || "Failed to dispatch order");
    } finally {
      setDispatchSubmitting(false);
    }
  };

  // Handle Cancel Submission
  const handleCancelSubmit = async ({ reason, notes }) => {
    if (!cancelOrderTarget) return;
    try {
      setCancelSubmitting(true);
      await orderApi.updateOrderStatus(
        cancelOrderTarget._id,
        {
          status: "cancelled",
          reason,
          notes: notes?.trim() || undefined,
        },
        token,
      );
      toast.success(
        `Order #${cancelOrderTarget.orderNumber} has been cancelled and stock released`,
      );
      setCancelOrderTarget(null);
      fetchOrders(true);
    } catch (err) {
      toast.error(err.message || "Failed to cancel order");
    } finally {
      setCancelSubmitting(false);
    }
  };

  const hasActiveFilters =
    statusTab !== "__all" ||
    paymentStatusFilter !== "__all" ||
    paymentMethodFilter !== "__all" ||
    search !== "";

  const resetFilters = () => {
    setStatusTab("__all");
    setPaymentStatusFilter("__all");
    setPaymentMethodFilter("__all");
    setSearch("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Orders & Fulfillment"
        description="Manage customer orders, track payments, assign couriers, and advance fulfillment stages."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchOrders(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw className={`mr-2 size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <KpiStatCard
          variant="right-icon"
          label="Total Orders"
          value={metrics.total}
          icon={Receipt}
          iconClassName="text-primary"
        />
        <KpiStatCard
          variant="right-icon"
          label="Placed / Pending"
          value={metrics.placed}
          icon={Clock}
          tone="warning"
        />
        <KpiStatCard
          variant="right-icon"
          label="In Fulfillment"
          value={metrics.inFulfillment}
          icon={Boxes}
          tone="info"
        />
        <KpiStatCard
          variant="right-icon"
          label="In Transit"
          value={metrics.inTransit}
          icon={Truck}
          tone="accent"
        />
        <KpiStatCard
          variant="right-icon"
          label="Delivered"
          value={metrics.delivered}
          icon={CheckCircle2}
          tone="success"
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Filter and Search Controls */}
      <Card>
        <CardHeader className="p-4 pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Status Tabs */}
            <Tabs
              value={statusTab}
              onValueChange={(val) => {
                setStatusTab(val);
                setPage(1);
              }}
            >
              <TabsList className="h-9 w-full justify-start overflow-x-auto p-1 lg:w-auto">
                <TabsTrigger value="__all" className="text-xs">
                  All Orders
                </TabsTrigger>
                <TabsTrigger value="placed" className="text-xs">
                  Placed
                </TabsTrigger>
                <TabsTrigger value="confirmed" className="text-xs">
                  Confirmed
                </TabsTrigger>
                <TabsTrigger value="packed" className="text-xs">
                  Packed
                </TabsTrigger>
                <TabsTrigger value="shipped" className="text-xs">
                  Shipped
                </TabsTrigger>
                <TabsTrigger value="delivered" className="text-xs">
                  Delivered
                </TabsTrigger>
                <TabsTrigger value="cancelled" className="text-xs">
                  Cancelled
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <SearchInput
              placeholder="Search order #, customer, phone..."
              value={search}
              onChange={setSearch}
              className="w-full lg:w-72"
              inputClassName="text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-0">
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
            {/* Payment Status Filter */}
            <Select
              value={paymentStatusFilter}
              onValueChange={(val) => {
                setPaymentStatusFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
                <SelectValue placeholder="Payment Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all" className="text-xs">
                  All Payments
                </SelectItem>
                {PAYMENT_STATUSES.map((ps) => (
                  <SelectItem key={ps.value} value={ps.value} className="text-xs">
                    {ps.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Payment Method Filter */}
            <Select
              value={paymentMethodFilter}
              onValueChange={(val) => {
                setPaymentMethodFilter(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue placeholder="Payment Method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all" className="text-xs">
                  All Methods
                </SelectItem>
                {PAYMENT_METHODS.map((pm) => (
                  <SelectItem key={pm.value} value={pm.value} className="text-xs">
                    {pm.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Reset Filters Button */}
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="mr-1 size-3" />
                Clear Filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Orders Data Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-36">Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Items Summary</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead className="hidden sm:table-cell">Placed Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableSkeleton rows={6} columns={8} />
              ) : orders.length === 0 ? (
                <AdminEmptyState
                  variant="table-row"
                  colSpan={8}
                  icon={Receipt}
                  title="No orders found"
                  description={
                    hasActiveFilters
                      ? "No orders match the current filter criteria. Try adjusting or clearing your filters."
                      : "No customer orders have been recorded yet."
                  }
                  action={
                    hasActiveFilters ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetFilters}
                        className="text-xs"
                      >
                        Clear Filters
                      </Button>
                    ) : null
                  }
                />
              ) : (
                orders.map((order) => {
                  const customer = order.customerSnapshot || order.user || {};
                  const items = order.items || [];
                  const totals = order.totals || {};
                  const status = order.orderStatus;
                  const firstItem = items[0];

                  return (
                    <TableRow key={order._id} className="group">
                      {/* Order Number */}
                      <TableCell className="font-mono font-semibold text-xs text-primary">
                        <Link
                          href={`/orders/${order._id}`}
                          className="hover:underline flex items-center gap-1"
                        >
                          {order.orderNumber}
                        </Link>
                      </TableCell>

                      {/* Customer Info */}
                      <TableCell>
                        <div className="text-xs font-medium text-foreground">
                          {customer.fullName || customer.displayName || "Customer"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {customer.phone || customer.email || "No contact"}
                        </div>
                      </TableCell>

                      {/* Items Summary with condition badge */}
                      <TableCell className="hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          {firstItem?.productImage &&
                          isSafeInputUrl(firstItem.productImage, { allowRelative: true }) ? (
                            <img
                              src={firstItem.productImage}
                              alt={firstItem.productName}
                              loading="lazy"
                              className="size-8 rounded-sm object-cover border border-border/60"
                            />
                          ) : (
                            <div className="size-8 rounded-sm bg-muted flex items-center justify-center text-[10px] text-muted-foreground">
                              {items.length}
                            </div>
                          )}
                          <div className="text-xs">
                            <span className="line-clamp-1 font-medium">
                              {firstItem?.productName || "Items"}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {items.length} item{items.length > 1 ? "s" : ""}
                              {firstItem?.condition && ` · Grade: ${humanize(firstItem.condition)}`}
                            </span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Total Amount */}
                      <TableCell className="text-xs font-semibold">
                        {formatCurrency(totals.grandTotal, totals.currency)}
                      </TableCell>

                      {/* Payment Status */}
                      <TableCell>
                        <StatusBadge value={order.payment?.status || "pending"} />
                      </TableCell>

                      {/* Fulfillment Order Status */}
                      <TableCell>
                        <StatusBadge value={status} />
                      </TableCell>

                      {/* Placed Date */}
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Order actions for ${order.orderNumber || order._id}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 text-xs">
                            <DropdownMenuLabel>Order Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => router.push(`/orders/${order._id}`)}>
                              <Eye className="mr-2 size-3.5" />
                              View Order Details
                            </DropdownMenuItem>

                            {/* Contextual Status Progression */}
                            {status === "placed" && (
                              <DropdownMenuItem
                                onClick={() => handleAdvanceStatus(order, "confirmed")}
                              >
                                <CheckCircle2 className="mr-2 size-3.5 text-emerald-500" />
                                Confirm Order
                              </DropdownMenuItem>
                            )}

                            {status === "confirmed" && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleAdvanceStatus(order, "processing")}
                                >
                                  <Clock className="mr-2 size-3.5 text-sky-500" />
                                  Set Processing
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleAdvanceStatus(order, "packed")}
                                >
                                  <Boxes className="mr-2 size-3.5 text-indigo-500" />
                                  Set Packed
                                </DropdownMenuItem>
                              </>
                            )}

                            {status === "processing" && (
                              <DropdownMenuItem
                                onClick={() => handleAdvanceStatus(order, "packed")}
                              >
                                <Boxes className="mr-2 size-3.5 text-indigo-500" />
                                Set Packed
                              </DropdownMenuItem>
                            )}

                            {(status === "packed" ||
                              status === "confirmed" ||
                              status === "processing") && (
                              <DropdownMenuItem onClick={() => setDispatchOrder(order)}>
                                <Truck className="mr-2 size-3.5 text-sky-500" />
                                Mark Shipped...
                              </DropdownMenuItem>
                            )}

                            {status === "shipped" && (
                              <DropdownMenuItem
                                onClick={() => handleAdvanceStatus(order, "delivered")}
                              >
                                <CheckCircle2 className="mr-2 size-3.5 text-emerald-500" />
                                Mark Delivered
                              </DropdownMenuItem>
                            )}

                            {status !== "delivered" && status !== "cancelled" && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setCancelOrderTarget(order)}
                                >
                                  <XCircle className="mr-2 size-3.5" />
                                  Cancel Order
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DataTablePagination
        page={pagination.page}
        pages={pagination.pages}
        total={pagination.total}
        itemCount={orders.length}
        entityLabel="orders"
        variant="external"
        hideOnSinglePage
        canPrev={pagination.page > 1 && !loading}
        canNext={pagination.page < pagination.pages && !loading}
        onPrev={() => setPage((p) => Math.max(p - 1, 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <CourierDispatchDialog
        open={Boolean(dispatchOrder)}
        onOpenChange={(open) => !open && setDispatchOrder(null)}
        orderNumber={dispatchOrder?.orderNumber}
        loading={dispatchSubmitting}
        onSubmit={handleDispatchSubmit}
      />

      <CancelOrderDialog
        open={Boolean(cancelOrderTarget)}
        onOpenChange={(open) => !open && setCancelOrderTarget(null)}
        orderNumber={cancelOrderTarget?.orderNumber}
        loading={cancelSubmitting}
        onConfirm={handleCancelSubmit}
      />
    </div>
  );
}
