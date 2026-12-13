import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONE_BORDER = {
  default: "",
  warning: "border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/20",
  success: "border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20",
  destructive: "border-destructive/40 bg-destructive/5",
  info: "border-blue-500/40 bg-blue-50/40 dark:bg-blue-950/20",
  accent: "border-purple-500/40 bg-purple-50/40 dark:bg-purple-950/20",
};

const ICON_BG = {
  default: "bg-muted text-foreground",
  warning: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  success: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  destructive: "bg-destructive/15 text-destructive",
  info: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  accent: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
};

/**
 * KpiStatCard unifies dashboard KPI card layouts across Overview, Orders, Payments, Categories, Coupons, Users, and Logs.
 */
export function KpiStatCard({
  label,
  value,
  subtext,
  icon: IconComp,
  badge,
  footer,
  tone = "default",
  variant = "tinted-icon",
  className,
  iconClassName,
}) {
  if (variant === "overview-trend") {
    return (
      <Card
        className={cn(
          "@container/card bg-gradient-to-t from-primary/5 to-card shadow-xs",
          TONE_BORDER[tone],
          className,
        )}
      >
        <CardHeader>
          <CardDescription>{label}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[220px]/card:text-3xl">
            {value}
          </CardTitle>
          {badge && <CardAction>{badge}</CardAction>}
        </CardHeader>
        {(footer || subtext) && (
          <CardFooter className="flex-col items-start gap-1 text-sm">
            {footer || <p className="text-muted-foreground text-xs">{subtext}</p>}
          </CardFooter>
        )}
      </Card>
    );
  }

  if (variant === "overview-compact") {
    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-lg border bg-card p-3.5",
          TONE_BORDER[tone],
          className,
        )}
      >
        {IconComp && (
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full",
              ICON_BG[tone],
              iconClassName,
            )}
          >
            <IconComp className="size-5" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {subtext && <p className="text-[11px] text-muted-foreground">{subtext}</p>}
        </div>
      </div>
    );
  }

  if (variant === "right-icon") {
    return (
      <Card
        className={cn("bg-card/60 p-4 backdrop-blur-xs shadow-xs", TONE_BORDER[tone], className)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
            <p className="text-2xl font-bold tabular-nums">{value}</p>
            {subtext && <p className="text-xs text-muted-foreground">{subtext}</p>}
          </div>
          {IconComp && (
            <IconComp className={cn("size-4 shrink-0 text-muted-foreground", iconClassName)} />
          )}
        </div>
      </Card>
    );
  }

  if (variant === "header-metric") {
    return (
      <Card className={cn("shadow-xs", TONE_BORDER[tone], className)}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </CardTitle>
          {IconComp && <IconComp className={cn("size-4 text-muted-foreground", iconClassName)} />}
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="text-2xl font-black tabular-nums">{value}</div>
          {subtext && <p className="mt-1 text-xs text-muted-foreground">{subtext}</p>}
        </CardContent>
      </Card>
    );
  }

  // Default: tinted-icon (Categories, Coupons, generic compact metric card)
  return (
    <Card className={cn("p-4 shadow-xs", TONE_BORDER[tone], className)}>
      <div className="flex items-center gap-3.5">
        {IconComp && (
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg",
              ICON_BG[tone],
              iconClassName,
            )}
          >
            <IconComp className="size-5" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {subtext && <p className="text-[11px] text-muted-foreground">{subtext}</p>}
        </div>
      </div>
    </Card>
  );
}

export default KpiStatCard;
