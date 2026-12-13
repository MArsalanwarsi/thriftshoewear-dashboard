"use client";

import * as React from "react";
import { UploadCloud } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * UploadProgressBar displays consistent upload compression & transfer progress across R2 uploaders.
 */
export function UploadProgressBar({
  progress = 0,
  label = "Uploading to Cloudflare R2...",
  className,
}) {
  return (
    <div className={cn("w-full max-w-sm space-y-2 py-2 text-center", className)}>
      <div className="flex items-center justify-center gap-2 text-xs font-medium text-foreground">
        <Spinner className="size-4 text-primary" />
        <span>
          {label} {progress}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
        />
      </div>
    </div>
  );
}

/**
 * UploadDropzone unifies drag-and-drop zones for single, gallery, and modal media uploads.
 */
export function UploadDropzone({
  onFilesSelected,
  disabled = false,
  uploading = false,
  progress = 0,
  uploadLabel = "Compressing & Uploading to R2...",
  variant = "standard",
  onClick,
  className,
  children,
}) {
  const [isDragging, setIsDragging] = React.useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !uploading) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled || uploading) return;
    if (e.dataTransfer?.files?.length) {
      onFilesSelected?.(e.dataTransfer.files);
    }
  };

  const paddingClass = variant === "strip" ? "px-4 py-3" : variant === "compact" ? "p-4" : "p-5";

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => {
        if (!disabled && !uploading) onClick?.();
      }}
      className={cn(
        "relative flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition-all",
        paddingClass,
        disabled ? "cursor-not-allowed opacity-50" : onClick ? "cursor-pointer" : "",
        isDragging
          ? "border-primary bg-primary/10"
          : "border-border/80 bg-muted/15 hover:border-primary/60 hover:bg-muted/25",
        className,
      )}
    >
      {uploading ? (
        <UploadProgressBar progress={progress} label={uploadLabel} />
      ) : (
        children || (
          <div className="rounded-full bg-muted p-2.5 text-muted-foreground">
            <UploadCloud className="size-5" />
          </div>
        )
      )}
    </div>
  );
}
