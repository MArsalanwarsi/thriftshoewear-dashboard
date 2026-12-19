import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { sanitizeSafeUrl } from "../../lib/url";
import { cn } from "../../lib/utils";

function Avatar({ className, ...props }) {
  return (
    <AvatarPrimitive.Root
      className={cn("relative flex size-9 shrink-0 overflow-hidden rounded-full", className)}
      {...props}
    />
  );
}

function AvatarImage({ className, src, ...props }) {
  const safeSrc =
    typeof src === "string" && src ? sanitizeSafeUrl(src, { allowRelative: true }) : undefined;
  return (
    <AvatarPrimitive.Image
      className={cn("aspect-square size-full", className)}
      src={safeSrc || undefined}
      {...props}
    />
  );
}

function AvatarFallback({ className, ...props }) {
  return (
    <AvatarPrimitive.Fallback
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-muted text-sm font-medium",
        className,
      )}
      {...props}
    />
  );
}

export { Avatar, AvatarFallback, AvatarImage };
