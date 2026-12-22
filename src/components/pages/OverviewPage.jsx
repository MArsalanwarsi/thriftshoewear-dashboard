"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  Boxes,
  Clock,
  CreditCard,
  DollarSign,
  Layers,
  Plus,
  RefreshCw,
  ShoppingBag,
  Ticket,
  TrendingUp,
  UserCheck,
  Users,
  Eye,
  CheckCircle2,
  AlertCircle,
  Cloud,
  Image as ImageIcon,
} from "lucide-react";

import { useGetDashboardQuery, useGetRecentOrdersQuery } from "@/redux/hooks";
import { hasModuleAccess } from "@/config/modules";
import { formatCurrency, formatDate } from "@/lib/format";
import StatusBadge from "@/components/StatusBadge";
import { SafeImage } from "@/components/ui/safe-image";

const AnalyticsChart = dynamic(() => import("@/components/analytics-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[380px] w-full rounded-xl" />,
});

const MediaGalleryDialog = dynamic(
  () => import("@/components/common/MediaGalleryDialog").then((m) => m.MediaGalleryDialog),
  { ssr: false },
);

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

function formatFallbackBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = Math.floor(Math.log(num) / Math.log(1024));
  idx = Math.max(0, Math.min(idx, units.length - 1));
  let val = num / Math.pow(1024, idx);
  if (Number(val.toFixed(1)) >= 1024 && idx < units.length - 1) {
    idx += 1;
    val = num / Math.pow(1024, idx);
  }
  return `${Number(val.toFixed(1))} ${units[idx]}`;
}

/**
 * Defensive normalizer to handle both production backend ({ counts, revenue })
 * and test harness ({ products, grandTotal, salesTrend }) payload shapes.
 */
export function normalizeDashboardData(raw) {
  const data = raw?.data || raw || {};
  const counts = data.counts || data || {};
  const revenue = data.revenue || data || {};

  const products = Number(counts.products ?? data.products ?? 0);
  const activeProducts = Number(counts.activeProducts ?? data.activeProducts ?? 0);
  const orders = Number(counts.orders ?? data.orders ?? 0);
  const users = Number(counts.users ?? data.users ?? 0);

  const grandTotal = Number(revenue.revenue ?? data.grandTotal ?? data.revenue ?? 0);
  const amountPaid = Number(revenue.paid ?? data.amountPaid ?? 0);
  const amountDue = Number(revenue.due ?? data.amountDue ?? Math.max(0, grandTotal - amountPaid));

  const collectionRate = grandTotal > 0 ? (amountPaid / grandTotal) * 100 : 0;
  const popularProducts = Array.isArray(data.popularProducts) ? data.popularProducts : [];
  const salesTrend = Array.isArray(data.salesTrend) ? data.salesTrend : [];

  // Cloudflare R2 storage metrics normalizer
  const rawStorage = data.storage || {};
  const totalBytes = Number(rawStorage.totalBytes ?? 0);
  const fileCount = Number(rawStorage.fileCount ?? 0);
  const provider = rawStorage.provider || "Cloudflare R2";
  const bucket = rawStorage.bucket || rawStorage.bucketName || "thriftshoewear";
  const freeTierAllowance = rawStorage.freeTierAllowance || "10 GB";
  const parsedPercentage = Number(rawStorage.percentageUsed ?? rawStorage.usedPercentage ?? 0);
  const percentageUsed = Number.isFinite(parsedPercentage) ? parsedPercentage : 0;
  const formattedSize =
    rawStorage.formattedSize || rawStorage.formatted || formatFallbackBytes(totalBytes);
  const formatBreakdown = rawStorage.formatBreakdown || {};
  const folderBreakdown = rawStorage.folderBreakdown || {};
  const rawBreakdown = rawStorage.breakdown || {};
  const breakdown = {
    webp: {
      count: Number(rawBreakdown.webp?.count ?? formatBreakdown.webp?.count ?? fileCount),
      bytes: Number(rawBreakdown.webp?.bytes ?? formatBreakdown.webp?.bytes ?? 0),
    },
    avatars: {
      count: Number(
        rawBreakdown.avatars?.count ??
          folderBreakdown.profiles?.count ??
          folderBreakdown.avatars?.count ??
          0,
      ),
      bytes: Number(
        rawBreakdown.avatars?.bytes ??
          folderBreakdown.profiles?.bytes ??
          folderBreakdown.avatars?.bytes ??
          0,
      ),
    },
    receipts: {
      count: Number(
        rawBreakdown.receipts?.count ??
          folderBreakdown.payments?.count ??
          folderBreakdown.receipts?.count ??
          0,
      ),
      bytes: Number(
        rawBreakdown.receipts?.bytes ??
          folderBreakdown.payments?.bytes ??
          folderBreakdown.receipts?.bytes ??
          0,
      ),
    },
    products: {
      count: Number(rawBreakdown.products?.count ?? folderBreakdown.products?.count ?? 0),
      bytes: Number(rawBreakdown.products?.bytes ?? folderBreakdown.products?.bytes ?? 0),
    },
  };
  const health =
    rawStorage.health ||
    rawStorage.status ||
    (percentageUsed >= 100 ? "critical" : percentageUsed > 90 ? "warning" : "healthy");

  const storage = {
    provider,
    bucket,
    totalBytes,
    fileCount,
    formattedSize,
    freeTierAllowance,
    percentageUsed,
    formatBreakdown,
    folderBreakdown,
    breakdown,
    health,
    s3Sync: rawStorage.s3Sync || null,
  };

  return {
    products,
    activeProducts,
    orders,
    users,
    grandTotal,
    amountPaid,
    amountDue,
    collectionRate,
    popularProducts,
    salesTrend,
    storage,
  };
}

