"use client";

import * as React from "react";
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { ArrowLeft, Copy, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { categoryApi } from "@/api/categoryApi";
import { brandApi } from "@/api/brandApi";
import { productApi } from "@/api/productApi";
import { humanize } from "@/lib/format";
import { isSafeInputUrl, sanitizePlainText } from "@/lib/sanitize";
import { ImageGalleryUpload } from "@/components/common/ImageGalleryUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { THRIFT_CONDITIONS } from "./ProductsPage";

const PRODUCT_TYPES = ["shoes", "bags", "jewelry", "accessories", "clothing"];
const GENDERS = ["men", "women", "unisex", "kids", "none"];
const STATUSES = ["draft", "active", "inactive", "out_of_stock"];

const FOOTWEAR_EU_OPTIONS = Array.from({ length: 11 }, (_, idx) => `EU ${36 + idx}`);
const CLOTHING_SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "ONE SIZE"];
const SHOE_EU_RE = /\bEU\s*[0-9]+(?:\.[0-9]+)?\b|\b[0-9]+(?:\.[0-9]+)?\s*EU\b/i;

function resolveDepartment(productType, categoryObj = null) {
  const hint =
    `${categoryObj?.type || ""} ${productType || ""} ${categoryObj?.slug || ""} ${categoryObj?.name || ""}`
      .trim()
      .toLowerCase();
  if (
    productType === "shoes" ||
    categoryObj?.type === "shoes" ||
    /\b(shoes?|footwear|sneakers?|heels?|boots?)\b/.test(hint)
  ) {
    return "shoes";
  }
  if (
    productType === "clothing" ||
    categoryObj?.type === "clothing" ||
    /\b(cloth(?:es|ing)?|apparel|jackets?|coats?|hoodies?|tees?|shirts?|pants?|jeans?|leggings?|suits?)\b/.test(
      hint,
    )
  ) {
    return "clothing";
  }
  if (productType === "bags" || categoryObj?.type === "bags" || /\bbags?\b/.test(hint)) {
    return "bags";
  }
  if (productType === "jewelry" || categoryObj?.type === "jewelry" || /\bjewelry\b/.test(hint)) {
    return "jewelry";
  }
  return "accessories";
}

function defaultSizeForDept(dept) {
  if (dept === "shoes") return "EU 41";
  if (dept === "clothing") return "M";
  return "ONE SIZE";
}

function validateSizeForDept(rawSize, dept) {
  const trimmed = String(rawSize || "").trim();
  if (!trimmed) return null;
  if (dept === "shoes") {
    const legacy = trimmed.match(/^([0-9]+(?:\.[0-9]+)?)\s*EU\b/i);
    const eu = trimmed.match(/^(?:EU\s*)?(3[6-9]|4[0-6])(?:\.5)?$/i);
    const num = legacy ? Number(legacy[1]) : eu ? Number(trimmed.replace(/[^0-9.]/g, "")) : NaN;
    if ((legacy || eu) && Number.isFinite(num) && num >= 36 && num <= 46) return null;
    return "Footwear size must be between EU 36 and EU 46";
  }
  if (dept === "clothing") {
    if (SHOE_EU_RE.test(trimmed)) {
      return "Clothing items cannot use shoe EU sizing; choose XS–XXL or ONE SIZE";
    }
    return null;
  }
  if (SHOE_EU_RE.test(trimmed)) {
    return "Bags, jewelry, and accessories cannot use shoe EU sizing; use ONE SIZE or dimensions";
  }
  return null;
}

