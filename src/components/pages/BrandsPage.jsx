"use client";

import * as React from "react";
import { Plus, RefreshCw, Search, Trash2, RotateCcw, Pencil, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { brandApi } from "@/api/brandApi";
import { useSelector } from "react-redux";
import { ImageUpload } from "@/components/common/ImageUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const EMPTY_FORM = {
  name: "",
  logoUrl: "",
  logoPublicId: "",
  href: "",
  sortOrder: 0,
  isActive: true,
  showInMarquee: true,
};

export default function BrandsPage() {
  const token = useSelector((state) => state.auth?.token);
  const [brands, setBrands] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [includeDeleted, setIncludeDeleted] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);

  const loadBrands = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await brandApi.getBrands(
        {
          includeDeleted: includeDeleted ? "true" : "false",
          ...(search.trim() ? { search: search.trim() } : {}),
        },
        token,
      );
      setBrands(res?.data?.brands || []);
    } catch (err) {
      toast.error(err?.message || "Failed to load brands");
    } finally {
      setLoading(false);
    }
  }, [includeDeleted, search, token]);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await brandApi.getBrands(
          {
            includeDeleted: includeDeleted ? "true" : "false",
            ...(search.trim() ? { search: search.trim() } : {}),
          },
          token,
        );
        if (active) setBrands(res?.data?.brands || []);
      } catch (err) {
        if (active) toast.error(err?.message || "Failed to load brands");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [includeDeleted, search, token]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (brand) => {
    setEditing(brand);
    setForm({
      name: brand.name || "",
      logoUrl: brand.logoUrl || "",
      logoPublicId: brand.logoPublicId || "",
      href: brand.href || "",
      sortOrder: Number(brand.sortOrder) || 0,
      isActive: brand.isActive !== false,
      showInMarquee: brand.showInMarquee !== false,
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Brand name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        logoUrl: form.logoUrl.trim(),
        logoPublicId: form.logoPublicId.trim(),
        href: form.href.trim() || `/shop?brand=${encodeURIComponent(form.name.trim())}`,
        sortOrder: Number(form.sortOrder) || 0,
        isActive: Boolean(form.isActive),
        showInMarquee: Boolean(form.showInMarquee),
      };
      if (editing?._id) {
        await brandApi.updateBrand(editing._id, payload, token);
        toast.success("Brand updated");
      } else {
        await brandApi.createBrand(payload, token);
        toast.success("Brand created");
      }
      setDialogOpen(false);
      loadBrands();
    } catch (err) {
      toast.error(err?.message || "Failed to save brand");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (brand) => {
    try {
      await brandApi.deleteBrand(brand._id, token);
      toast.success(`Deleted ${brand.name}`);
      loadBrands();
    } catch (err) {
      toast.error(err?.message || "Failed to delete brand");
    }
  };

  const handleRestore = async (brand) => {
    try {
      await brandApi.restoreBrand(brand._id, token);
      toast.success(`Restored ${brand.name}`);
      loadBrands();
    } catch (err) {
      toast.error(err?.message || "Failed to restore brand");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Brands</h1>
          <p className="text-sm text-muted-foreground">
            Manage brands for the Add Product dropdown and the Storefront Homepage Marquee.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadBrands} disabled={loading}>
            <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="mr-2 size-4" />
            Add Brand
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Brand Directory</CardTitle>
              <CardDescription>{brands.length} brands</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-56">
                <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search brands..."
                  className="pl-8 h-9"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <Switch checked={includeDeleted} onCheckedChange={setIncludeDeleted} />
                Show deleted
              </label>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Marquee</TableHead>
                <TableHead>Order</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    {loading ? "Loading brands..." : "No brands found. Add your first brand."}
                  </TableCell>
                </TableRow>
              ) : (
                brands.map((brand) => (
                  <TableRow key={brand._id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        {brand.logoUrl ? (
                          <img
                            src={brand.logoUrl}
                            alt={brand.name}
                            className="h-6 w-10 object-contain border bg-background p-0.5"
                          />
                        ) : (
                          <div className="h-6 w-10 flex items-center justify-center border text-[10px] font-mono text-muted-foreground">
                            TEXT
                          </div>
                        )}
                        <span>{brand.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {brand.slug}
                    </TableCell>
                    <TableCell>
                      {brand.isDeleted ? (
                        <Badge variant="destructive">Deleted</Badge>
                      ) : brand.isActive ? (
                        <Badge variant="default">Active</Badge>
                      ) : (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {brand.showInMarquee ? (
                        <Badge variant="outline" className="gap-1">
                          <Sparkles className="size-3" /> Shown
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Hidden</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{brand.sortOrder ?? 0}</TableCell>
                    <TableCell className="text-right space-x-1">
                      {!brand.isDeleted ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(brand)}
                            aria-label={`Edit ${brand.name}`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(brand)}
                            aria-label={`Delete ${brand.name}`}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRestore(brand)}
                          aria-label={`Restore ${brand.name}`}
                        >
                          <RotateCcw className="size-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Brand" : "Add Brand"}</DialogTitle>
            <DialogDescription>
              Brands appear in the Add Product dropdown and, when enabled, in the Storefront
              Homepage Marquee.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="brand-name">Brand Name *</Label>
              <Input
                id="brand-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Nike"
                maxLength={60}
                required
              />
            </div>

            <ImageUpload
              label="Brand Logo (Optional)"
              value={form.logoUrl}
              onChange={(url, publicId) =>
                setForm((prev) => ({
                  ...prev,
                  logoUrl: url || "",
                  logoPublicId: publicId ?? prev.logoPublicId,
                }))
              }
              folder="brands"
            />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="brand-href">Storefront Link</Label>
                <Input
                  id="brand-href"
                  value={form.href}
                  onChange={(e) => setForm((prev) => ({ ...prev, href: e.target.value }))}
                  placeholder="/shop?brand=Nike"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand-order">Sort Order</Label>
                <Input
                  id="brand-order"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(checked) => setForm((prev) => ({ ...prev, isActive: checked }))}
                />
                Active (in Product dropdown)
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Switch
                  checked={form.showInMarquee}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, showInMarquee: checked }))
                  }
                />
                Show in Marquee
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Brand"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
