"use client";

import * as React from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import {
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  RefreshCw,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { isSafeInputUrl } from "@/lib/sanitize";
import {
  ALLOWED_RASTER_MIME,
  fetchMedia,
  fetchMediaUsage,
  uploadMultiple,
  uploadSingle,
  validateRasterImages,
} from "@/api/uploadApi";
import { hasModuleAccess } from "@/config/modules";
import { compressImageBeforeUpload } from "@/lib/imageCompression";
import { sanitizePlainText } from "@/lib/sanitize";
import { SearchInput } from "./AdminFilterBar";
import { MediaDeleteAlertDialog } from "./MediaDeleteAlertDialog";
import { AdminEmptyState } from "./TableStates";
import { UploadDropzone } from "./UploadDropzone";

const FOLDERS = [
  { id: "all", label: "All Folders" },
  { id: "site", label: "Site Assets" },
  { id: "products", label: "Products" },
  { id: "categories", label: "Categories" },
  { id: "profiles", label: "Avatars" },
  { id: "payments", label: "Receipts" },
  { id: "uploads", label: "Uploads" },
];

function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function formatDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Recent";
  }
}

export function MediaGalleryDialog({
  open,
  onOpenChange,
  onSelect,
  multiple = false,
  initialFolder = "all",
  title = "Cloudflare R2 Media Library",
}) {
  const currentUser = useSelector((state) => state.auth?.user);
  const visibleFolders = React.useMemo(
    () =>
      FOLDERS.filter((f) => {
        if (f.id === "payments") return hasModuleAccess(currentUser, "payments");
        if (f.id === "profiles") return hasModuleAccess(currentUser, "users");
        return true;
      }),
    [currentUser],
  );
  const [media, setMedia] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedItems, setSelectedItems] = React.useState([]);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  // Default browse view to "all" so images uploaded in Site Assets or other folders are immediately pickable
  const [folder, setFolder] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [pagination, setPagination] = React.useState({ page: 1, limit: 20, total: 0, pages: 1 });

  // Uploading state inside the gallery modal
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const fileInputRef = React.useRef(null);

  // Deletion prompt state
  const [deletingItem, setDeletingItem] = React.useState(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load media when dialog opens or filters change
  const loadMedia = React.useCallback(
    async (pageToLoad = 1, { sync = false } = {}) => {
      setLoading(true);
      try {
        const res = await fetchMedia({
          page: pageToLoad,
          limit: 20,
          search: sanitizePlainText(debouncedSearch, { maxLength: 100 }),
          folder: folder === "all" ? "" : folder,
          ...(sync ? { sync: true } : {}),
        });
        setMedia(res.media || []);
        setPagination(
          res.pagination || {
            page: pageToLoad,
            limit: 20,
            total: (res.media || []).length,
            pages: 1,
          },
        );
        setPage(pageToLoad);
      } catch (err) {
        toast.error(err.message || "Failed to load media library");
      } finally {
        setLoading(false);
      }
    },
    [debouncedSearch, folder],
  );

  React.useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setSelectedItems([]);
        loadMedia(1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, loadMedia]);

  // Handle image selection
  const toggleSelect = (item) => {
    if (multiple) {
      setSelectedItems((prev) => {
        const exists = prev.some((x) => (x.key && x.key === item.key) || x.url === item.url);
        if (exists) {
          return prev.filter((x) => (x.key ? x.key !== item.key : x.url !== item.url));
        } else {
          return [...prev, item];
        }
      });
    } else {
      setSelectedItems([item]);
    }
  };

  const isItemSelected = (item) => {
    return selectedItems.some((x) => (x.key && x.key === item.key) || x.url === item.url);
  };

  // Handle final Insert / Select
  const handleConfirmSelection = () => {
    if (selectedItems.length === 0) return;
    if (multiple) {
      onSelect?.(selectedItems);
    } else {
      onSelect?.(selectedItems[0]);
    }
    onOpenChange?.(false);
  };

  // Handle File Upload directly inside gallery
  const handleUploadFiles = async (files) => {
    const check = validateRasterImages(files, {
      maxFiles: 10,
      allowedMimeTypes: ALLOWED_RASTER_MIME,
    });
    if (!check.ok) {
      return toast.error(check.error);
    }
    const fileList = check.files;
    setUploading(true);
    setUploadProgress(10);

    try {
      const defaultUploadFolder = initialFolder && initialFolder !== "all" ? initialFolder : "site";
      const targetFolder = folder === "all" ? defaultUploadFolder : folder;
      const optimizedFiles = await Promise.all(fileList.map((f) => compressImageBeforeUpload(f)));
      let uploadedResults = [];

      if (optimizedFiles.length === 1) {
        const res = await uploadSingle(optimizedFiles[0], (pct) => setUploadProgress(pct), {
          folder: targetFolder,
        });
        uploadedResults = [res];
      } else {
        const res = await uploadMultiple(optimizedFiles, (pct) => setUploadProgress(pct), {
          folder: targetFolder,
        });
        uploadedResults = res.files || [];
      }

      toast.success(
        `Successfully uploaded ${uploadedResults.length} image${uploadedResults.length > 1 ? "s" : ""} to Cloudflare R2`,
      );
      setUploadProgress(100);
      await loadMedia(1);

      // Auto-select newly uploaded items
      if (multiple) {
        setSelectedItems((prev) => [...prev, ...uploadedResults]);
      } else if (uploadedResults.length > 0) {
        setSelectedItems([uploadedResults[0]]);
      }
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-5 gap-3">
          <DialogHeader className="pb-1 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2">
                  <ImageIcon className="size-5 text-primary" />
                  {title}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Browse, search, upload, and select WebP optimized assets stored in Cloudflare R2.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Upload Drop Zone & Progress Indicator */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            multiple
            className="hidden"
            onChange={(e) => handleUploadFiles(e.target.files)}
          />
          <UploadDropzone
            onFilesSelected={handleUploadFiles}
            uploading={uploading}
            progress={uploadProgress}
            uploadLabel="Compressing & Uploading to R2..."
            variant="strip"
          >
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <UploadCloud className="size-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">Drag and drop images here, or</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 text-xs px-2.5 font-medium"
                onClick={() => fileInputRef.current?.click()}
              >
                Browse Files
              </Button>
              <span className="text-[11px] text-muted-foreground/80">
                (Auto-compresses to WebP)
              </span>
            </div>
          </UploadDropzone>

          {/* Filter Bar & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search images by name or key..."
              className="h-8 flex-1"
              inputClassName="text-xs"
            />

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
              <div className="flex items-center rounded-md border bg-muted/40 p-0.5 text-xs">
                {visibleFolders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFolder(f.id)}
                    className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${
                      folder === f.id
                        ? "bg-background font-semibold text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8 shrink-0"
                onClick={() => loadMedia(1, { sync: true })}
                title="Refresh Media Library"
                aria-label="Refresh Media Library"
              >
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          {/* Media Grid */}
          <div className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto rounded-lg border border-border bg-background/50 p-3">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground py-16">
                <Spinner className="size-6 text-primary" />
                <span className="text-xs">Fetching media from Cloudflare R2...</span>
              </div>
            ) : media.length === 0 ? (
              <AdminEmptyState
                icon={ImageIcon}
                title="No media files found"
                description={
                  search
                    ? `No matches for "${search}". Try clearing search keywords.`
                    : "Upload images using the drag-and-drop zone above to store them in R2."
                }
                action={
                  search ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setSearch("")}
                    >
                      Clear Search
                    </Button>
                  ) : null
                }
                variant="card"
                className="border-0 py-12"
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {media.map((item, idx) => {
                  const selected = isItemSelected(item);
                  const displayName = item.originalName || item.key?.split("/").pop() || "Image";
                  const displaySize = formatBytes(item.size);
                  const displayFormat = (item.format || "webp").toUpperCase();
                  const displayDate = formatDate(item.createdAt);

                  return (
                    <div
                      key={item._id || item.key || idx}
                      role="button"
                      tabIndex={0}
                      aria-pressed={selected}
                      aria-label={`Select ${displayName}`}
                      onClick={() => toggleSelect(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleSelect(item);
                        }
                      }}
                      className={`group relative flex flex-col rounded-lg border overflow-hidden cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        selected
                          ? "border-primary ring-2 ring-primary/30 shadow-xs bg-primary/5"
                          : "border-border hover:border-foreground/30 bg-card"
                      }`}
                    >
                      {/* Image Preview Container */}
                      <div className="relative aspect-square w-full bg-muted/40 overflow-hidden">
                        {isSafeInputUrl(item.url, { allowRelative: true }) ? (
                          <img
                            src={item.url}
                            alt={displayName}
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : null}

                        {/* Selection check icon */}
                        <div
                          className={`absolute top-1.5 left-1.5 rounded-md p-1 transition-opacity ${
                            selected
                              ? "bg-primary text-primary-foreground opacity-100"
                              : "bg-background/80 text-muted-foreground opacity-0 group-hover:opacity-100"
                          }`}
                        >
                          {multiple ? (
                            selected ? (
                              <CheckSquare className="size-3.5 fill-current" />
                            ) : (
                              <Square className="size-3.5" />
                            )
                          ) : (
                            <Check className="size-3.5" />
                          )}
                        </div>

                        {/* Format badge */}
                        <div className="absolute bottom-1.5 left-1.5">
                          <Badge
                            variant="secondary"
                            className="text-[9px] px-1 py-0 bg-background/80 backdrop-blur-xs font-mono font-semibold"
                          >
                            {displayFormat}
                          </Badge>
                        </div>

                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingItem(item);
                          }}
                          className="absolute top-1.5 right-1.5 rounded-md p-1 bg-background/85 text-destructive hover:bg-destructive hover:text-destructive-foreground opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-xs"
                          title="Verify usage & delete from Cloudflare R2"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      {/* Metadata Details */}
                      <div className="p-2 space-y-0.5 text-left border-t bg-card/90">
                        <p
                          className="text-xs font-medium text-foreground truncate"
                          title={displayName}
                        >
                          {displayName}
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>{displaySize}</span>
                          <span>{displayDate}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pagination & Footer actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1 border-t border-border text-xs">
            {/* Pagination Controls */}
            <div className="flex items-center gap-2 text-muted-foreground">
              <span>
                Total:{" "}
                <strong className="text-foreground">{pagination.total || media.length}</strong>{" "}
                items
              </span>
              {pagination.pages > 1 && (
                <div className="flex items-center gap-1 ml-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-6"
                    disabled={page <= 1 || loading}
                    onClick={() => loadMedia(page - 1)}
                  >
                    <ChevronLeft className="size-3" />
                  </Button>
                  <span className="text-[11px] px-1 font-mono">
                    {page} / {pagination.pages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-6"
                    disabled={page >= pagination.pages || loading}
                    onClick={() => loadMedia(page + 1)}
                  >
                    <ChevronRight className="size-3" />
                  </Button>
                </div>
              )}
            </div>

            {/* Selection actions */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {selectedItems.length > 0 ? (
                  <strong className="text-primary font-semibold">
                    {selectedItems.length} selected
                  </strong>
                ) : (
                  "None selected"
                )}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => onOpenChange?.(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 text-xs font-semibold"
                disabled={selectedItems.length === 0}
                onClick={handleConfirmSelection}
              >
                {multiple
                  ? `Insert ${selectedItems.length > 0 ? `(${selectedItems.length})` : ""}`
                  : "Select Image"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Alert Dialog for Permanent R2 Deletion */}
      <MediaDeleteAlertDialog
        open={Boolean(deletingItem)}
        target={deletingItem}
        checkUsage={fetchMediaUsage}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeletingItem(null);
        }}
        onDeleted={(removed) => {
          setMedia((prev) =>
            prev.filter((x) => (x.key ? x.key !== removed?.key : x.url !== removed?.url)),
          );
          setSelectedItems((prev) =>
            prev.filter((x) => (x.key ? x.key !== removed?.key : x.url !== removed?.url)),
          );
        }}
        confirmLabel="Delete Permanently"
        extraDescription={
          <p>
            Are you sure you want to delete{" "}
            <strong className="text-foreground">
              {deletingItem?.originalName || deletingItem?.key}
            </strong>
            ? Images actively referenced in products, categories, or site assets cannot be deleted.
          </p>
        }
      />
    </>
  );
}

export default MediaGalleryDialog;
