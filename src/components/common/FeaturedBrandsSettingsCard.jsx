"use client"

import * as React from "react"
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Eye,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react"

import { ImageUpload } from "@/components/common/ImageUpload"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

const MAX_FEATURED_BRANDS = 30

const DEFAULT_ARCHIVE_BRANDS = [
  { name: "NIKE", logoUrl: "", logoPublicId: "", href: "/shop?search=Nike", isActive: true },
  { name: "ADIDAS", logoUrl: "", logoPublicId: "", href: "/shop?search=Adidas", isActive: true },
  { name: "NEW BALANCE", logoUrl: "", logoPublicId: "", href: "/shop?search=New%20Balance", isActive: true },
  { name: "DR. MARTENS", logoUrl: "", logoPublicId: "", href: "/shop?search=Dr.%20Martens", isActive: true },
  { name: "CONVERSE", logoUrl: "", logoPublicId: "", href: "/shop?search=Converse", isActive: true },
  { name: "TIMBERLAND", logoUrl: "", logoPublicId: "", href: "/shop?search=Timberland", isActive: true },
]

function reindexBrands(list) {
  return list.map((brand, idx) => ({
    ...brand,
    sortOrder: idx,
  }))
}

export function FeaturedBrandsSettingsCard({ brands = [], onChange }) {
  const safeBrands = Array.isArray(brands) ? brands : []
  const activeBrands = safeBrands.filter((b) => b.isActive !== false && String(b.name || "").trim())

  const updateBrands = (updater) => {
    const next = typeof updater === "function" ? updater(safeBrands) : updater
    onChange?.(reindexBrands(next))
  }

  const handleAddBrand = () => {
    if (safeBrands.length >= MAX_FEATURED_BRANDS) return
    updateBrands((prev) => [
      ...prev,
      {
        _id: `brand_${Date.now()}_${prev.length}`,
        name: "",
        logoUrl: "",
        logoPublicId: "",
        href: "",
        isActive: true,
        sortOrder: prev.length,
      },
    ])
  }

  const handleSeedDefaults = () => {
    updateBrands(
      DEFAULT_ARCHIVE_BRANDS.map((brand, idx) => ({
        ...brand,
        _id: `brand_seed_${Date.now()}_${idx}`,
        sortOrder: idx,
      }))
    )
  }

  const handleFieldChange = (index, field, value) => {
    updateBrands((prev) => {
      const copy = [...prev]
      copy[index] = { ...copy[index], [field]: value }
      return copy
    })
  }

  const handleLogoUpload = (index, url, result) => {
    updateBrands((prev) => {
      const copy = [...prev]
      copy[index] = {
        ...copy[index],
        logoUrl: url || "",
        logoPublicId: result?.key || result?.publicId || "",
      }
      return copy
    })
  }

  const handleMove = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= safeBrands.length) return
    updateBrands((prev) => {
      const copy = [...prev]
      const [moved] = copy.splice(index, 1)
      copy.splice(target, 0, moved)
      return copy
    })
  }

  const handleRemove = (index) => {
    updateBrands((prev) => prev.filter((_, idx) => idx !== index))
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Tag className="size-4 text-primary" />
              Homepage Brand Marquee Strip
            </CardTitle>
            <CardDescription>
              Manage the brands shown in the infinite looping homepage marquee below New Arrivals. Upload a monochrome PNG/SVG logo or leave Logo URL blank to render a crisp editorial wordmark.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs tabular-nums">
              {activeBrands.length} active / {safeBrands.length} total
            </Badge>
            {safeBrands.length === 0 && (
              <Button type="button" variant="outline" size="sm" onClick={handleSeedDefaults}>
                <Sparkles className="mr-1.5 size-3.5" /> Load Archive Defaults
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={handleAddBrand}
              disabled={safeBrands.length >= MAX_FEATURED_BRANDS}
            >
              <Plus className="mr-1.5 size-3.5" /> Add Brand
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {safeBrands.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No custom brands configured yet. The storefront displays the default archive brand marquee (Nike, Adidas, New Balance, Dr. Martens, Converse, Timberland) until you add custom brands here.
          </div>
        ) : (
          <div className="space-y-4">
            {safeBrands.map((brand, idx) => {
              const rowId = brand._id || `brand_row_${idx}`
              const trimmedName = String(brand.name || "").trim()
              const defaultHref = trimmedName
                ? `/shop?search=${encodeURIComponent(trimmedName)}`
                : "/shop"

              return (
                <div
                  key={rowId}
                  className="space-y-4 rounded-lg border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                    <div className="flex items-center gap-2.5">
                      <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                        #{idx + 1}
                      </Badge>
                      <span className="text-sm font-semibold">
                        {trimmedName || "Untitled Brand"}
                      </span>
                      {brand.logoUrl ? (
                        <Badge variant="outline">Logo Image</Badge>
                      ) : (
                        <Badge variant="outline">Wordmark Mode</Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-2 pr-2">
                        <Label htmlFor={`brand-active-${idx}`} className="text-xs text-muted-foreground">
                          Active
                        </Label>
                        <Switch
                          id={`brand-active-${idx}`}
                          checked={brand.isActive !== false}
                          onCheckedChange={(checked) => handleFieldChange(idx, "isActive", checked)}
                        />
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move brand up"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === safeBrands.length - 1}
                        aria-label="Move brand down"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => handleRemove(idx)}
                        aria-label="Delete brand"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={`brand-name-${idx}`}>Brand Name (Required)</Label>
                        <Input
                          id={`brand-name-${idx}`}
                          value={brand.name || ""}
                          onChange={(e) => handleFieldChange(idx, "name", e.target.value)}
                          placeholder="e.g. Nike"
                          maxLength={60}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`brand-href-${idx}`}>Click Destination URL (Optional)</Label>
                        <Input
                          id={`brand-href-${idx}`}
                          value={brand.href || ""}
                          onChange={(e) => handleFieldChange(idx, "href", e.target.value)}
                          placeholder={defaultHref}
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor={`brand-logo-url-${idx}`}>
                          Direct Logo Image URL (Optional — overrides wordmark)
                        </Label>
                        <Input
                          id={`brand-logo-url-${idx}`}
                          value={brand.logoUrl || ""}
                          onChange={(e) => handleFieldChange(idx, "logoUrl", e.target.value)}
                          placeholder="https://... or upload via logo panel"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <ImageUpload
                        value={brand.logoUrl || ""}
                        onChange={(url, result) => handleLogoUpload(idx, url, result)}
                        folder="brands"
                        label="Brand Mark Upload (Optional)"
                        aspectRatio="wide"
                        helperText="Prefer high-contrast black PNG/WebP mark."
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Live Storefront Strip Preview */}
        <div className="space-y-2 rounded-lg border bg-[#FAF9F6] p-4 dark:bg-[#161616]">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Eye className="size-3.5" /> Storefront Marquee Preview
            </span>
            <span className="font-mono text-[11px] uppercase tracking-wider">
              Infinite Horizontal Loop
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-around gap-6 border border-[#E5E5E5] bg-white px-6 py-5 dark:border-[#262626] dark:bg-[#121212]">
            {(activeBrands.length > 0 ? activeBrands : DEFAULT_ARCHIVE_BRANDS).map((brand, idx) => (
              <div
                key={`preview_${brand._id || idx}`}
                className="flex h-8 items-center justify-center opacity-80 transition hover:opacity-100"
              >
                {brand.logoUrl ? (
                  <img
                    src={brand.logoUrl}
                    alt={brand.name || "Brand logo"}
                    className="h-6 max-w-[120px] object-contain dark:invert"
                  />
                ) : (
                  <span className="font-mono text-sm font-bold tracking-[0.22em] text-[#111111] uppercase dark:text-[#FAF9F6]">
                    {brand.name}
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <ArrowRight className="size-3" /> Clicking any brand routes to its configured catalog URL or pre-filters `/shop?search=&lt;brand&gt;`.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
