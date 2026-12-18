"use client";

import * as React from "react";
import { useSelector } from "react-redux";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderTree,
  Layers,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import {
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useGetCategoriesQuery,
  useRestoreCategoryMutation,
  useUpdateCategoryMutation,
} from "@/redux/hooks";
import { humanize } from "@/lib/format";
import { isSafeInputUrl, sanitizePlainText } from "@/lib/sanitize";
import { ImageUpload } from "@/components/common/ImageUpload";
import { RecordDetailDialog } from "@/components/common/RecordDetailDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const CATEGORY_TYPES = ["shoes", "bags", "jewelry", "accessories", "clothing", "other"];
const GENDERS = ["men", "women", "unisex", "kids", "none"];

const slugify = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const defaultCategoryForm = {
  name: "",
  slug: "",
  description: "",
  parentCategory: "__none",
  type: "shoes",
  gender: "none",
  imageUrl: "",
  imagePublicId: "",
  sortOrder: 0,
  isActive: true,
  isFeatured: false,
};

export default function CategoriesPage() {
  const token = useSelector((state) => state.auth?.token);

  // Filter states
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("__all");
  const [genderFilter, setGenderFilter] = React.useState("__all");
  const [statusFilter, setStatusFilter] = React.useState("__all");
  const [includeDeleted, setIncludeDeleted] = React.useState(false);
  const [page, setPage] = React.useState(1);

  // Dialog & Form states
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState(null);
  const [formData, setFormData] = React.useState(defaultCategoryForm);
  const [formErrors, setFormErrors] = React.useState({});
  const [submitting, setSubmitting] = React.useState(false);

  // Soft Delete / Conflict / Detail Dialog states
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [conflictTarget, setConflictTarget] = React.useState(null);
  const [detailCategorySnapshot, setDetailCategorySnapshot] = React.useState(null);
  const [actionPending, setActionPending] = React.useState(false);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = React.useMemo(() => {
    const params = {
      page,
      limit: 20,
      includeDeleted: includeDeleted ? "true" : undefined,
    };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (typeFilter !== "__all") params.type = typeFilter;
    if (genderFilter !== "__all") params.gender = genderFilter;
    if (statusFilter === "active") params.isActive = "true";
    if (statusFilter === "inactive") params.isActive = "false";
    return params;
  }, [page, debouncedSearch, typeFilter, genderFilter, statusFilter, includeDeleted]);

  const {
    data: categoriesRes,
    isLoading: loading,
    isFetching: refreshing,
    error: categoriesError,
    refetch: fetchCategories,
  } = useGetCategoriesQuery(queryParams, { skip: !token });

  const [createCategoryMutation] = useCreateCategoryMutation();
  const [updateCategoryMutation] = useUpdateCategoryMutation();
  const [deleteCategoryMutation] = useDeleteCategoryMutation();
  const [restoreCategoryMutation] = useRestoreCategoryMutation();

  React.useEffect(() => {
    if (categoriesError) {
      toast.error(categoriesError.message || "Failed to load categories");
    }
  }, [categoriesError]);

  const categories = React.useMemo(() => categoriesRes?.data?.categories || [], [categoriesRes]);
  const pagination = React.useMemo(
    () =>
      categoriesRes?.meta || {
        total: categories.length,
        page: 1,
        pages: 1,
        limit: 20,
      },
    [categoriesRes, categories.length],
  );
  const rootCategories = React.useMemo(
    () => categories.filter((c) => !c.parentCategory && !c.isDeleted),
    [categories],
  );
  const detailCategory = React.useMemo(() => {
    if (!detailCategorySnapshot) return null;
    return (
      categories.find((item) => item._id === detailCategorySnapshot._id) || detailCategorySnapshot
    );
  }, [categories, detailCategorySnapshot]);

  // Quick Toggle Active State
  const handleToggleActive = async (cat) => {
    const nextVal = !cat.isActive;
    try {
      await updateCategoryMutation({
        id: cat._id,
        body: { isActive: nextVal },
      }).unwrap();
      toast.success(`Category "${cat.name}" is now ${nextVal ? "active" : "inactive"}`);
    } catch (err) {
      toast.error(err.message || "Failed to update category status");
    }
  };

  // Quick Toggle Featured State
  const handleToggleFeatured = async (cat) => {
    const nextVal = !cat.isFeatured;
    try {
      await updateCategoryMutation({
        id: cat._id,
        body: { isFeatured: nextVal },
      }).unwrap();
      toast.success(`Category "${cat.name}" featured state updated`);
    } catch (err) {
      toast.error(err.message || "Failed to update featured state");
    }
  };

  // Open Create Dialog
  const handleOpenCreate = (parentCat = null) => {
    setEditingCategory(null);
    setFormData({
      ...defaultCategoryForm,
      parentCategory: parentCat ? parentCat._id : "__none",
      type: parentCat ? parentCat.type : "shoes",
      gender: parentCat ? parentCat.gender : "none",
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (cat) => {
    setEditingCategory(cat);
    setFormData({
      name: cat.name || "",
      slug: cat.slug || "",
      description: cat.description || "",
      parentCategory: cat.parentCategory?._id || cat.parentCategory || "__none",
      type: cat.type || "shoes",
      gender: cat.gender || "none",
      imageUrl: cat.image?.url || "",
      imagePublicId: cat.image?.publicId || "",
      sortOrder: cat.sortOrder ?? 0,
      isActive: cat.isActive !== false,
      isFeatured: Boolean(cat.isFeatured),
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  // Auto update slug when name changes in create mode
  const handleNameChange = (e) => {
    const val = e.target.value;
    if (!editingCategory) {
      setFormData((prev) => ({
        ...prev,
        name: val,
        slug: slugify(val),
      }));
    } else {
      setFormData((prev) => ({ ...prev, name: val }));
    }
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    const cleanName = sanitizePlainText(formData.name, { maxLength: 80 });
    if (!cleanName) errors.name = "Category name is required";
    else if (cleanName.length < 2) errors.name = "Name must be at least 2 characters";

    if (!formData.type) errors.type = "Category type is required";

    if (formData.imageUrl.trim() && !isSafeInputUrl(formData.imageUrl, { allowRelative: true })) {
      errors.imageUrl = "Image URL must be a valid HTTP(S) URL or safe relative path";
    }

    if (editingCategory && formData.parentCategory === editingCategory._id) {
      errors.parentCategory = "Category cannot be its own parent";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save Category
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const cleanName = sanitizePlainText(formData.name, { maxLength: 80 });
      const payload = {
        name: cleanName,
        slug: formData.slug.trim() ? slugify(formData.slug) : slugify(cleanName),
        description:
          sanitizePlainText(formData.description, { multiline: true, maxLength: 500 }) || null,
        parentCategory: formData.parentCategory === "__none" ? null : formData.parentCategory,
        type: formData.type,
        gender: formData.gender,
        image: {
          url: formData.imageUrl.trim() || null,
          publicId: formData.imagePublicId.trim() || null,
        },
        sortOrder: Number(formData.sortOrder) || 0,
        isActive: Boolean(formData.isActive),
        isFeatured: Boolean(formData.isFeatured),
      };

      if (editingCategory) {
        await updateCategoryMutation({ id: editingCategory._id, body: payload }).unwrap();
        toast.success(`Category "${payload.name}" updated successfully`);
      } else {
        await createCategoryMutation(payload).unwrap();
        toast.success(`Category "${payload.name}" created successfully`);
      }

      setDialogOpen(false);
    } catch (err) {
      toast.error(err.message || "Failed to save category");
    } finally {
      setSubmitting(false);
    }
  };

  // Standard Delete Category
  const handleDeleteCategory = async () => {
    if (!deleteTarget) return;
    setActionPending(true);
    try {
      await deleteCategoryMutation({ id: deleteTarget._id }).unwrap();
      toast.success(`Category "${deleteTarget.name}" archived successfully`);
      setDeleteTarget(null);
    } catch (err) {
      // Check for 409 conflict: Category has linked products
      if (err.message && err.message.toLowerCase().includes("category has products")) {
        const target = deleteTarget;
        setDeleteTarget(null);
        setConflictTarget(target);
      } else {
        toast.error(err.message || "Failed to archive category");
      }
    } finally {
      setActionPending(false);
    }
  };

  // Force Delete Category (?force=true)
  const handleForceDeleteCategory = async () => {
    if (!conflictTarget) return;
    setActionPending(true);
    try {
      await deleteCategoryMutation({ id: conflictTarget._id, force: true }).unwrap();
      toast.success(`Category "${conflictTarget.name}" force-archived successfully`);
      setConflictTarget(null);
    } catch (err) {
      toast.error(err.message || "Failed to force archive category");
    } finally {
      setActionPending(false);
    }
  };

  // Restore Category
  const handleRestoreCategory = async (cat) => {
    try {
      await restoreCategoryMutation(cat._id).unwrap();
      toast.success(`Category "${cat.name}" restored successfully`);
    } catch (err) {
      toast.error(err.message || "Failed to restore category");
    }
  };

  // Computed summary metrics
  const stats = React.useMemo(() => {
    const total = pagination.total || categories.length;
    const roots = categories.filter((c) => !c.parentCategory && !c.isDeleted).length;
    const subcats = categories.filter((c) => c.parentCategory && !c.isDeleted).length;
    const featured = categories.filter((c) => c.isFeatured && !c.isDeleted).length;
    return { total, roots, subcats, featured };
  }, [categories, pagination]);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Category Taxonomy</h2>
          <p className="text-sm text-muted-foreground">
            Manage storefront product hierarchy, navigation trees, and gender categorization.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchCategories(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw className={`mr-2 size-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => handleOpenCreate()}>
            <Plus className="mr-2 size-4" />
            Add Category
          </Button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
              <Tags className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Categories</p>
              <h3 className="text-xl font-bold">{stats.total}</h3>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-sky-500/10 p-2.5 text-sky-600 dark:text-sky-400">
              <FolderTree className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Root Categories</p>
              <h3 className="text-xl font-bold">{stats.roots}</h3>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-600 dark:text-indigo-400">
              <Layers className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Subcategories</p>
              <h3 className="text-xl font-bold">{stats.subcats}</h3>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-amber-500/10 p-2.5 text-amber-600 dark:text-amber-400">
              <Sparkles className="size-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Featured</p>
              <h3 className="text-xl font-bold">{stats.featured}</h3>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search name, slug, description..."
                  className="pl-8 text-sm"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>

              <Select
                value={typeFilter}
                onValueChange={(val) => {
                  setTypeFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[140px] text-sm">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Types</SelectItem>
                  {CATEGORY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {humanize(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={genderFilter}
                onValueChange={(val) => {
                  setGenderFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[140px] text-sm">
                  <SelectValue placeholder="Gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Genders</SelectItem>
                  {GENDERS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {humanize(g)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-[130px] text-sm">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">All Status</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="inactive">Inactive Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Switch
                  id="include-deleted-categories"
                  checked={includeDeleted}
                  onCheckedChange={(val) => {
                    setIncludeDeleted(val);
                    setPage(1);
                  }}
                />
                <Label
                  htmlFor="include-deleted-categories"
                  className="text-xs text-muted-foreground cursor-pointer"
                >
                  Show Archived
                </Label>
              </div>

              {(search ||
                typeFilter !== "__all" ||
                genderFilter !== "__all" ||
                statusFilter !== "__all" ||
                includeDeleted) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("__all");
                    setGenderFilter("__all");
                    setStatusFilter("__all");
                    setIncludeDeleted(false);
                    setPage(1);
                  }}
                  className="text-xs"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[320px]">Category</TableHead>
                <TableHead>Parent</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="w-[72px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Skeleton className="h-5 w-40 mb-1" />
                      <Skeleton className="h-3 w-28" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-16 mx-auto" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-8 w-8 ml-auto" />
                    </TableCell>
                  </TableRow>
                ))
              ) : categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-44 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <FolderTree className="size-8 stroke-[1.5]" />
                      <p className="text-sm font-medium">No categories found</p>
                      <p className="text-xs">
                        Create your primary product categories to organize your thrift catalog.
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenCreate()}
                        className="mt-2"
                      >
                        <Plus className="mr-1.5 size-3.5" />
                        Add Category
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                categories.map((cat) => {
                  return (
                    <TableRow
                      key={cat._id}
                      className={cat.isDeleted ? "opacity-60 bg-muted/20" : ""}
                    >
                      {/* Name, Thumbnail & Slug */}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="size-10 rounded-md border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                            {cat.image?.url &&
                            isSafeInputUrl(cat.image.url, { allowRelative: true }) ? (
                              <img
                                src={cat.image.url}
                                alt={cat.name}
                                loading="lazy"
                                className="size-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <Tag className="size-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => setDetailCategorySnapshot(cat)}
                              className="text-left text-sm font-semibold text-foreground hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm line-clamp-1"
                            >
                              {cat.name}
                            </button>
                            <span className="block font-mono text-[11px] text-muted-foreground">
                              /{cat.slug}
                            </span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Parent Hierarchy */}
                      <TableCell>
                        {cat.parentCategory ? (
                          <Badge variant="outline" className="text-xs font-medium">
                            {cat.parentCategory?.name || "Parent Category"}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[11px] font-medium">
                            Root Category
                          </Badge>
                        )}
                      </TableCell>

                      {/* Status */}
                      <TableCell className="text-center">
                        {cat.isDeleted ? (
                          <Badge variant="destructive">Archived</Badge>
                        ) : cat.isActive !== false ? (
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={`Category actions for ${cat.name || cat._id}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel>Category Actions</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => setDetailCategorySnapshot(cat)}>
                              <Eye className="mr-2 size-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleOpenEdit(cat)}>
                              <Pencil className="mr-2 size-4" />
                              Edit Category
                            </DropdownMenuItem>
                            {!cat.parentCategory && (
                              <DropdownMenuItem onClick={() => handleOpenCreate(cat)}>
                                <Plus className="mr-2 size-4" />
                                Add Subcategory
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            {cat.isDeleted ? (
                              <DropdownMenuItem
                                onClick={() => handleRestoreCategory(cat)}
                                className="text-emerald-600 dark:text-emerald-400"
                              >
                                <RotateCcw className="mr-2 size-4" />
                                Restore Category
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => setDeleteTarget(cat)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 size-4" />
                                Archive Category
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
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
          <p>
            Showing {categories.length} of {pagination.total} categories
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
            >
              <ChevronLeft className="mr-1 size-3.5" />
              Previous
            </Button>
            <span className="font-medium">
              Page {page} of {pagination.pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.pages || loading}
              onClick={() => setPage((p) => Math.min(p + 1, pagination.pages))}
            >
              Next
              <ChevronRight className="ml-1 size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? `Edit Category: ${editingCategory.name}` : "Create Category"}
            </DialogTitle>
            <DialogDescription>
              Configure taxonomy attributes, parent hierarchy, and media banner.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCategory} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">Category Name *</Label>
                <Input
                  id="cat-name"
                  placeholder="e.g. Vintage Sneakers"
                  value={formData.name}
                  onChange={handleNameChange}
                />
                {formErrors.name && <p className="text-xs text-destructive">{formErrors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cat-slug">URL Slug *</Label>
                <Input
                  id="cat-slug"
                  placeholder="e.g. vintage-sneakers"
                  className="font-mono text-xs"
                  value={formData.slug}
                  onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Parent Category</Label>
                <Select
                  value={formData.parentCategory}
                  onValueChange={(val) => setFormData({ ...formData, parentCategory: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None (Root Category)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">None (Root Category)</SelectItem>
                    {rootCategories
                      .filter((c) => !editingCategory || c._id !== editingCategory._id)
                      .map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {formErrors.parentCategory && (
                  <p className="text-xs text-destructive">{formErrors.parentCategory}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Type *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(val) => setFormData({ ...formData, type: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {humanize(t)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.type && <p className="text-xs text-destructive">{formErrors.type}</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Gender</Label>
                <Select
                  value={formData.gender}
                  onValueChange={(val) => setFormData({ ...formData, gender: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GENDERS.map((g) => (
                      <SelectItem key={g} value={g}>
                        {humanize(g)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <ImageUpload
                value={formData.imageUrl}
                onChange={(url, result) =>
                  setFormData((prev) => ({
                    ...prev,
                    imageUrl: url || "",
                    imagePublicId: result?.key || result?.publicId || "",
                  }))
                }
                folder="categories"
                label="Category Icon / Photo"
                helperText="Upload an image or choose from Media Gallery. Stored in Cloudflare R2."
                aspectRatio="square"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                placeholder="Category summary for navigation headers and archive banners..."
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="cat-order">Sort Priority Order</Label>
                <Input
                  id="cat-order"
                  type="number"
                  value={formData.sortOrder}
                  onChange={(e) => setFormData({ ...formData, sortOrder: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2 pt-5">
                <Switch
                  id="cat-is-active"
                  checked={formData.isActive}
                  onCheckedChange={(val) => setFormData({ ...formData, isActive: val })}
                />
                <Label htmlFor="cat-is-active" className="text-xs cursor-pointer">
                  Active in Catalog
                </Label>
              </div>

              <div className="flex items-center gap-2 pt-5">
                <Switch
                  id="cat-is-featured"
                  checked={formData.isFeatured}
                  onCheckedChange={(val) => setFormData({ ...formData, isFeatured: val })}
                />
                <Label htmlFor="cat-is-featured" className="text-xs cursor-pointer">
                  Featured on Home
                </Label>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editingCategory ? "Save Changes" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Standard Delete Alert Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !actionPending && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Category &quot;{deleteTarget?.name}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive this category? It will no longer appear in customer
              navigation menus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteCategory();
              }}
              disabled={actionPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Archive Category
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 409 Conflict: Category Has Products Force-Delete Dialog */}
      <AlertDialog
        open={Boolean(conflictTarget)}
        onOpenChange={(open) => !open && !actionPending && setConflictTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="size-5" />
              <AlertDialogTitle>Category Has Assigned Products</AlertDialogTitle>
            </div>
            <AlertDialogDescription className="space-y-2 pt-2 text-foreground">
              <p>
                Category <strong>&quot;{conflictTarget?.name}&quot;</strong> cannot be archived
                normally because one or more active catalog products are currently assigned to it.
              </p>
              <p className="text-xs text-muted-foreground">
                You can reassign those products first, or proceed with a{" "}
                <strong>Force Archive</strong>. If force archived, the category will be deactivated
                while products remain in the database.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleForceDeleteCategory();
              }}
              disabled={actionPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {actionPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Force Archive Category
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Category Detail Modal */}
      <RecordDetailDialog
        open={Boolean(detailCategory)}
        onOpenChange={(open) => !open && setDetailCategorySnapshot(null)}
        title={detailCategory?.name || "Category Details"}
        subtitle={detailCategory?.slug ? `/${detailCategory.slug}` : undefined}
        imageUrl={detailCategory?.image?.url}
        badges={
          detailCategory ? (
            <>
              {detailCategory.isDeleted ? (
                <Badge variant="destructive">Archived</Badge>
              ) : detailCategory.isActive !== false ? (
                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Active</Badge>
              ) : (
                <Badge variant="secondary">Inactive</Badge>
              )}
              {detailCategory.isFeatured && <Badge variant="outline">Featured</Badge>}
            </>
          ) : null
        }
        fields={
          detailCategory
            ? [
                {
                  label: "Parent",
                  value: detailCategory.parentCategory?.name || "Root Category",
                },
                { label: "Type", value: humanize(detailCategory.type) },
                { label: "Gender", value: humanize(detailCategory.gender) },
                { label: "Sort Order", value: String(detailCategory.sortOrder ?? 0), mono: true },
                {
                  label: "Slug",
                  value: detailCategory.slug ? `/${detailCategory.slug}` : "—",
                  mono: true,
                },
              ]
            : []
        }
        footer={
          detailCategory ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = detailCategory;
                  setDetailCategorySnapshot(null);
                  handleOpenEdit(target);
                }}
              >
                <Pencil className="mr-1.5 size-3.5" />
                Edit Category
              </Button>
              {!detailCategory.parentCategory && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const target = detailCategory;
                    setDetailCategorySnapshot(null);
                    handleOpenCreate(target);
                  }}
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Add Subcategory
                </Button>
              )}
              {detailCategory.isDeleted ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRestoreCategory(detailCategory)}
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  Restore Category
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    const target = detailCategory;
                    setDetailCategorySnapshot(null);
                    setDeleteTarget(target);
                  }}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Archive Category
                </Button>
              )}
            </>
          ) : null
        }
      >
        {detailCategory && (
          <div className="space-y-3">
            {detailCategory.description && (
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
                  Description
                </p>
                <p className="text-sm text-foreground">{detailCategory.description}</p>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Featured</p>
                  <p className="text-xs text-muted-foreground">Highlight in storefront discovery</p>
                </div>
                <Switch
                  checked={Boolean(detailCategory.isFeatured)}
                  onCheckedChange={() => handleToggleFeatured(detailCategory)}
                  disabled={detailCategory.isDeleted}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium">Active Status</p>
                  <p className="text-xs text-muted-foreground">Visible in storefront navigation</p>
                </div>
                <Switch
                  checked={Boolean(detailCategory.isActive)}
                  onCheckedChange={() => handleToggleActive(detailCategory)}
                  disabled={detailCategory.isDeleted}
                />
              </div>
            </div>
          </div>
        )}
      </RecordDetailDialog>
    </div>
  );
}