export default function OverviewPage() {
  const token = useSelector((state) => state.auth.token);
  const currentUser = useSelector((state) => state.auth.user);
  const lastVisibilityFetchRef = useRef(0);
  const {
    data,
    isLoading,
    isFetching,
    error: dashboardError,
    fulfilledTimeStamp,
    refetch: refetchDashboard,
  } = useGetDashboardQuery(undefined, {
    skip: !token,
  });
  const canViewOrders = hasModuleAccess(currentUser, "orders");
  const canViewAssets = hasModuleAccess(currentUser, "assets");
  const {
    data: ordersRes,
    isLoading: ordersLoading,
    refetch: refetchRecentOrders,
  } = useGetRecentOrdersQuery(
    { sort: "-createdAt", limit: 5 },
    {
      skip: !token || !canViewOrders,
    },
  );

  const [galleryOpen, setGalleryOpen] = useState(false);
  const lastRefreshed = useMemo(
    () => (fulfilledTimeStamp ? new Date(fulfilledTimeStamp) : null),
    [fulfilledTimeStamp],
  );
  const recentOrders = useMemo(() => {
    const orders = ordersRes?.data?.orders || ordersRes?.data || [];
    return Array.isArray(orders) ? orders : [];
  }, [ordersRes]);
  const recentOrdersLoading = ordersLoading;
  const status = isLoading || isFetching ? "loading" : "succeeded";
  const error = dashboardError
    ? dashboardError.message || "Failed to load dashboard metrics"
    : null;

  const handleRefresh = useCallback(() => {
    refetchDashboard();
    if (canViewOrders) refetchRecentOrders();
  }, [refetchDashboard, refetchRecentOrders, canViewOrders]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const onVisibility = () => {
      if (document.visibilityState === "visible" && token) {
        const now = Date.now();
        if (now - lastVisibilityFetchRef.current < 60000) return;
        lastVisibilityFetchRef.current = now;
        refetchDashboard();
        refetchRecentOrders();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [token, refetchDashboard, refetchRecentOrders]);

  const isInitialLoading = status === "loading" && !data;

  const {
    products,
    activeProducts,
    orders,
    users,
    grandTotal,
    amountPaid,
    amountDue,
    collectionRate,
    popularProducts,
    storage,
  } = normalizeDashboardData(data);

  return (
    <div className="space-y-6">
      {/* Header Toolbar & Live Indicators */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <span className="relative flex size-2">
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Live (5m poll)
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Live operational metrics, financial settlement, and catalog inventory status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground min-w-[110px] text-right">
            {isInitialLoading
              ? "Loading metrics..."
              : lastRefreshed
                ? `Updated ${lastRefreshed.toLocaleTimeString()}`
                : "Updated"}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={status === "loading"}
          >
            <RefreshCw className={`mr-2 size-4 ${status === "loading" ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Error Alert Display */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>Error loading dashboard metrics: {error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="ml-auto h-7 px-2 text-xs"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Fast Administrative Operations Toolbar */}
      <Card className="border-dashed bg-muted/30 py-3 shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-0">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>Quick Actions:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasModuleAccess(currentUser, "products") && (
              <Button asChild size="sm">
                <Link href="/products/new">
                  <Plus className="mr-1.5 size-4" /> Add Product
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "orders") && (
              <Button variant="outline" asChild size="sm">
                <Link href="/orders">
                  <ShoppingBag className="mr-1.5 size-4" /> Orders
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "payments") && (
              <Button variant="outline" asChild size="sm">
                <Link href="/payments">
                  <CreditCard className="mr-1.5 size-4" /> Verify Payments
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "coupons") && (
              <Button variant="outline" asChild size="sm">
                <Link href="/coupons">
                  <Ticket className="mr-1.5 size-4" /> Coupons
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "categories") && (
              <Button variant="outline" asChild size="sm">
                <Link href="/categories">
                  <Layers className="mr-1.5 size-4" /> Categories
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "users") && (
              <Button variant="outline" asChild size="sm">
                <Link href="/users">
                  <UserCheck className="mr-1.5 size-4" /> Staff Access
                </Link>
              </Button>
            )}
            {hasModuleAccess(currentUser, "assets") && (
              <Button variant="outline" size="sm" onClick={() => setGalleryOpen(true)}>
                <ImageIcon className="mr-1.5 size-4" /> Media Gallery
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 7 Core KPI Metric Cards */}
      <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
        {/* KPI 1: Total Revenue */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Total Revenue</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {formatCurrency(grandTotal)}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="gap-1 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="size-3" />
                Gross
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs">
            <div className="text-muted-foreground">Paid: {formatCurrency(amountPaid)}</div>
            <div className="text-muted-foreground">Due: {formatCurrency(amountDue)}</div>
          </CardFooter>
        </Card>

        {/* KPI 2: Total Orders */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Total Orders</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {orders.toLocaleString()}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="gap-1">
                <ShoppingBag className="size-3" />
                Volume
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div>Lifetime customer orders</div>
            <div>Excludes cancellations</div>
          </CardFooter>
        </Card>

        {/* KPI 3: Active Products */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Active Products</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {activeProducts.toLocaleString()}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="gap-1 text-primary">
                <Boxes className="size-3" />
                Live
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div>
              {activeProducts} of {products} catalog items
            </div>
            <div>
              {products > 0 ? Math.round((activeProducts / products) * 100) : 0}% available stock
            </div>
          </CardFooter>
        </Card>

        {/* KPI 4: Total Users */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Total Users</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {users.toLocaleString()}
            </CardTitle>
            <CardAction>
              <Badge variant="outline" className="gap-1">
                <Users className="size-3" />
                Accounts
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div>Registered store accounts</div>
            <div>Customers & operators</div>
          </CardFooter>
        </Card>

        {/* KPI 5: Amount Due */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Amount Due</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {formatCurrency(amountDue)}
            </CardTitle>
            <CardAction>
              <Badge variant={amountDue > 0 ? "warning" : "success"}>
                {amountDue > 0 ? "Pending" : "Settled"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div>{amountDue > 0 ? "COD & pending verifications" : "All balances settled"}</div>
            <div>Awaiting delivery clearance</div>
          </CardFooter>
        </Card>

        {/* KPI 6: Collection Rate */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Collection Rate</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {collectionRate.toFixed(1)}%
            </CardTitle>
            <CardAction>
              <Badge variant={collectionRate >= 80 ? "success" : "warning"}>
                {collectionRate >= 80 ? "Optimal" : "Attention"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div>{formatCurrency(amountPaid)} collected</div>
            <div>Ratio of gross revenue</div>
          </CardFooter>
        </Card>

        {/* KPI 7: Cloudflare R2 Cloud Storage */}
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="line-clamp-1">Cloudflare R2 Storage</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
              {storage.formattedSize}
            </CardTitle>
            <CardAction>
              <Badge
                variant={
                  storage.health === "critical" || storage.percentageUsed >= 100
                    ? "destructive"
                    : storage.health === "warning" || storage.percentageUsed > 90
                      ? "warning"
                      : "success"
                }
                className="gap-1"
              >
                {storage.health === "critical" || storage.percentageUsed >= 100 ? (
                  <AlertCircle className="size-3" />
                ) : (
                  <Cloud className="size-3" />
                )}
                {storage.health === "critical" || storage.percentageUsed >= 100
                  ? "Exceeded"
                  : storage.health === "warning" || storage.percentageUsed > 90
                    ? "Attention"
                    : "Optimal"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 text-xs text-muted-foreground">
            <div className="font-medium text-foreground">
              {storage.formattedSize} / {storage.freeTierAllowance} (
              {storage.percentageUsed.toFixed(1)}%)
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
              <span>{storage.breakdown?.webp?.count ?? storage.fileCount} WebP</span>
              <span>•</span>
              <span>{storage.breakdown?.avatars?.count ?? 0} avatars</span>
              <span>•</span>
              <span>{storage.breakdown?.receipts?.count ?? 0} receipts</span>
            </div>
            <div className="flex w-full items-center justify-between pt-0.5">
              <span>{storage.fileCount} total assets</span>
              {canViewAssets && (
                <button
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="text-primary hover:underline font-medium cursor-pointer"
                >
                  Media Gallery →
                </button>
              )}
            </div>
          </CardFooter>
        </Card>
      </div>

      {/* Interactive Analytics Chart */}
      <AnalyticsChart dashboardData={data} orders={recentOrders} />

      {/* Main Content Grid: Recent Orders & Popular Products */}
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        {/* Recent Orders Card */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Orders</CardTitle>
              <CardDescription>Latest 5 store orders and fulfillment progress.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/orders" className="text-xs">
                View All <ArrowUpRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Fulfillment</TableHead>
                  <TableHead className="text-right">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrdersLoading && !recentOrders.length ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6} className="h-12">
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : recentOrders.length > 0 ? (
                  recentOrders.map((order) => {
                    const customerName =
                      order.customerSnapshot?.fullName ||
                      order.user?.displayName ||
                      order.user?.firstName ||
                      "Customer";
                    return (
                      <TableRow key={order._id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          <Link href={`/orders/${order._id}`} className="hover:underline">
                            {order.orderNumber || order._id?.slice(-6).toUpperCase()}
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm font-medium">{customerName}</TableCell>
                        <TableCell className="text-sm tabular-nums">
                          {formatCurrency(order.totals?.grandTotal)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge value={order.payment?.status || "pending"} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge value={order.orderStatus || "placed"} />
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                      No customer orders placed yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Top Popular Products Card */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Popular Products</CardTitle>
              <CardDescription>
                High-interest thrift shoes sorted by views and sales.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/products" className="text-xs">
                Catalog <ArrowUpRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-center">Views</TableHead>
                  <TableHead className="text-center">Sold</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {popularProducts.length > 0 ? (
                  popularProducts.slice(0, 5).map((product) => {
                    const primaryImage = product.images?.[0]?.url || product.images?.[0];
                    return (
                      <TableRow key={product._id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {primaryImage ? (
                              <SafeImage
                                src={primaryImage}
                                alt={product.name || "Product thumbnail"}
                                width={36}
                                height={36}
                                sizes="36px"
                                className="size-9 rounded-md object-cover border"
                              />
                            ) : (
                              <div className="flex size-9 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                                <Boxes className="size-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="line-clamp-1 text-sm font-medium">{product.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {product.slug || product._id?.slice(-6)}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center text-sm tabular-nums text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Eye className="size-3 text-muted-foreground" />
                            {product.salesStats?.viewCount || 0}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-sm font-medium tabular-nums">
                          {product.salesStats?.soldCount || 0}
                        </TableCell>
                        <TableCell className="text-right">
                          <StatusBadge value={product.status || "active"} />
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                      No product analytics recorded yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Financial Settlement & Breakdown Card */}
      <Card>
        <CardHeader>
          <CardTitle>Financial Settlement Overview</CardTitle>
          <CardDescription>
            Consolidated breakdown of collected revenue, outstanding accounts, and payment health.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-lg border p-4">
              <div className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Settled & Realized</p>
                <p className="text-xl font-bold tabular-nums text-foreground">
                  {formatCurrency(amountPaid)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border p-4">
              <div className="flex size-10 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                <Clock className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pending Settlement</p>
                <p className="text-xl font-bold tabular-nums text-foreground">
                  {formatCurrency(amountDue)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border p-4">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <DollarSign className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Gross Order Value</p>
                <p className="text-xl font-bold tabular-nums text-foreground">
                  {formatCurrency(grandTotal)}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Media Gallery Dialog Modal */}
      {canViewAssets && <MediaGalleryDialog open={galleryOpen} onOpenChange={setGalleryOpen} />}
    </div>
  );
}