const INITIAL_VARIANT = {
  sku: "TSW-1",
  size: "EU 41",
  color: "Original",
  material: "Leather",
  condition: "good",
  price: 150,
  salePrice: "",
  stock: 1,
  lowStockThreshold: 1,
  isActive: true,
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const router = useRouter();
  const token = useSelector((state) => state.auth?.token);

  // Loading and Submitting states
  const [loading, setLoading] = React.useState(isEditMode);
  const [submitting, setSubmitting] = React.useState(false);

  // Live Categories list
  const [categories, setCategories] = React.useState([]);
  const [brands, setBrands] = React.useState([]);

  // Core Product Form State
  const [form, setForm] = React.useState({
    name: "",
    slug: "",
    shortDescription: "",
    description: "",
    brand: "Thrift Shoe Wear",
    category: "",
    subCategory: "",
    productType: "shoes",
    gender: "unisex",
    condition: "good",
    status: "active",
    isFeatured: false,
    isNewArrival: true,
    onSale: false,
    // Attributes
    sizeSystem: "EU",
    closureType: "Laces",
    // Shipping
    weight: 800,
    freeShipping: false,
    shippingClass: "standard",
  });

  // Images state
  const [images, setImages] = React.useState([]);

  // Variants state
  const [variants, setVariants] = React.useState([INITIAL_VARIANT]);

  // Load Categories
  React.useEffect(() => {
    async function fetchCategories() {
      try {
        const [res, brandRes] = await Promise.all([
          categoryApi.getCategories({ limit: 100 }, token),
          brandApi.getBrands({ activeOnly: "true" }, token),
        ]);
        if (brandRes?.data?.brands) {
          setBrands(brandRes.data.brands);
        }
        if (res.data?.categories) {
          setCategories(res.data.categories);
          if (!isEditMode && res.data.categories.length > 0) {
            setForm((prev) => ({ ...prev, category: res.data.categories[0]._id }));
          }
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      }
    }
    fetchCategories();
  }, [token, isEditMode]);

  // Load Existing Product if Edit Mode
  React.useEffect(() => {
    if (!isEditMode) return;

    async function loadProduct() {
      setLoading(true);
      try {
        const res = await productApi.getProduct(id, token);
        const product = res.data?.product || res.product;
        if (!product) throw new Error("Product record not found");

        setForm({
          name: product.name || "",
          slug: product.slug || "",
          shortDescription: product.shortDescription || "",
          description: product.description || "",
          brand: product.brand || "Thrift Shoe Wear",
          category: product.category?._id || product.category || "",
          subCategory: product.subCategory?._id || product.subCategory || "",
          productType: product.productType || "shoes",
          gender: product.gender || "unisex",
          condition: product.condition || "good",
          status: product.status || "draft",
          isFeatured: Boolean(product.isFeatured),
          isNewArrival: Boolean(product.isNewArrival),
          onSale: Boolean(
            product.variants?.some(
              (v) =>
                v.salePrice !== null &&
                v.salePrice !== undefined &&
                Number(v.salePrice) > 0 &&
                Number(v.salePrice) < Number(v.price),
            ),
          ),
          sizeSystem: product.attributes?.shoe?.sizeSystem || "EU",
          closureType: product.attributes?.shoe?.closureType || "Laces",
          weight: product.shipping?.weight || 800,
          freeShipping: Boolean(product.shipping?.freeShipping),
          shippingClass: product.shipping?.shippingClass || "standard",
        });

        if (product.images?.length) {
          setImages(product.images);
        }

        if (product.variants?.length) {
          setVariants(
            product.variants.map((v) => ({
              _id: v._id,
              sku: v.sku || "",
              size: v.size || "",
              color: v.color || "",
              material: v.material || "",
              condition: v.condition || product.condition || "good",
              price: v.price ?? "",
              salePrice: v.salePrice ?? "",
              stock: v.stock ?? 1,
              lowStockThreshold: v.lowStockThreshold ?? 1,
              isActive: v.isActive !== false,
            })),
          );
        }
      } catch (err) {
        toast.error(err.message || "Failed to load product details");
        router.push("/products");
      } finally {
        setLoading(false);
      }
    }

    loadProduct();
  }, [id, isEditMode, token, router]);

  const selectedCategory = React.useMemo(
    () => categories.find((c) => String(c._id) === String(form.category)) || null,
    [categories, form.category],
  );
  const activeDept = React.useMemo(
    () => resolveDepartment(form.productType, selectedCategory),
    [form.productType, selectedCategory],
  );

  // Handle Field Change
  const updateField = (key, val) => {
    let nextDept = null;
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === "category") {
        const catObj = categories.find((c) => String(c._id) === String(val)) || null;
        if (catObj?.type && PRODUCT_TYPES.includes(catObj.type)) {
          next.productType = catObj.type;
        }
        nextDept = resolveDepartment(next.productType, catObj);
      } else if (key === "productType") {
        nextDept = resolveDepartment(val, selectedCategory);
      }
      // Auto-generate slug from name if creating
      if (
        key === "name" &&
        !isEditMode &&
        (!prev.slug || prev.slug === prev.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"))
      ) {
        next.slug = val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
      }
      return next;
    });

    if (nextDept) {
      setVariants((current) =>
        current.map((v) =>
          validateSizeForDept(v.size, nextDept) ? { ...v, size: defaultSizeForDept(nextDept) } : v,
        ),
      );
    }
  };

  // Variant operations
  const updateVariant = (index, key, val) => {
    setVariants((current) => current.map((v, i) => (i === index ? { ...v, [key]: val } : v)));
  };

  const addVariant = () => {
    const nextIdx = variants.length + 1;
    const baseSku = variants[0]?.sku ? variants[0].sku.replace(/-\d+$/, "") : "TSW";
    setVariants((current) => [
      ...current,
      {
        sku: `${baseSku}-${nextIdx}`,
        size: defaultSizeForDept(activeDept),
        color: variants[0]?.color || "",
        material: variants[0]?.material || "",
        condition: form.condition || "good",
        price: variants[0]?.price || 100,
        salePrice: "",
        stock: 1,
        lowStockThreshold: 1,
        isActive: true,
      },
    ]);
  };

  const duplicateVariant = (index) => {
    const target = variants[index];
    const nextIdx = variants.length + 1;
    const baseSku = target.sku ? target.sku.replace(/-\d+$/, "") : "TSW";
    setVariants((current) => [
      ...current,
      {
        ...target,
        _id: undefined,
        sku: `${baseSku}-${nextIdx}`,
      },
    ]);
  };

  const removeVariant = (index) => {
    if (variants.length <= 1) {
      toast.error("Product must have at least one variant");
      return;
    }
    setVariants((current) => current.filter((_, i) => i !== index));
  };

  // Submit Handler
  const handleSubmit = async (overrideStatus) => {
    // 1. Validation & Sanitization
    const cleanName = sanitizePlainText(form.name, { maxLength: 160 });
    const cleanShortDesc = sanitizePlainText(form.shortDescription, {
      multiline: true,
      maxLength: 300,
    });
    const cleanDesc = sanitizePlainText(form.description, { multiline: true, maxLength: 5000 });
    if (!cleanName) return toast.error("Product name is required");
    if (!cleanShortDesc) return toast.error("Short description is required");
    if (!cleanDesc) return toast.error("Full description is required");
    if (!form.category) return toast.error("Please select a category");
    if (!images.length || !images[0].url)
      return toast.error("At least one product image is required");
    if (images.some((img) => !isSafeInputUrl(img.url, { allowRelative: true }))) {
      return toast.error("One or more product image URLs are invalid");
    }
    if (images.length > 3) return toast.error("Maximum 3 photos allowed per product");
    if (!variants.length) return toast.error("At least one variant is required");

    for (const v of variants) {
      if (!sanitizePlainText(v.sku, { maxLength: 60 }))
        return toast.error("All variants must have a SKU");
      const sizeErr = validateSizeForDept(v.size, activeDept);
      if (sizeErr) return toast.error(`${sizeErr} (SKU: ${v.sku})`);
      if (v.price === "" || Number(v.price) < 0)
        return toast.error("Variant prices must be non-negative");
      if (v.salePrice !== "" && Number(v.salePrice) > Number(v.price)) {
        return toast.error(`Sale price cannot exceed regular price for SKU: ${v.sku}`);
      }
      if (Number(v.stock) < 0) return toast.error(`Stock cannot be negative for SKU: ${v.sku}`);
    }

    if (form.onSale) {
      const primaryPrice = Number(variants[0]?.price || 0);
      const primarySale = Number(variants[0]?.salePrice || 0);
      if (!primarySale || primarySale <= 0 || primarySale >= primaryPrice) {
        return toast.error("Enter a valid Price After Sale lower than the Before Price");
      }
    }

    setSubmitting(true);

    // Build Payload conforming directly to thriftshoewear_backend
    const payload = {
      name: cleanName,
      slug: sanitizePlainText(form.slug, { maxLength: 140 }).toLowerCase() || undefined,
      shortDescription: cleanShortDesc,
      description: cleanDesc,
      brand: sanitizePlainText(form.brand, { maxLength: 80 }) || "Thrift Shoe Wear",
      category: form.category,
      subCategory: form.subCategory || undefined,
      productType: form.productType,
      gender: form.gender,
      condition: form.condition,
      status: overrideStatus || form.status,
      images: images.map((img) => ({
        url: img.url.trim(),
        altText: sanitizePlainText(img.altText, { maxLength: 140 }) || undefined,
        isPrimary: Boolean(img.isPrimary),
      })),
      variants: variants.map((v) => ({
        ...(v._id ? { _id: v._id } : {}),
        sku: sanitizePlainText(v.sku, { maxLength: 60 }).toUpperCase(),
        size: sanitizePlainText(v.size, { maxLength: 40 }) || undefined,
        color: sanitizePlainText(v.color, { maxLength: 40 }) || undefined,
        material: sanitizePlainText(v.material, { maxLength: 60 }) || undefined,
        condition: v.condition || form.condition || "good",
        price: Number(v.price) || 0,
        salePrice: v.salePrice !== "" ? Number(v.salePrice) : null,
        stock: Number(v.stock) >= 0 ? Number(v.stock) : 1,
        lowStockThreshold: Number(v.lowStockThreshold) || 1,
        isActive: v.isActive !== false,
      })),
      ...(activeDept === "shoes"
        ? {
            attributes: {
              shoe: {
                sizeSystem: form.sizeSystem || "EU",
                closureType: form.closureType || undefined,
              },
            },
          }
        : {}),
      shipping: {
        weight: Number(form.weight) || 0,
        freeShipping: Boolean(form.freeShipping),
        shippingClass: form.shippingClass || "standard",
      },
      isFeatured: Boolean(form.isFeatured),
      isNewArrival: Boolean(form.isNewArrival),
      isBestSeller: false,
    };

    try {
      if (isEditMode) {
        await productApi.updateProduct(id, payload, token);
        toast.success("Product updated successfully");
      } else {
        await productApi.createProduct(payload, token);
        toast.success("Product created successfully");
      }
      router.push("/products");
    } catch (err) {
      toast.error(err.message || "Failed to save product");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Bar with Navigation & Submit Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            aria-label="Back to products"
            onClick={() => router.push("/products")}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              {isEditMode ? "Edit Thrift Product" : "New Thrift Product"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {isEditMode
                ? `Updating product ID: ${id}`
                : "List a new unique thrift shoe, handbag, or accessory listing"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => handleSubmit("draft")}
          >
            Save as Draft
          </Button>
          <Button type="button" disabled={submitting} onClick={() => handleSubmit("active")}>
            {submitting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Save className="mr-2 size-4" />
            )}
            {isEditMode ? "Save Changes" : "Publish Product"}
          </Button>
        </div>
      </div>

      {/* Main Tabs Container */}
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="inline-flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="variants">Variants ({variants.length})</TabsTrigger>
          <TabsTrigger value="images">Gallery ({images.length}/3)</TabsTrigger>
          <TabsTrigger value="shipping">Shipping & Attributes</TabsTrigger>
        </TabsList>

        {/* 1. General Info Tab */}
        <TabsContent value="general" className="space-y-4 pt-3">
          <div className="grid gap-6 md:grid-cols-3">
            {/* Left 2 Cols: Title, Slugs, Descriptions */}
            <div className="space-y-6 md:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Product Details</CardTitle>
                  <CardDescription>
                    Title, brand, condition grading, and descriptions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Product Title *</Label>
                    <Input
                      id="name"
                      placeholder="e.g. Nike Dunk Low Retro Vintage 1999"
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="brand">Brand</Label>
                      <Select
                        value={form.brand || ""}
                        onValueChange={(value) => updateField("brand", value)}
                      >
                        <SelectTrigger id="brand">
                          <SelectValue placeholder="Select brand" />
                        </SelectTrigger>
                        <SelectContent>
                          {form.brand && !brands.some((b) => b.name === form.brand) && (
                            <SelectItem value={form.brand}>{form.brand}</SelectItem>
                          )}
                          {brands.map((b) => (
                            <SelectItem key={b._id || b.slug} value={b.name}>
                              {b.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="slug">URL Slug</Label>
                      <Input
                        id="slug"
                        placeholder="auto-generated-slug"
                        value={form.slug}
                        onChange={(e) => updateField("slug", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="shortDescription">Short Description * (Catalog snippet)</Label>
                    <Textarea
                      id="shortDescription"
                      rows={2}
                      placeholder="Concise overview of style, era, and standout thrift condition..."
                      value={form.shortDescription}
                      onChange={(e) => updateField("shortDescription", e.target.value)}
                      maxLength={300}
                    />
                    <p className="text-[11px] text-muted-foreground text-right">
                      {form.shortDescription.length}/300 characters
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Full Description * (Story, wear assessment)</Label>
                    <Textarea
                      id="description"
                      rows={6}
                      placeholder="Detailed condition notes, signs of wear, sole tread depth, authentic markings..."
                      value={form.description}
                      onChange={(e) => updateField("description", e.target.value)}
                      required
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right 1 Col: Category, Condition, Flags */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Classification</CardTitle>
                  <CardDescription>Category hierarchy & condition grade.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Category Selector */}
                  <div className="space-y-2">
                    <Label htmlFor="category">Category *</Label>
                    <Select
                      value={form.category}
                      onValueChange={(val) => updateField("category", val)}
                    >
                      <SelectTrigger id="category">
                        <SelectValue placeholder="Select Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c._id} value={c._id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Overall Thrift Condition */}
                  <div className="space-y-2">
                    <Label htmlFor="condition">Overall Condition Grade *</Label>
                    <Select
                      value={form.condition}
                      onValueChange={(val) => updateField("condition", val)}
                    >
                      <SelectTrigger id="condition">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {THRIFT_CONDITIONS.map((c) => (
                          <SelectItem key={c.value} value={c.value}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Product Type & Gender */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <Label htmlFor="productType">Type</Label>
                      <Select
                        value={form.productType}
                        onValueChange={(val) => updateField("productType", val)}
                      >
                        <SelectTrigger id="productType">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRODUCT_TYPES.map((t) => (
                            <SelectItem key={t} value={t}>
                              {humanize(t)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="gender">Gender</Label>
                      <Select
                        value={form.gender}
                        onValueChange={(val) => updateField("gender", val)}
                      >
                        <SelectTrigger id="gender">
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

                  {/* Status */}
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={form.status} onValueChange={(val) => updateField("status", val)}>
                      <SelectTrigger id="status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {humanize(s)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <Separator />

                  {/* Visibility Toggles */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-xs">Featured Product</Label>
                        <p className="text-[11px] text-muted-foreground">
                          Show in hero featured section
                        </p>
                      </div>
                      <Switch
                        checked={form.isFeatured}
                        onCheckedChange={(checked) => updateField("isFeatured", checked)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-xs">New Arrival</Label>
                        <p className="text-[11px] text-muted-foreground">
                          Badge as new thrift intake
                        </p>
                      </div>
                      <Switch
                        checked={form.isNewArrival}
                        onCheckedChange={(checked) => updateField("isNewArrival", checked)}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-xs">On Sale</Label>
                        <p className="text-[11px] text-muted-foreground">
                          Apply discount to this 1-of-1 piece
                        </p>
                      </div>
                      <Switch
                        aria-label="Toggle product sale"
                        checked={form.onSale}
                        onCheckedChange={(checked) => {
                          updateField("onSale", checked);
                          if (!checked) {
                            setVariants((prev) => prev.map((v) => ({ ...v, salePrice: "" })));
                          }
                        }}
                      />
                    </div>

                    {form.onSale &&
                      (() => {
                        const basePrice = Number(variants[0]?.price || 0);
                        const salePrice = Number(variants[0]?.salePrice || 0);
                        const hasValidSale =
                          basePrice > 0 && salePrice > 0 && salePrice < basePrice;
                        const discountPct = hasValidSale
                          ? Math.round(((basePrice - salePrice) / basePrice) * 100)
                          : 0;

                        return (
                          <div className="rounded-lg border bg-muted/30 p-3 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">Before Price</span>
                              <strong className="font-mono">
                                {basePrice > 0
                                  ? `Rs. ${basePrice.toLocaleString()}`
                                  : "Set regular price in Variants"}
                              </strong>
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor="after-sale-price" className="text-xs">
                                Price After Sale *
                              </Label>
                              <Input
                                id="after-sale-price"
                                type="number"
                                min="0"
                                placeholder="Enter discounted price"
                                value={variants[0]?.salePrice ?? ""}
                                onChange={(e) => updateVariant(0, "salePrice", e.target.value)}
                                className="h-8 text-xs font-mono"
                              />
                            </div>
                            {hasValidSale && (
                              <div className="flex items-center justify-between rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1.5 text-emerald-700 dark:text-emerald-300">
                                <span>
                                  After:{" "}
                                  <strong className="font-mono">
                                    Rs. {salePrice.toLocaleString()}
                                  </strong>
                                </span>
                                <span className="font-bold">{discountPct}% OFF</span>
                              </div>
                            )}
                            {basePrice > 0 &&
                              variants[0]?.salePrice !== "" &&
                              salePrice >= basePrice && (
                                <p className="text-[11px] text-destructive">
                                  After-sale price must be less than Before Price (Rs.{" "}
                                  {basePrice.toLocaleString()}).
                                </p>
                              )}
                          </div>
                        );
                      })()}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* 2. Variants Tab */}
        <TabsContent value="variants" className="space-y-4 pt-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div>
                <CardTitle className="text-base">Thrift Variants & Inventory</CardTitle>
                <CardDescription>
                  Configure SKUs, sizes, individual condition grades, pricing, and stock.
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addVariant}>
                <Plus className="mr-2 size-4" />
                Add Variant Row
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[140px]">SKU *</TableHead>
                    <TableHead className="w-[120px]">Size</TableHead>
                    <TableHead className="w-[120px]">Color</TableHead>
                    <TableHead className="w-[150px]">Condition *</TableHead>
                    <TableHead className="w-[110px]">Price *</TableHead>
                    <TableHead className="w-[110px]">Sale Price</TableHead>
                    <TableHead className="w-[90px]">Stock *</TableHead>
                    <TableHead className="w-[90px] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {variants.map((variant, index) => (
                    <TableRow key={variant._id || index}>
                      {/* SKU */}
                      <TableCell>
                        <Input
                          className="h-8 text-xs font-mono uppercase"
                          value={variant.sku}
                          placeholder="SKU-01"
                          onChange={(e) => updateVariant(index, "sku", e.target.value)}
                          required
                        />
                      </TableCell>

                      {/* Size */}
                      <TableCell>
                        {activeDept === "shoes" ? (
                          <Select
                            value={variant.size || "EU 41"}
                            onValueChange={(val) => updateVariant(index, "size", val)}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="EU 36–46" />
                            </SelectTrigger>
                            <SelectContent>
                              {!FOOTWEAR_EU_OPTIONS.includes(variant.size) && variant.size ? (
                                <SelectItem value={variant.size}>{variant.size}</SelectItem>
                              ) : null}
                              {FOOTWEAR_EU_OPTIONS.map((sz) => (
                                <SelectItem key={sz} value={sz}>
                                  {sz}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : activeDept === "clothing" ? (
                          <Select
                            value={variant.size || "M"}
                            onValueChange={(val) => updateVariant(index, "size", val)}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue placeholder="XS–XXL" />
                            </SelectTrigger>
                            <SelectContent>
                              {!CLOTHING_SIZE_OPTIONS.includes(variant.size) &&
                              variant.size &&
                              !validateSizeForDept(variant.size, "clothing") ? (
                                <SelectItem value={variant.size}>{variant.size}</SelectItem>
                              ) : null}
                              {CLOTHING_SIZE_OPTIONS.map((sz) => (
                                <SelectItem key={sz} value={sz}>
                                  {sz}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            className="h-8 text-xs"
                            value={variant.size}
                            placeholder="ONE SIZE or dimensions (e.g. 24x18cm)"
                            onChange={(e) => updateVariant(index, "size", e.target.value)}
                          />
                        )}
                      </TableCell>

                      {/* Color */}
                      <TableCell>
                        <Input
                          className="h-8 text-xs"
                          value={variant.color}
                          placeholder="Red / White"
                          onChange={(e) => updateVariant(index, "color", e.target.value)}
                        />
                      </TableCell>

                      {/* Condition */}
                      <TableCell>
                        <Select
                          value={variant.condition || form.condition || "good"}
                          onValueChange={(val) => updateVariant(index, "condition", val)}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {THRIFT_CONDITIONS.map((c) => (
                              <SelectItem key={c.value} value={c.value} className="text-xs">
                                {c.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Regular Price */}
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          className="h-8 text-xs"
                          value={variant.price}
                          placeholder="0"
                          onChange={(e) => updateVariant(index, "price", e.target.value)}
                          required
                        />
                      </TableCell>

                      {/* Sale Price */}
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          className="h-8 text-xs"
                          value={variant.salePrice}
                          placeholder="Optional"
                          onChange={(e) => updateVariant(index, "salePrice", e.target.value)}
                        />
                      </TableCell>

                      {/* Stock */}
                      <TableCell>
                        <Input
                          type="number"
                          min="0"
                          className="h-8 text-xs"
                          value={variant.stock}
                          placeholder="1"
                          onChange={(e) => updateVariant(index, "stock", e.target.value)}
                          required
                        />
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            title="Duplicate variant"
                            onClick={() => duplicateVariant(index)}
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive hover:bg-destructive/10"
                            title="Remove variant"
                            disabled={variants.length <= 1}
                            onClick={() => removeVariant(index)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Image Gallery Tab */}
        <TabsContent value="images" className="space-y-4 pt-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Product Gallery (Max 3 Photos)</CardTitle>
              <CardDescription>
                Upload up to 3 high-resolution photos or select from existing media assets. Photos
                are compressed to WebP and hosted on Cloudflare R2.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImageGalleryUpload
                images={images}
                onChange={setImages}
                folder="products"
                maxFiles={3}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Attributes Tab */}
        <TabsContent value="shipping" className="space-y-4 pt-3">
          <div className="max-w-2xl">
            {/* Footwear Attributes */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {activeDept === "shoes"
                    ? "Footwear Specific Attributes & Shipping"
                    : "Shipping & Handling"}
                </CardTitle>
                <CardDescription>
                  {activeDept === "shoes"
                    ? "Size standards, closure mechanics, and weight."
                    : "Parcel weight and courier classification."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeDept === "shoes" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="sizeSystem">Size System</Label>
                      <Select
                        value={form.sizeSystem}
                        onValueChange={(val) => updateField("sizeSystem", val)}
                      >
                        <SelectTrigger id="sizeSystem">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["EU", "UK", "US", "CM"].map((sys) => (
                            <SelectItem key={sys} value={sys}>
                              {sys} Standard
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="closureType">Closure Type</Label>
                      <Input
                        id="closureType"
                        placeholder="Lace-up, Slip-on, Velcro"
                        value={form.closureType}
                        onChange={(e) => updateField("closureType", e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="weight">Weight (grams)</Label>
                    <Input
                      id="weight"
                      type="number"
                      min="0"
                      value={form.weight}
                      onChange={(e) => updateField("weight", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="shippingClass">Shipping Class</Label>
                    <Select
                      value={form.shippingClass}
                      onValueChange={(val) => updateField("shippingClass", val)}
                    >
                      <SelectTrigger id="shippingClass">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="standard">Standard Courier</SelectItem>
                        <SelectItem value="fragile">Fragile / Collectible</SelectItem>
                        <SelectItem value="heavy">Heavy Package</SelectItem>
                        <SelectItem value="premium">Express Air</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="space-y-0.5">
                    <Label className="text-sm">Free Shipping Eligibility</Label>
                    <p className="text-xs text-muted-foreground">
                      Exempt order from delivery calculations
                    </p>
                  </div>
                  <Switch
                    checked={form.freeShipping}
                    onCheckedChange={(checked) => updateField("freeShipping", checked)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
