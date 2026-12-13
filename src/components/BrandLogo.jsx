import { PackageCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * BrandLogo renders the Thrift Shoe Wear admin brand mark + wordmark across auth & sidebar shells.
 */
export function BrandLogo({ variant = "auth", className }) {
  if (variant === "sidebar") {
    return (
      <div className={cn("flex items-center gap-3", className)}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
          <PackageCheck className="size-5" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="text-sm font-black tracking-tight">Thrift Shoe Wear</span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Admin Dashboard
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <PackageCheck className="size-5" />
      </div>
      <div>
        <p className="text-sm font-semibold">Thrift Shoe Wear</p>
        <p className="text-xs text-muted-foreground">Admin operations dashboard</p>
      </div>
    </div>
  );
}

export default BrandLogo;
