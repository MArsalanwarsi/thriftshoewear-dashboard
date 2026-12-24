"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { categoryApi } from "@/api/categoryApi";
import { productApi } from "@/api/productApi";
import { formatCurrency, humanize } from "@/lib/format";
import { isSafeInputUrl } from "@/lib/sanitize";
import { RecordDetailDialog } from "@/components/common/RecordDetailDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";

export const THRIFT_CONDITIONS = [
  {
    value: "new",
    label: "Brand New / Deadstock",
    color:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  {
    value: "like_new",
    label: "Like New / Mint",
    color:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/40 dark:bg-sky-950/40 dark:text-sky-300",
  },
  {
    value: "excellent",
    label: "Excellent",
    color:
      "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/40 dark:bg-indigo-950/40 dark:text-indigo-300",
  },
  {
    value: "good",
    label: "Good / Gently Used",
    color:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300",
  },
  {
    value: "fair",
    label: "Fair / Pre-loved",
    color:
      "border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300",
  },
];

export const PRODUCT_STATUSES = [
  { value: "active", label: "Active", variant: "success" },
  { value: "draft", label: "Draft", variant: "warning" },
  { value: "inactive", label: "Inactive", variant: "muted" },
  { value: "out_of_stock", label: "Out of Stock", variant: "destructive" },
  { value: "archived", label: "Archived", variant: "destructive" },
];

export default function ProductsPage() {
  const router = useRouter();
  const token = useSelector((state) => state.auth?.token);

  // Data states
  const [products, setProducts] = React.useState([]);
  const [categories, setCategories] = React.useState([]);
  const [pagination, setPagination] = React.useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  // Filter states
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("__all");
  const [conditionFilter, setConditionFilter] = React.useState("__all");
  const [statusFilter, setStatusFilter] = React.useState("__all");
  const [productTypeFilter, setProductTypeFilter] = React.useState("__all");
  const [page, setPage] = React.useState(1);

  // Confirmation & detail modal state
  const [detailProduct, setDetailProduct] = React.useState(null);
  const [vectorPending, setVectorPending] = React.useState(false);
  const [batchVectorPending, setBatchVectorPending] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [deleteImpact, setDeleteImpact] = React.useState(null);
  const [impactLoading, setImpactLoading] = React.useState(false);
  const [deleteUnusedImages, setDeleteUnusedImages] = React.useState(false);
  const [permanentDelete, setPermanentDelete] = React.useState(false);
  const [actionPending, setActionPending] = React.useState(false);

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load categories on mount
  React.useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        const res = await categoryApi.getCategories({ limit: 100 }, token);
        if (active && res.data?.categories) {
          setCategories(res.data.categories);
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      }
    }
    loadCategories();
    return () => {
      active = false;
    };
  }, [token]);

  // Fetch products
  const fetchProducts = React.useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const params = {
          page,
          limit: 20,
          includeDeleted: "true",
        };

        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (categoryFilter !== "__all") params.category = categoryFilter;
        if (conditionFilter !== "__all") params.condition = conditionFilter;
        if (statusFilter !== "__all") params.status = statusFilter;
        if (productTypeFilter !== "__all") params.productType = productTypeFilter;

        const res = await productApi.getProducts(params, token);
        const list = res.data?.products || res.products || [];
        const meta = res.meta ||
          res.data?.pagination || { total: list.length, page: 1, pages: 1, limit: 20 };

        setProducts(list);
        setPagination(meta);
      } catch (err) {
        toast.error(err.message || "Failed to load products");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      token,
      page,
      debouncedSearch,
      categoryFilter,
      conditionFilter,
      statusFilter,
      productTypeFilter,
    ],
  );

  React.useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchProducts();
    });
    return () => {
      active = false;
    };
  }, [fetchProducts]);

  // Reset filters
  const handleResetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryFilter("__all");
    setConditionFilter("__all");
    setStatusFilter("__all");
    setProductTypeFilter("__all");
    setPage(1);
  };

  const hasActiveFilters =
    search !== "" ||
    categoryFilter !== "__all" ||
    conditionFilter !== "__all" ||
    statusFilter !== "__all" ||
    productTypeFilter !== "__all";

  // Quick flag toggle (Featured, New Arrival)
  const togglingFlagsRef = React.useRef(new Set());
  const handleToggleFlag = async (product, flagName) => {
    const key = `${product._id}:${flagName}`;
    if (togglingFlagsRef.current.has(key)) return;
    togglingFlagsRef.current.add(key);
    const nextVal = !product[flagName];
    try {
      await productApi.updateFlags(product._id, { [flagName]: nextVal }, token);
      toast.success(`${humanize(flagName)} updated`);
      setProducts((current) =>
        current.map((p) => (p._id === product._id ? { ...p, [flagName]: nextVal } : p)),
      );
      setDetailProduct((curr) =>
        curr && curr._id === product._id ? { ...curr, [flagName]: nextVal } : curr,
      );
    } catch (err) {
      toast.error(err.message || `Failed to update ${flagName}`);
    } finally {
      togglingFlagsRef.current.delete(key);
    }
  };

  const closeDeleteConfirm = () => {
    setDeleteTarget(null);
    setDeleteImpact(null);
    setImpactLoading(false);
    setDeleteUnusedImages(false);
    setPermanentDelete(false);
  };

  const openDeleteConfirm = async (product, { defaultPermanent = false } = {}) => {
    setDeleteTarget(product);
    setDeleteImpact(null);
    setDeleteUnusedImages(defaultPermanent);
    setPermanentDelete(defaultPermanent);
    setImpactLoading(true);
    try {
      const res = await productApi.getDeletionImpact(product._id, token);
      const impact = res.data || null;
      setDeleteImpact(impact);
      if (defaultPermanent && impact?.exclusiveCount === 0) {
        setDeleteUnusedImages(false);
      }
    } catch {
      setDeleteImpact(null);
    } finally {
      setImpactLoading(false);
    }
  };

  // Archive or Permanently Delete Product (with optional unused R2 image cleanup)
  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    setActionPending(true);
    try {
      const res = await productApi.deleteProduct(
        deleteTarget._id,
        {
          deleteUnusedImages: deleteUnusedImages ? "true" : undefined,
          permanent: permanentDelete ? "true" : undefined,
        },
        token,
      );
      const deletedImgs = res.data?.deletedImagesCount || 0;
      const skippedImgs = res.data?.skippedSharedImagesCount || 0;
      const baseMsg = permanentDelete
        ? `Product "${deleteTarget.name}" permanently deleted`
        : `Product "${deleteTarget.name}" archived`;
      const imgNote =
        deleteUnusedImages && (deletedImgs > 0 || skippedImgs > 0)
          ? ` (${deletedImgs} unused R2 image${deletedImgs === 1 ? "" : "s"} deleted${skippedImgs > 0 ? `, ${skippedImgs} shared image${skippedImgs === 1 ? "" : "s"} kept` : ""})`
          : "";
      toast.success(`${baseMsg}${imgNote}`);
      closeDeleteConfirm();
      fetchProducts(true);
    } catch (err) {
      toast.error(err.message || "Failed to delete product");
    } finally {
      setActionPending(false);
    }
  };

  // Restore Soft Deleted Product
  const handleRestoreProduct = async (product) => {
    try {
      await productApi.restoreProduct(product._id, token);
      toast.success(`Product "${product.name}" restored as draft`);
      fetchProducts(true);
    } catch (err) {
      toast.error(err.message || "Failed to restore product");
    }
  };

  // Manual Vectorization (Single Product)
  const handleVectorizeProduct = async (product, force = false) => {
    if (!product?._id) return;
    setVectorPending(true);
    try {
      const res = await productApi.vectorizeProduct(product._id, { force }, token);
      const meta = res?.data?.embeddingMeta;
      if (res?.data?.skipped) {
        toast.info(`"${product.name}" vector is already up to date`);
      } else {
        toast.success(`"${product.name}" vectorized (${meta?.dimensions || 256}d)`);
      }
      if (meta) {
        setDetailProduct((prev) =>
          prev && prev._id === product._id ? { ...prev, embeddingMeta: meta } : prev,
        );
      }
      fetchProducts(true);
    } catch (err) {
      toast.error(err.message || "Failed to vectorize product");
    } finally {
      setVectorPending(false);
    }
  };

  // Manual Clear Vector (Single Product)
  const handleClearProductVector = async (product) => {
    if (!product?._id) return;
    setVectorPending(true);
    try {
      const res = await productApi.clearProductVector(product._id, token);
      const resetMeta = res?.data?.embeddingMeta || {
        model: null,
        dimensions: 0,
        contentHash: null,
        vectorizedAt: null,
      };
      toast.success(`Cleared vector for "${product.name}"`);
      setDetailProduct((prev) =>
        prev && prev._id === product._id ? { ...prev, embeddingMeta: resetMeta } : prev,
      );
      fetchProducts(true);
    } catch (err) {
      toast.error(err.message || "Failed to clear product vector");
    } finally {
      setVectorPending(false);
    }
  };

  // Manual Batch Vectorization (Unsynced Products)
  const handleVectorizeUnsynced = async () => {
    setBatchVectorPending(true);
    try {
      const res = await productApi.vectorizeBatch({ limit: 200, onlyUnsynced: true }, token);
      const vectorized = res?.data?.vectorized ?? 0;
      const skipped = res?.data?.skipped ?? 0;
      toast.success(`Batch vectorization: ${vectorized} updated, ${skipped} skipped`);
      fetchProducts(true);
    } catch (err) {
      toast.error(err.message || "Failed to batch vectorize products");
    } finally {
      setBatchVectorPending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header and Fast Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Product Catalog</h2>
          <p className="text-sm text-muted-foreground">
            Manage your thrift footwear, apparel inventory, grading, and multi-variant pricing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleVectorizeUnsynced}
            disabled={batchVectorPending || loading}
          >
            {batchVectorPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 size-4" />
            )}
            Vectorize Unsynced
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchProducts(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw className={`mr-2 size-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => router.push("/products/new")}>
            <Plus className="mr-2 size-4" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Filter and Search Card */}
      <Card>
        <CardHeader className="p-4 pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search Input */}
            <div className="relative w-full lg:max-w-xs">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search products, brand, SKU..."
                className="pl-8 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Category Filter */}
              <Select
                value={categoryFilter}
                onValueChange={(val) => {
                  setCategoryFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 w-[160px] text-xs">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Categories</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c._id} value={c._id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Condition Grade Filter */}
              <Select
                value={conditionFilter}
                onValueChange={(val) => {
                  setConditionFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 w-[150px] text-xs">
                  <SelectValue placeholder="All Conditions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Conditions</SelectItem>
                  {THRIFT_CONDITIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Status Filter */}
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-9 w-[140px] text-xs">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Statuses</SelectItem>
                  {PRODUCT_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-9 text-xs text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 size-3.5" />
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        {/* Data Table */}
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="w-[340px]">Product</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[70px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && !refreshing ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-12 rounded-md" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="h-3 w-28" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto size-8" />
                    </TableCell>
                  </TableRow>
                ))
              ) : products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Tag className="size-8 text-muted-foreground/60" />
                      <p className="text-base font-semibold">No products found</p>
                      <p className="text-xs text-muted-foreground max-w-sm">
                        {hasActiveFilters
                          ? "Try clearing or adjusting your search filters to find products."
                          : "Your catalog is empty. Click 'Add Product' to create your first listing."}
                      </p>
                      {hasActiveFilters && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="mt-2 text-xs"
                        >
                          Clear Filters
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                products.map((product) => {
                  const primaryImg =
                    product.images?.find((img) => img.isPrimary) || product.images?.[0];
                  const isArchived = product.isDeleted || product.status === "archived";

                  return (
                    <TableRow
                      key={product._id}
                      className={isArchived ? "bg-destructive/5 opacity-75" : undefined}
                    >
                      {/* Product Thumbnail & Clickable Name */}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {primaryImg?.url &&
                          isSafeInputUrl(primaryImg.url, { allowRelative: true }) ? (
                            <img
                              src={primaryImg.url}
                              alt={primaryImg.altText || product.name}
                              className="size-12 rounded-none object-cover border border-border shadow-2xs shrink-0"
                              loading="lazy"
                            />
                          ) : (
                            <div className="size-12 rounded-md bg-muted flex items-center justify-center text-xs font-mono text-muted-foreground border shrink-0">
                              TSW
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setDetailProduct(product)}
                              className="text-left font-semibold text-foreground hover:underline line-clamp-1 block cursor-pointer"
                            >
                              {product.name}
                            </button>
                            <p className="text-xs text-muted-foreground truncate">
                              {product.brand || "Thrift Shoe Wear"} ·{" "}
                              {product.category?.name || "Uncategorized"}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Price Range */}
                      <TableCell className="text-sm font-medium tabular-nums">
                        {product.priceRange?.minSalePrice ? (
                          <div className="flex flex-col">
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              {formatCurrency(product.priceRange.minSalePrice)}
                            </span>
                            <span className="text-xs text-muted-foreground line-through">
                              {formatCurrency(product.priceRange.minPrice)}
                            </span>
                          </div>
                        ) : product.priceRange?.minPrice !== product.priceRange?.maxPrice &&
                          product.priceRange?.maxPrice ? (
                          <span>
                            {formatCurrency(product.priceRange.minPrice)} –{" "}
                            {formatCurrency(product.priceRange.maxPrice)}
                          </span>
                        ) : (
                          <span>{formatCurrency(product.priceRange?.minPrice || 0)}</span>
                        )}
                      </TableCell>

                      {/* Status Badge */}
                      <TableCell>
                        <Badge
                          variant={
                            product.status === "active"
                              ? "success"
                              : product.status === "draft"
                                ? "warning"
                                : "destructive"
                          }
                        >
                          {humanize(product.status)}
                        </Badge>
                      </TableCell>

                      {/* Actions Dropdown */}
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8">
                              <MoreHorizontal className="size-4" />
                              <span className="sr-only">Actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => setDetailProduct(product)}>
                              <Eye className="mr-2 size-4" />
                              Inspect Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => router.push(`/products/${product._id}`)}
                            >
                              <Pencil className="mr-2 size-4" />
                              Edit Product
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a
                                href={`https://thriftshoewear.com/product/${encodeURIComponent(product.slug || "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <ExternalLink className="mr-2 size-4" />
                                View on Store
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleToggleFlag(product, "isFeatured")}
                            >
                              <Sparkles className="mr-2 size-4" />
                              {product.isFeatured ? "Unfeature" : "Mark Featured"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleToggleFlag(product, "isNewArrival")}
                            >
                              <Tag className="mr-2 size-4" />
                              {product.isNewArrival ? "Remove New Tag" : "Mark New Arrival"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {isArchived ? (
                              <>
                                <DropdownMenuItem onClick={() => handleRestoreProduct(product)}>
                                  <RotateCcw className="mr-2 size-4 text-emerald-600" />
                                  Restore Listing
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() =>
                                    openDeleteConfirm(product, { defaultPermanent: true })
                                  }
                                >
                                  <Trash2 className="mr-2 size-4" />
                                  Delete Permanently
                                </DropdownMenuItem>
                              </>
                            ) : (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => openDeleteConfirm(product)}
                              >
                                <Trash2 className="mr-2 size-4" />
                                Archive / Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          {/* Pagination Controls */}
          <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Showing page <strong className="text-foreground">{pagination.page}</strong> of{" "}
              <strong className="text-foreground">{pagination.pages || 1}</strong> · Total{" "}
              <strong className="text-foreground">{pagination.total}</strong> products
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="mr-1 size-4" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= (pagination.pages || 1) || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="ml-1 size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <RecordDetailDialog
        open={Boolean(detailProduct)}
        onOpenChange={(open) => !open && setDetailProduct(null)}
        title={detailProduct?.name}
        subtitle={
          detailProduct
            ? `${detailProduct.brand || "Thrift Shoe Wear"} · /product/${detailProduct.slug || ""}`
            : undefined
        }
        imageUrl={
          (detailProduct?.images?.find((img) => img.isPrimary) || detailProduct?.images?.[0])?.url
        }
        imageAlt={detailProduct?.name}
        badges={
          detailProduct && (
            <>
              <Badge
                variant={
                  detailProduct.status === "active"
                    ? "success"
                    : detailProduct.status === "draft"
                      ? "warning"
                      : "destructive"
                }
              >
                {humanize(detailProduct.status)}
              </Badge>
              <Badge variant="outline">{humanize(detailProduct.condition || "good")}</Badge>
              <Badge
                variant={detailProduct.embeddingMeta?.dimensions > 0 ? "secondary" : "outline"}
              >
                {detailProduct.embeddingMeta?.dimensions > 0
                  ? `Vectorized ${detailProduct.embeddingMeta.dimensions}d`
                  : "Not Vectorized"}
              </Badge>
              {detailProduct.isFeatured && <Badge variant="secondary">Featured</Badge>}
              {detailProduct.isNewArrival && <Badge variant="secondary">New Arrival</Badge>}
            </>
          )
        }
        fields={
          detailProduct
            ? [
                {
                  label: "Category",
                  value: `${detailProduct.category?.name || "Uncategorized"} (${detailProduct.productType || "shoes"} · ${detailProduct.gender || "unisex"})`,
                },
                {
                  label: "Stock Summary",
                  value: `${detailProduct.stockSummary?.availableStock ?? 0} in stock (${detailProduct.variants?.length || 0} variants)`,
                },
                {
                  label: "Price",
                  value: detailProduct.priceRange?.minSalePrice
                    ? `${formatCurrency(detailProduct.priceRange.minSalePrice)} (Reg: ${formatCurrency(detailProduct.priceRange.minPrice)})`
                    : formatCurrency(detailProduct.priceRange?.minPrice || 0),
                },
                { label: "SKU", value: detailProduct.variants?.[0]?.sku || "N/A", mono: true },
                {
                  label: "Vector Index",
                  value:
                    detailProduct.embeddingMeta?.dimensions > 0
                      ? `${detailProduct.embeddingMeta.model || "tsw-hash-v1"} · ${detailProduct.embeddingMeta.dimensions}d · ${
                          detailProduct.embeddingMeta.vectorizedAt
                            ? new Date(
                                detailProduct.embeddingMeta.vectorizedAt,
                              ).toLocaleDateString()
                            : "Manual"
                        }`
                      : "Not vectorized (manual trigger only)",
                  mono: detailProduct.embeddingMeta?.dimensions > 0,
                  fullWidth: true,
                },
                ...(detailProduct.conditionNotes
                  ? [
                      {
                        label: "Condition Notes",
                        value: detailProduct.conditionNotes,
                        fullWidth: true,
                      },
                    ]
                  : []),
              ]
            : []
        }
        footer={
          detailProduct && (
            <>
              <Button size="sm" asChild>
                <Link href={`/products/${detailProduct._id}`}>
                  <Pencil className="mr-1.5 size-3.5" /> Edit Product
                </Link>
              </Button>
              <Button
                size="sm"
                variant={detailProduct.isFeatured ? "secondary" : "outline"}
                onClick={() => handleToggleFlag(detailProduct, "isFeatured")}
              >
                <Sparkles className="mr-1.5 size-3.5" />
                {detailProduct.isFeatured ? "Featured ✓" : "Mark Featured"}
              </Button>
              <Button
                size="sm"
                variant={detailProduct.isNewArrival ? "secondary" : "outline"}
                onClick={() => handleToggleFlag(detailProduct, "isNewArrival")}
              >
                <Tag className="mr-1.5 size-3.5" />
                {detailProduct.isNewArrival ? "New Arrival ✓" : "Mark New"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={vectorPending}
                onClick={() =>
                  handleVectorizeProduct(detailProduct, detailProduct.embeddingMeta?.dimensions > 0)
                }
              >
                {vectorPending ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="mr-1.5 size-3.5" />
                )}
                {detailProduct.embeddingMeta?.dimensions > 0 ? "Re-Vectorize" : "Vectorize"}
              </Button>
              {detailProduct.embeddingMeta?.dimensions > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={vectorPending}
                  onClick={() => handleClearProductVector(detailProduct)}
                >
                  <X className="mr-1.5 size-3.5" /> Clear Vector
                </Button>
              )}
              {detailProduct.isDeleted || detailProduct.status === "archived" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const target = detailProduct;
                    setDetailProduct(null);
                    handleRestoreProduct(target);
                  }}
                >
                  <RotateCcw className="mr-1.5 size-3.5 text-emerald-600" /> Restore
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    const target = detailProduct;
                    setDetailProduct(null);
                    openDeleteConfirm(target);
                  }}
                >
                  <Trash2 className="mr-1.5 size-3.5" /> Archive / Delete
                </Button>
              )}
            </>
          )
        }
      >
        {Array.isArray(detailProduct?.variants) && detailProduct.variants.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Variants ({detailProduct.variants.length})
            </h4>
            <div className="space-y-1.5 rounded-lg border p-3">
              {detailProduct.variants.map((v, idx) => (
                <div
                  key={v._id || v.sku || idx}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs border-b last:border-b-0 pb-1.5 last:pb-0"
                >
                  <div className="font-mono font-medium text-foreground">
                    {v.sku || `#${idx + 1}`}{" "}
                    <span className="font-sans text-muted-foreground">
                      · {[v.size, v.color, v.condition].filter(Boolean).join(" / ") || "Standard"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-medium">
                      {formatCurrency(v.salePrice || v.price || 0)}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      Qty: {v.stock ?? 0}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </RecordDetailDialog>

      {/* Delete / Archive Confirmation Alert Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !actionPending) closeDeleteConfirm();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="size-5" />
              {permanentDelete ? "Permanently Delete Product?" : "Archive or Delete Product?"}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-2.5">
                  {deleteTarget?.images?.[0]?.url &&
                  isSafeInputUrl(deleteTarget.images[0].url, { allowRelative: true }) ? (
                    <img
                      src={deleteTarget.images[0].url}
                      alt={deleteTarget?.name || "Product"}
                      className="size-12 rounded-none object-cover border shrink-0"
                    />
                  ) : (
                    <div className="size-12 rounded-md border bg-muted flex items-center justify-center shrink-0">
                      <ImageIcon className="size-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-foreground truncate">
                      {deleteTarget?.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Please confirm before removing this product
                      {deleteTarget?.images?.length ? " and review its attached images" : ""}.
                    </div>
                  </div>
                </div>

                {impactLoading ? (
                  <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2.5">
                    <Loader2 className="size-3.5 animate-spin text-primary shrink-0" />
                    <span>Checking attached product images and R2 references...</span>
                  </div>
                ) : deleteImpact ? (
                  <div className="rounded-md border bg-muted/30 p-2.5 space-y-1 text-foreground">
                    <div className="font-medium">
                      Attached Images: {deleteImpact.imageCount} total
                    </div>
                    {deleteImpact.imageCount > 0 && (
                      <div className="text-[11px] text-muted-foreground">
                        {deleteImpact.exclusiveCount} used only by this product ·{" "}
                        {deleteImpact.sharedCount} shared with other products/categories (protected)
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="space-y-2 pt-1">
                  <label className="flex items-start gap-2.5 rounded-md border p-2.5 cursor-pointer hover:bg-muted/30">
                    <input
                      type="checkbox"
                      checked={deleteUnusedImages}
                      onChange={(e) => setDeleteUnusedImages(e.target.checked)}
                      disabled={
                        actionPending || (deleteImpact && deleteImpact.exclusiveCount === 0)
                      }
                      className="mt-0.5 size-4 accent-primary rounded border-input cursor-pointer shrink-0"
                    />
                    <div className="space-y-0.5">
                      <span className="font-medium text-foreground block">
                        Also permanently delete unused product images from Cloudflare R2
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        Only images exclusive to this product are deleted; shared images are
                        automatically kept.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 rounded-md border border-destructive/30 p-2.5 cursor-pointer hover:bg-destructive/5">
                    <input
                      type="checkbox"
                      checked={permanentDelete}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPermanentDelete(checked);
                        if (checked && (!deleteImpact || deleteImpact.exclusiveCount > 0)) {
                          setDeleteUnusedImages(true);
                        }
                      }}
                      disabled={actionPending}
                      className="mt-0.5 size-4 accent-destructive rounded border-input cursor-pointer shrink-0"
                    />
                    <div className="space-y-0.5">
                      <span className="font-medium text-destructive block">
                        Permanently delete product record instead of archiving
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        Archived products can be restored anytime; permanent deletion cannot be
                        undone.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteProduct();
              }}
              disabled={actionPending || impactLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {permanentDelete ? "Confirm Permanent Delete" : "Confirm Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
