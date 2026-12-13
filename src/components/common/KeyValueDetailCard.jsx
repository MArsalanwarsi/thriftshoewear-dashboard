import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/common/CopyButton";
import { cn } from "@/lib/utils";

const COLS_CLASS = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
};

/**
 * KeyValueDetailCard standardizes read-only metadata summary cards across order, payment, user, and log inspections.
 */
export function KeyValueDetailCard({
  title,
  icon: IconComp,
  rows = [],
  columns = 2,
  variant = "card",
  footer,
  className,
}) {
  const grid = (
    <dl className={cn("grid gap-3 text-sm", COLS_CLASS[columns] || COLS_CLASS[2])}>
      {rows
        .filter((row) => row && row.value !== undefined)
        .map((row) => (
          <div key={row.label} className={cn("space-y-0.5", row.fullWidth && "sm:col-span-full")}>
            <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
            <dd
              className={cn(
                "flex items-center gap-1.5 font-medium text-foreground break-words",
                row.mono && "font-mono text-xs",
              )}
            >
              <span>{row.value || "—"}</span>
              {row.copyable && row.value && (
                <CopyButton value={row.value} label={`Copy ${row.label}`} />
              )}
            </dd>
          </div>
        ))}
    </dl>
  );

  if (variant === "bordered-box") {
    return (
      <div className={cn("space-y-3 rounded-lg border bg-muted/20 p-3.5", className)}>
        {title && (
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {IconComp && <IconComp className="size-3.5" />}
            {title}
          </h4>
        )}
        {grid}
        {footer}
      </div>
    );
  }

  return (
    <Card className={cn("shadow-xs", className)}>
      {title && (
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            {IconComp && <IconComp className="size-4 text-primary" />}
            {title}
          </CardTitle>
        </CardHeader>
      )}
      <CardContent className={cn("space-y-3", !title && "pt-5")}>
        {grid}
        {footer}
      </CardContent>
    </Card>
  );
}

export default KeyValueDetailCard;
