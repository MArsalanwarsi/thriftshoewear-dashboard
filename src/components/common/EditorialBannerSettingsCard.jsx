"use client";

import * as React from "react";
import {
  ArrowRight,
  Banknote,
  Eye,
  PanelBottom,
  Ruler,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";

import { ImageUpload } from "@/components/common/ImageUpload";
import { isSafeInputUrl } from "@/lib/sanitize";
import { sanitizeSafeUrl } from "@/lib/url";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const PREVIEW_PILLARS = [
  { label: "1-of-1 Verified Authentic", icon: ShieldCheck },
  { label: "Sanitized & Fresh", icon: Sparkles },
  { label: "Bench-Measured Sizing", icon: Ruler },
  { label: "Transparent PKR Pricing", icon: Banknote },
  { label: "Nationwide COD", icon: Truck },
];

export function EditorialBannerSettingsCard({ form, onChange }) {
  const headline =
    form.editorialBannerHeadline || "Curated 1-of-1 footwear & vintage, authenticated by hand.";
  const ctaText = form.editorialBannerCtaText || "Shop now";
  const rawPreviewImageUrl = (form.editorialBannerImageUrl || "").trim();
  const previewImageUrl =
    isSafeInputUrl(rawPreviewImageUrl, { allowRelative: true }) &&
    !/[()'"\\\n\r]/.test(rawPreviewImageUrl)
      ? sanitizeSafeUrl(rawPreviewImageUrl, { allowRelative: true })
      : "";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <PanelBottom className="size-4 text-primary" />
              Dark Editorial Value Banner
            </CardTitle>
            <CardDescription>
              Full-width dark editorial statement band displayed directly beneath the Brand Marquee
              Strip and above the Community Lookbook.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2.5">
            <Label htmlFor="editorialBannerEnabled" className="text-xs font-medium">
              Visible on Homepage
            </Label>
            <Switch
              id="editorialBannerEnabled"
              checked={form.editorialBannerEnabled !== false}
              onCheckedChange={(checked) => onChange("editorialBannerEnabled", checked)}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="editorialBannerHeadline">Editorial Statement Headline</Label>
              <Input
                id="editorialBannerHeadline"
                value={form.editorialBannerHeadline || ""}
                onChange={(e) => onChange("editorialBannerHeadline", e.target.value)}
                placeholder="Curated 1-of-1 footwear & vintage, authenticated by hand."
                maxLength={140}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="editorialBannerCtaText">CTA Button Text</Label>
                <Input
                  id="editorialBannerCtaText"
                  value={form.editorialBannerCtaText || ""}
                  onChange={(e) => onChange("editorialBannerCtaText", e.target.value)}
                  placeholder="Shop now"
                  maxLength={40}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editorialBannerCtaUrl">CTA Destination URL</Label>
                <Input
                  id="editorialBannerCtaUrl"
                  value={form.editorialBannerCtaUrl || ""}
                  onChange={(e) => onChange("editorialBannerCtaUrl", e.target.value)}
                  placeholder="/shop"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="editorialBannerImageUrl">Right Backdrop Image URL</Label>
              <Input
                id="editorialBannerImageUrl"
                value={form.editorialBannerImageUrl || ""}
                onChange={(e) => onChange("editorialBannerImageUrl", e.target.value)}
                placeholder="https://cdn.thriftshoewear.com/... or uploaded URL"
              />
            </div>
          </div>

          <div>
            <ImageUpload
              value={form.editorialBannerImageUrl || ""}
              onChange={(url, result) => {
                onChange("editorialBannerImageUrl", url || "");
                onChange("editorialBannerImagePublicId", result?.key || result?.publicId || "");
              }}
              folder="editorial-banner"
              label="Studio Product Backdrop"
              aspectRatio="landscape"
              helperText="Moody dark studio shot works best for seamless #0E0E0E edge fade."
            />
          </div>
        </div>

        {/* Live Dark Editorial Banner Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Eye className="size-3.5" /> Dark Obsidian Banner Preview
            </span>
            <Badge variant={form.editorialBannerEnabled !== false ? "default" : "secondary"}>
              {form.editorialBannerEnabled !== false ? "Active" : "Hidden"}
            </Badge>
          </div>

          <div className="relative overflow-hidden border border-[#262626] bg-[#0E0E0E] px-6 py-8 text-[#FAF9F6]">
            <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-5">
                <p className="text-xl font-medium leading-snug tracking-tight text-[#FAF9F6]">
                  {headline}
                </p>
                <div className="inline-flex h-10 items-center justify-between gap-6 border border-[#FAF9F6]/65 px-5 text-xs font-medium text-[#FAF9F6]">
                  <span>{ctaText}</span>
                  <ArrowRight className="size-3.5" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 lg:col-span-7">
                {PREVIEW_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.label}
                      className="flex flex-col items-center gap-2 text-center"
                    >
                      <span className="flex size-10 items-center justify-center rounded-full border border-[#FAF9F6]/70">
                        <Icon className="size-4 text-[#FAF9F6]" strokeWidth={1.5} />
                      </span>
                      <span className="text-[11px] leading-tight text-[#D4D4D4]">
                        {pillar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {previewImageUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-25 md:block"
                style={{
                  backgroundImage: `linear-gradient(90deg, #0E0E0E 0%, transparent 50%), url(${previewImageUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
