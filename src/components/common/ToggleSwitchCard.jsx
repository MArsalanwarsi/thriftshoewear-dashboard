"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const TONE_MAP = {
  default: "",
  warning: "border-amber-300 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20",
  destructive: "border-destructive/60 bg-destructive/5",
};

/**
 * ToggleSwitchCard unifies labeled Switch cards and rows across Features, Settings, Coupons, and Product forms.
 */
export function ToggleSwitchCard({
  id,
  title,
  description,
  badge,
  icon: IconComp,
  checked = false,
  onCheckedChange,
  disabled = false,
  ariaLabel,
  variant = "card",
  tone = "default",
  className,
  children,
}) {
  if (variant === "compact") {
    return (
      <label
        className={cn(
          "flex cursor-pointer items-center gap-2 text-sm",
          disabled && "opacity-60",
          className,
        )}
      >
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          aria-label={ariaLabel || title}
        />
        <span>{title}</span>
      </label>
    );
  }

  if (variant === "row") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-lg border p-4",
          TONE_MAP[tone],
          className,
        )}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {IconComp && <IconComp className="size-4 text-muted-foreground" />}
            <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
              {title}
            </Label>
            {badge}
          </div>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          aria-label={ariaLabel || title}
        />
      </div>
    );
  }

  return (
    <Card className={cn("shadow-xs transition-colors", TONE_MAP[tone], className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {IconComp && <IconComp className="size-4 text-muted-foreground" />}
            <CardTitle className="text-base">{title}</CardTitle>
            {badge}
          </div>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          aria-label={ariaLabel || title}
        />
      </CardHeader>
      {children && <CardContent>{children}</CardContent>}
    </Card>
  );
}

export default ToggleSwitchCard;
