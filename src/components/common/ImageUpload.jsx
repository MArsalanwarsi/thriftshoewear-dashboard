"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { FolderOpen, Trash2, UploadCloud, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
const MediaGalleryDialog = dynamic(
  () => import("./MediaGalleryDialog").then((m) => m.MediaGalleryDialog),
  { ssr: false },
);
import {
  ALLOWED_RASTER_MIME,
  fetchMediaUsage,
  uploadSingle,
  validateRasterImages,
} from "@/api/uploadApi";
import { compressImageBeforeUpload } from "@/lib/imageCompression";
import { isSafeInputUrl } from "@/lib/sanitize";
import { MediaDeleteAlertDialog } from "./MediaDeleteAlertDialog";
import { UploadDropzone, UploadProgressBar } from "./UploadDropzone";

export function ImageUpload({
  value = "",
  onChange,
  folder = "products",
  label,
  helperText,
  aspectRatio = "auto",
  disabled = false,
  className = "",
}) {
  // Support value as string or object { url }
  const currentUrl = typeof value === "object" && value !== null ? value.url : value || "";

  const [previewUrl, setPreviewUrl] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [galleryOpen, setGalleryOpen] = React.useState(false);
  const [deletePromptOpen, setDeletePromptOpen] = React.useState(false);

  const fileInputRef = React.useRef(null);
  const blobUrlRef = React.useRef("");

  const clearLocalBlob = React.useCallback(() => {
    if (blobUrlRef.current) {
      try {
        URL.revokeObjectURL(blobUrlRef.current);
      } catch {
        // Ignore revoke errors
      }
      blobUrlRef.current = "";
    }
    setPreviewUrl("");
  }, []);

  const [previewForUrl, setPreviewForUrl] = React.useState("");

  React.useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        try {
          URL.revokeObjectURL(blobUrlRef.current);
        } catch {
          // Ignore revoke errors
        }
        blobUrlRef.current = "";
      }
    };
  }, []);

  // Handle local file selection
  const handleFile = async (file) => {
    if (!file) return;
    const check = validateRasterImages([file], {
      maxFiles: 1,
      allowedMimeTypes: ALLOWED_RASTER_MIME,
    });
    if (!check.ok) {
      return toast.error(check.error);
    }

    // Instant local preview
    clearLocalBlob();
    const localBlob = URL.createObjectURL(file);
    blobUrlRef.current = localBlob;
    setPreviewForUrl(currentUrl);
    setPreviewUrl(localBlob);
    setUploading(true);
    setProgress(5);

    try {
      const optimizedFile = await compressImageBeforeUpload(file);
      const result = await uploadSingle(optimizedFile, (pct) => setProgress(pct), { folder });
      setProgress(100);
      clearLocalBlob();
      onChange?.(result.url, result);
      toast.success("Image compressed to WebP and uploaded to Cloudflare R2");
    } catch (err) {
      toast.error(err.message || "Upload failed");
      // Revert preview to currentUrl
      clearLocalBlob();
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Handle removal
  const handleClear = () => {
    clearLocalBlob();
    onChange?.("", null);
  };

  // Handle gallery picker selection
  const handleGallerySelect = (selected) => {
    const chosenUrl = typeof selected === "string" ? selected : selected?.url;
    if (chosenUrl) {
      clearLocalBlob();
      onChange?.(chosenUrl, selected);
      toast.success("Image selected from Media Library");
    }
  };

  const activeDisplayUrl =
    (uploading || previewForUrl === currentUrl ? previewUrl : "") || currentUrl;

  const aspectClass =
    aspectRatio === "square"
      ? "aspect-square max-h-48"
      : aspectRatio === "video"
        ? "aspect-video max-h-48"
        : aspectRatio === "wide"
          ? "aspect-[21/9] max-h-36"
          : "min-h-36 max-h-48";

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && <Label className="text-xs font-semibold">{label}</Label>}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFile(e.target.files[0]);
          }
        }}
      />

      {activeDisplayUrl &&
      (activeDisplayUrl.startsWith("blob:") ||
        isSafeInputUrl(activeDisplayUrl, { allowRelative: true })) ? (
        // Preview Card
        <div className="relative group rounded-none border border-border bg-card overflow-hidden transition-all shadow-xs">
          <div className={`w-full flex items-center justify-center bg-muted/30 p-2 ${aspectClass}`}>
            <img
              src={activeDisplayUrl}
              alt={label || "Uploaded preview"}
              className="max-h-full max-w-full object-contain rounded-none"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>

          {/* Upload Progress Overlay */}
          {uploading && (
            <div className="absolute inset-0 bg-background/80 backdrop-blur-xs flex flex-col items-center justify-center p-4">
              <UploadProgressBar progress={progress} label="Compressing & Uploading..." />
            </div>
          )}

          {/* Action Overlay */}
          {!uploading && !disabled && (
            <div className="flex items-center justify-between border-t border-border px-3 py-1.5 bg-muted/40 text-xs">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2 gap-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud className="size-3.5" /> Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2 gap-1 text-muted-foreground hover:text-foreground"
                  onClick={() => setGalleryOpen(true)}
                >
                  <FolderOpen className="size-3.5" /> Gallery
                </Button>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                  onClick={handleClear}
                  title="Remove from form"
                >
                  <X className="size-3.5 mr-0.5" /> Detach
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => setDeletePromptOpen(true)}
                  title="Verify usage & permanently delete from Cloudflare R2"
                >
                  <Trash2 className="size-3.5 mr-0.5" /> Delete
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <UploadDropzone
          onFilesSelected={(files) => handleFile(files[0])}
          disabled={disabled}
          uploading={uploading}
          progress={progress}
          uploadLabel="Uploading to R2..."
          variant="compact"
          onClick={() => fileInputRef.current?.click()}
        >
          <div className="rounded-full bg-muted p-2.5 text-muted-foreground">
            <UploadCloud className="size-5" />
          </div>

          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              Click to browse or drag &amp; drop photo
            </p>
            <p className="text-[11px] text-muted-foreground">
              Auto-converts to WebP, strips EXIF metadata (max 10MB)
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs px-2.5 font-medium pointer-events-none"
            >
              Choose File
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs px-2.5 font-medium"
              onClick={(e) => {
                e.stopPropagation();
                setGalleryOpen(true);
              }}
            >
              <FolderOpen className="mr-1 size-3.5" /> Media Gallery
            </Button>
          </div>
        </UploadDropzone>
      )}

      {helperText && <p className="text-[11px] text-muted-foreground">{helperText}</p>}

      {/* Media Gallery Dialog */}
      <MediaGalleryDialog
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        onSelect={handleGallerySelect}
        multiple={false}
        initialFolder={folder}
      />

      {/* Cloud Deletion Confirmation */}
      <MediaDeleteAlertDialog
        open={deletePromptOpen}
        target={currentUrl}
        checkUsage={fetchMediaUsage}
        onOpenChange={setDeletePromptOpen}
        onDeleted={handleClear}
        confirmLabel="Delete from R2"
        extraDescription={
          <p>
            If you only want to remove it from this form without deleting the cloud file, choose
            Cancel and click &quot;Detach&quot;.
          </p>
        }
      />
    </div>
  );
}

export default ImageUpload;
