import { AlertCircle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ALERT_VARIANTS = {
  error: {
    container: "border-destructive/30 bg-destructive/10 text-destructive",
    icon: AlertCircle,
  },
  warning: {
    container:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200",
    icon: ShieldAlert,
  },
  success: {
    container:
      "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200",
    icon: CheckCircle2,
  },
  info: {
    container:
      "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200",
    icon: Info,
  },
};

/**
 * InlineAlertBanner provides dark-mode aware status and validation banners.
 */
export function InlineAlertBanner({ variant = "error", title, action, className, children }) {
  const cfg = ALERT_VARIANTS[variant] || ALERT_VARIANTS.error;
  const IconComp = cfg.icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
        cfg.container,
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <IconComp className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-0.5">
          {title && <p className="font-semibold">{title}</p>}
          <div className="text-xs sm:text-sm">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * AccessDeniedCard renders a canonical Super Admin restriction notice.
 */
export function AccessDeniedCard({
  title = "Super Admin Access Required",
  message = "This control panel is restricted to Super Admin accounts.",
  className,
}) {
  return (
    <Card className={cn("border-destructive/40 bg-destructive/5", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <ShieldAlert className="size-5" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{message}</CardContent>
    </Card>
  );
}
