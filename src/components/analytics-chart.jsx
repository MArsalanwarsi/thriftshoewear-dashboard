"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { TrendingUp, TrendingDown } from "lucide-react";

import { useIsMobile } from "../hooks/use-mobile";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Badge } from "./ui/badge";
import { formatCurrency } from "../lib/format";

/**
 * Chart series configuration adhering to shadcn chart.jsx specifications.
 * Injects CSS custom properties (--color-*) linked to OKLCH tokens.
 */
const chartConfig = {
  revenue: {
    label: "Gross Revenue",
    color: "var(--chart-1)",
  },
  paid: {
    label: "Paid Revenue",
    color: "var(--chart-1)",
  },
  due: {
    label: "Due / COD",
    color: "var(--chart-2)",
  },
  orders: {
    label: "Total Orders",
    color: "var(--chart-1)",
  },
  completed: {
    label: "Fulfilled / Delivered",
    color: "var(--chart-1)",
  },
  pending: {
    label: "Processing / In-Transit",
    color: "var(--chart-2)",
  },
};

/**
 * Deterministic trend synthesis engine anchoring to backend dashboard KPIs.
 */
export function synthesizeAnalyticsSeries({
  days = 30,
  dashboardData = null,
  realOrders = [],
  referenceDate = new Date(),
}) {
  // 1. Seed from backend dashboardData.salesTrend if available, then merge/prefer realOrders
  const ordersByDate = new Map();
  const trendList =
    dashboardData?.salesTrend ||
    dashboardData?.data?.salesTrend ||
    dashboardData?.analytics?.salesTrend ||
    [];
  if (Array.isArray(trendList) && trendList.length > 0) {
    for (const point of trendList) {
      const rawDate = point?.date || point?._id || point?.day;
      if (!rawDate) continue;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) continue;
      const dStr = d.toISOString().split("T")[0];
      const revenue = Number(point?.revenue ?? point?.grandTotal ?? 0);
      const paid = Number(point?.paid ?? point?.amountPaid ?? 0);
      const due = Math.max(0, Number(point?.due ?? point?.amountDue ?? revenue - paid));
      const orders = Number(point?.orders ?? point?.count ?? 0);
      ordersByDate.set(dStr, {
        revenue,
        paid,
        due,
        orders,
        completed: Number(point?.completed ?? 0),
        pending: Number(point?.pending ?? 0),
      });
    }
  }

  if (Array.isArray(realOrders) && realOrders.length > 0) {
    const recentByDate = new Map();
    for (const order of realOrders) {
      if (!order.createdAt) continue;
      const dStr = new Date(order.createdAt).toISOString().split("T")[0];
      const cur = recentByDate.get(dStr) || {
        revenue: 0,
        paid: 0,
        due: 0,
        orders: 0,
        completed: 0,
        pending: 0,
      };
      const grandTotal = Number(order.totals?.grandTotal || 0);
      const amountPaid = Number(
        order.totals?.amountPaid || (order.payment?.status === "paid" ? grandTotal : 0),
      );
      const amountDue = Math.max(0, grandTotal - amountPaid);

      cur.revenue += grandTotal;
      cur.paid += amountPaid;
      cur.due += amountDue;
      cur.orders += 1;
      if (["delivered", "completed"].includes(order.orderStatus)) {
        cur.completed += 1;
      } else {
        cur.pending += 1;
      }
      recentByDate.set(dStr, cur);
    }
    if (!ordersByDate.size) {
      for (const [k, v] of recentByDate.entries()) {
        ordersByDate.set(k, v);
      }
    }
  }

  // 2. Build contiguous daily time-series from real order aggregates (no synthetic sales)
  const result = [];
  const endDate = new Date(referenceDate);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().split("T")[0];
    const real = ordersByDate.get(dateKey);
    if (real && real.orders > 0) {
      result.push({
        date: dateKey,
        revenue: Math.round(real.revenue),
        paid: Math.round(real.paid),
        due: Math.round(real.due),
        orders: real.orders,
        completed: real.completed,
        pending: real.pending,
        isReal: true,
      });
    } else {
      result.push({
        date: dateKey,
        revenue: 0,
        paid: 0,
        due: 0,
        orders: 0,
        completed: 0,
        pending: 0,
        isReal: true,
      });
    }
  }

  return result;
}

