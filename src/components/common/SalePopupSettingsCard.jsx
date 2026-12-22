"use client";

import * as React from "react";
import { Eye, Sparkles, Tag, X } from "lucide-react";

import { ImageUpload } from "@/components/common/ImageUpload";
import { isSafeInputUrl } from "@/lib/sanitize";
import { sanitizeSafeUrl } from "@/lib/url";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function SalePopupSettingsCard({ form, onChange }) {
  const isEnabled = Boolean(form.salePopupEnabled);
  const rawImageUrl = (form.salePopupImageUrl || "").trim();
  const imageUrl = isSafeInputUrl(rawImageUrl, { allowRelative: true })
    ? sanitizeSafeUrl(rawImageUrl, { allowRelative: true })
    : "";
  const title = (form.salePopupTitle || "Archive Sale").trim();
  const subtitle = (form.salePopupSubtitle || "Limited-time 1-of-1 markdowns now live.").trim();
  const ctaText = (form.salePopupCtaText || "Shop Sale").trim();

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Tag className="size-4 text-primary" />
              <span>Storefront Sale Popup Banner</span>
            </CardTitle>
            <CardDescription>
              Replaces the storefront newsletter popup. When enabled with a promotional image,
              shoppers see this Sale Popup automatically on launch.
            </CardDescription>
          </div>
          <Badge variant={isEnabled ? "success" : "secondary"}>
            {isEnabled ? "Enabled Live" : "Disabled"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div>
            <Label htmlFor="salePopupEnabled" className="text-sm font-semibold">
              Enable Sale Popup on Storefront
            </Label>
            <p className="text-xs text-muted-foreground">
              Show this sale popup modal once per visit when shoppers open the storefront.
            </p>
          </div>
          <Switch
            id="salePopupEnabled"
            checked={isEnabled}
            onCheckedChange={(checked) => onChange("salePopupEnabled", checked)}
          />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 rounded-lg border p-4">
            <ImageUpload
              value={form.salePopupImageUrl}
              onChange={(url, result) => {
                onChange("salePopupImageUrl", url || "");
                onChange("salePopupImagePublicId", result?.key || result?.publicId || "");
              }}
              folder="sale-popup"
              label="Sale Popup Image"
              aspectRatio="square"
              helperText="Upload your promotional sale creative (stored as WebP in R2)."
            />
            <div className="space-y-1.5">
              <Label htmlFor="salePopupImageDirectUrl">Or Enter Sale Popup Image URL</Label>
              <Input
                id="salePopupImageDirectUrl"
                value={form.salePopupImageUrl}
                onChange={(e) => onChange("salePopupImageUrl", e.target.value)}
                placeholder="https://pub-....r2.dev/sale-popup/..."
              />
            </div>
          </div>

          <div className="space-y-4 rounded-lg border p-4">
            <div className="space-y-1.5">
              <Label htmlFor="salePopupTitle">Popup Heading</Label>
              <Input
                id="salePopupTitle"
                value={form.salePopupTitle}
                onChange={(e) => onChange("salePopupTitle", e.target.value)}
                placeholder="Archive Sale"
                maxLength={80}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="salePopupSubtitle">Popup Message</Label>
              <Textarea
                id="salePopupSubtitle"
                rows={3}
                value={form.salePopupSubtitle}
                onChange={(e) => onChange("salePopupSubtitle", e.target.value)}
                placeholder="Limited-time 1-of-1 markdowns now live."
                maxLength={200}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="salePopupCtaText">Button Text</Label>
                <Input
                  id="salePopupCtaText"
                  value={form.salePopupCtaText}
                  onChange={(e) => onChange("salePopupCtaText", e.target.value)}
                  placeholder="Shop Sale"
                  maxLength={40}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="salePopupCtaUrl">Target URL</Label>
                <Input
                  id="salePopupCtaUrl"
                  value={form.salePopupCtaUrl}
                  onChange={(e) => onChange("salePopupCtaUrl", e.target.value)}
                  placeholder="/shop"
                  maxLength={300}
                />
              </div>
            </div>
          </div>
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Eye className="size-4 text-primary" />
            <span>Live Sale Popup Preview</span>
          </div>

          <div className="mx-auto max-w-xl overflow-hidden border border-border bg-[#FAF9F6] text-[#111111] shadow-md">
            <div className="grid sm:grid-cols-2">
              <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-[220px] bg-[#111111]">
                {imageUrl ? (
                  <img src={imageUrl} alt={title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-white/70">
                    Upload a Sale Popup image above
                  </div>
                )}
              </div>
              <div className="relative flex flex-col justify-between p-5">
                <span className="ml-auto inline-flex size-6 items-center justify-center border border-black/15 text-xs text-black/60">
                  <X className="size-3.5" />
                </span>
                <div className="space-y-2 py-3">
                  <div className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#B91C1C]">
                    <Sparkles className="size-3" /> 1-OF-1 SALE DROP
                  </div>
                  <h4 className="text-lg font-bold tracking-tight">{title}</h4>
                  <p className="text-xs leading-relaxed text-[#525252]">{subtitle}</p>
                </div>
                <span className="inline-flex w-full items-center justify-center bg-[#111111] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FAF9F6]">
                  {ctaText}
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