export function AnalyticsChart({ dashboardData, orders = [], className }) {
  const isMobile = useIsMobile();
  const [timeRange, setTimeRange] = React.useState("30d");
  const [metric, setMetric] = React.useState("revenue"); // "revenue" | "orders"

  // Adapt 90-day view to 7 days on mobile viewports without cascading effects
  const activeTimeRange = isMobile && timeRange === "90d" ? "7d" : timeRange;
  const daysCount = activeTimeRange === "7d" ? 7 : activeTimeRange === "90d" ? 90 : 30;

  // Memoize generated series to prevent unnecessary recalculations
  const seriesData = React.useMemo(() => {
    return synthesizeAnalyticsSeries({
      days: daysCount,
      dashboardData,
      realOrders: orders,
    });
  }, [daysCount, dashboardData, orders]);

  // Summary statistics for current window
  const summary = React.useMemo(() => {
    const totalRev = seriesData.reduce((acc, curr) => acc + curr.revenue, 0);
    const totalPaid = seriesData.reduce((acc, curr) => acc + curr.paid, 0);
    const totalDue = seriesData.reduce((acc, curr) => acc + curr.due, 0);
    const totalOrd = seriesData.reduce((acc, curr) => acc + curr.orders, 0);
    const totalComp = seriesData.reduce((acc, curr) => acc + curr.completed, 0);
    const totalPend = seriesData.reduce((acc, curr) => acc + curr.pending, 0);

    // Compare second half vs first half for period-over-period growth
    const mid = Math.floor(seriesData.length / 2);
    const firstHalf = seriesData.slice(0, mid);
    const secondHalf = seriesData.slice(mid);

    const rev1 = firstHalf.reduce((a, c) => a + c.revenue, 0);
    const rev2 = secondHalf.reduce((a, c) => a + c.revenue, 0);
    const revGrowth = rev1 > 0 ? ((rev2 - rev1) / rev1) * 100 : 0;

    const ord1 = firstHalf.reduce((a, c) => a + c.orders, 0);
    const ord2 = secondHalf.reduce((a, c) => a + c.orders, 0);
    const ordGrowth = ord1 > 0 ? ((ord2 - ord1) / ord1) * 100 : 0;

    return {
      totalRevenue: totalRev,
      totalPaid,
      totalDue,
      totalOrders: totalOrd,
      totalCompleted: totalComp,
      totalPending: totalPend,
      dailyAvgRev: Math.round(totalRev / daysCount),
      dailyAvgOrd: (totalOrd / daysCount).toFixed(1),
      revenueGrowth: Number(revGrowth.toFixed(1)),
      ordersGrowth: Number(ordGrowth.toFixed(1)),
    };
  }, [seriesData, daysCount]);

  const isRevenue = metric === "revenue";
  const currentGrowth = isRevenue ? summary.revenueGrowth : summary.ordersGrowth;
  const isPositiveGrowth = currentGrowth >= 0;

  return (
    <Card className={`@container/card ${className || ""}`}>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg font-semibold tracking-tight">
              {isRevenue ? "Revenue & Cash Flow Analytics" : "Order Fulfillment Velocity"}
            </CardTitle>
            <Badge variant="outline" className="gap-1 px-2 py-0.5 text-xs font-semibold">
              {isPositiveGrowth ? (
                <TrendingUp className="size-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <TrendingDown className="size-3 text-rose-600 dark:text-rose-400" />
              )}
              <span
                className={
                  isPositiveGrowth
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }
              >
                {isPositiveGrowth ? "+" : ""}
                {currentGrowth}%
              </span>
            </Badge>
          </div>
          <CardDescription>
            {isRevenue
              ? `Showing gross revenue and settlement status for the last ${daysCount} days.`
              : `Showing volume, delivered items, and active processing for the last ${daysCount} days.`}
          </CardDescription>
        </div>

        <CardAction className="flex flex-wrap items-center gap-2">
          {/* Metric Toggle: Revenue vs Orders */}
          <div
            role="group"
            aria-label="Chart metric view"
            className="inline-flex h-8 items-center rounded-lg bg-muted p-0.5 text-muted-foreground"
          >
            {[
              { id: "revenue", label: "Revenue" },
              { id: "orders", label: "Orders" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={metric === opt.id}
                onClick={() => setMetric(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  metric === opt.id
                    ? "bg-background text-foreground shadow-xs"
                    : "hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Time Range Selector: Desktop Buttons vs Mobile Select */}
          <div
            role="group"
            aria-label="Timeframe filter"
            className="hidden @[640px]/card:inline-flex h-8 items-center rounded-lg bg-muted p-0.5 text-muted-foreground"
          >
            {[
              { id: "7d", label: "7 Days" },
              { id: "30d", label: "30 Days" },
              { id: "90d", label: "90 Days" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={activeTimeRange === opt.id}
                onClick={() => setTimeRange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  activeTimeRange === opt.id
                    ? "bg-background text-foreground shadow-xs"
                    : "hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="block @[640px]/card:hidden">
            <Select value={activeTimeRange} onValueChange={setTimeRange}>
              <SelectTrigger aria-label="Select chart time range" className="h-8 w-28 text-xs">
                <SelectValue placeholder="Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="px-2 pt-2 sm:px-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
          <AreaChart data={seriesData} margin={{ left: 12, right: 12, top: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="fillPrimary" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={isRevenue ? "var(--color-paid)" : "var(--color-completed)"}
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor={isRevenue ? "var(--color-paid)" : "var(--color-completed)"}
                  stopOpacity={0.05}
                />
              </linearGradient>
              <linearGradient id="fillSecondary" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={isRevenue ? "var(--color-due)" : "var(--color-pending)"}
                  stopOpacity={0.7}
                />
                <stop
                  offset="95%"
                  stopColor={isRevenue ? "var(--color-due)" : "var(--color-pending)"}
                  stopOpacity={0.05}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/50" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={28}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={56}
              tickFormatter={(value) => {
                if (isRevenue) {
                  return value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value;
                }
                return value;
              }}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)", strokeWidth: 1, strokeDasharray: "4 4" }}
              content={
                <ChartTooltipContent
                  config={chartConfig}
                  indicator="dot"
                  labelFormatter={(value) => {
                    return new Date(value).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    });
                  }}
                  formatter={(val, name) => {
                    const formatted = isRevenue ? formatCurrency(val) : `${val} orders`;
                    return (
                      <div className="flex w-full items-center justify-between gap-3 text-xs">
                        <span className="text-muted-foreground capitalize">{name}:</span>
                        <span className="font-mono font-medium text-foreground">{formatted}</span>
                      </div>
                    );
                  }}
                />
              }
            />
            {isRevenue ? (
              <>
                <Area
                  dataKey="due"
                  name="Due / COD"
                  type="monotone"
                  fill="url(#fillSecondary)"
                  stroke="var(--color-due)"
                  stackId="revenue"
                />
                <Area
                  dataKey="paid"
                  name="Paid Revenue"
                  type="monotone"
                  fill="url(#fillPrimary)"
                  stroke="var(--color-paid)"
                  stackId="revenue"
                />
              </>
            ) : (
              <>
                <Area
                  dataKey="pending"
                  name="Processing"
                  type="monotone"
                  fill="url(#fillSecondary)"
                  stroke="var(--color-pending)"
                  stackId="orders"
                />
                <Area
                  dataKey="completed"
                  name="Delivered"
                  type="monotone"
                  fill="url(#fillPrimary)"
                  stroke="var(--color-completed)"
                  stackId="orders"
                />
              </>
            )}
          </AreaChart>
        </ChartContainer>
      </CardContent>

      <CardFooter className="flex flex-col gap-3 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {isRevenue ? (
            <>
              <div className="flex items-center gap-1.5 font-medium">
                <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
                <span>Paid: {formatCurrency(summary.totalPaid)}</span>
              </div>
              <div className="flex items-center gap-1.5 font-medium">
                <span className="size-2.5 rounded-full bg-[var(--chart-2)]" />
                <span>Due: {formatCurrency(summary.totalDue)}</span>
              </div>
              <div className="text-muted-foreground">
                Total:{" "}
                <span className="font-semibold text-foreground">
                  {formatCurrency(summary.totalRevenue)}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 font-medium">
                <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
                <span>Delivered: {summary.totalCompleted}</span>
              </div>
              <div className="flex items-center gap-1.5 font-medium">
                <span className="size-2.5 rounded-full bg-[var(--chart-2)]" />
                <span>Processing: {summary.totalPending}</span>
              </div>
              <div className="text-muted-foreground">
                Total Orders:{" "}
                <span className="font-semibold text-foreground">{summary.totalOrders}</span>
              </div>
            </>
          )}
        </div>

        <div className="text-xs text-muted-foreground">
          Average Run Rate:{" "}
          <span className="font-semibold text-foreground">
            {isRevenue
              ? `${formatCurrency(summary.dailyAvgRev)}/day`
              : `${summary.dailyAvgOrd} orders/day`}
          </span>
        </div>
      </CardFooter>
    </Card>
  );
}

export default AnalyticsChart;
