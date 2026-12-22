"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Eye,
  Film,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  Trash2,
  UploadCloud,
} from "lucide-react";

import { ImageUpload } from "@/components/common/ImageUpload";
import { UploadDropzone, UploadProgressBar } from "@/components/common/UploadDropzone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { isSafeInputUrl } from "@/lib/sanitize";
import { sanitizeSafeUrl } from "@/lib/url";
import { uploadSingle, uploadVideo, validateHeroVideo } from "@/api/uploadApi";

async function captureVideoPosterFile(file) {
  if (typeof document === "undefined" || !file) return null;
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };
    const timer = setTimeout(() => done(null), 5000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = objectUrl;

    video.onloadedmetadata = () => {
      const targetTime = video.duration && video.duration > 0.2 ? 0.15 : 0;
      try {
        video.currentTime = targetTime;
      } catch {
        clearTimeout(timer);
        done(null);
      }
    };
    video.onseeked = () => {
      try {
        const vw = video.videoWidth || 0;
        const vh = video.videoHeight || 0;
        if (!vw || !vh) {
          clearTimeout(timer);
          done(null);
          return;
        }
        const scale = Math.min(1, 1440 / vw);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            clearTimeout(timer);
            if (!blob) {
              done(null);
              return;
            }
            done(new File([blob], "hero-poster.webp", { type: "image/webp" }));
          },
          "image/webp",
          0.82,
        );
      } catch {
        clearTimeout(timer);
        done(null);
      }
    };
    video.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
  });
}

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function ColorPickerField({ id, label, value, fallback, onChange }) {
  const safePickerValue = HEX_COLOR_RE.test(String(value || "").trim()) ? value.trim() : fallback;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={safePickerValue}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1"
        />
        <Input
          id={id}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={fallback}
          maxLength={7}
          className="font-mono text-xs uppercase"
        />
      </div>
    </div>
  );
}

function HeroViewportMediaPanel({
  title,
  badgeText,
  icon: Icon,
  mediaType,
  mediaUrl,
  posterUrl,
  onTypeChange,
  onUrlChange,
  onPublicIdChange,
  onPosterUrlChange,
  onPosterPublicIdChange,
  imageLabel,
  imageAspectRatio,
  imageHelper,
  videoHelper,
  urlInputId,
  urlPlaceholder,
  uploadLabel,
}) {
  const [videoUploading, setVideoUploading] = React.useState(false);
  const [videoProgress, setVideoProgress] = React.useState(0);
  const videoInputRef = React.useRef(null);
  const isVideo = mediaType === "video";
  const rawUrl = (mediaUrl || "").trim();
  const trimmedUrl = isSafeInputUrl(rawUrl, { allowRelative: true }) ? rawUrl : "";

  const handleVideoFiles = async (fileList) => {
    const file = fileList?.[0];
    if (!file) return;

    const check = validateHeroVideo(file);
    if (!check.ok) {
      toast.error(check.error);
      return;
    }

    setVideoUploading(true);
    setVideoProgress(2);
    try {
      const [posterFile, result] = await Promise.all([
        captureVideoPosterFile(file).catch(() => null),
        uploadVideo(file, (pct) => setVideoProgress(pct), {
          folder: "hero-videos",
        }),
      ]);
      onTypeChange("video");
      onUrlChange(result.url);
      onPublicIdChange(result.key || "");
      if (posterFile && onPosterUrlChange) {
        try {
          const posterUpload = await uploadSingle(posterFile, { folder: "hero" });
          if (posterUpload?.url) {
            onPosterUrlChange(posterUpload.url);
            onPosterPublicIdChange?.(posterUpload.key || "");
          }
        } catch {
          // Non-fatal: video still uploaded even if poster fails
        }
      }
      toast.success(`${title} video uploaded to Cloudflare R2`);
    } catch (err) {
      toast.error(err.message || `Failed to upload ${title.toLowerCase()} video`);
    } finally {
      setVideoUploading(false);
      setVideoProgress(0);
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon className="size-4 text-primary" />
          <span>{title}</span>
        </div>
        <Badge variant="outline">{badgeText}</Badge>
      </div>

      {/* Viewport-specific Image / Video switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onTypeChange("image")}
          className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
            !isVideo
              ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
              : "border-border text-muted-foreground hover:bg-muted/40"
          }`}
        >
          <ImageIcon className="size-3.5" /> Image
        </button>
        <button
          type="button"
          onClick={() => onTypeChange("video")}
          className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
            isVideo
              ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
              : "border-border text-muted-foreground hover:bg-muted/40"
          }`}
        >
          <Film className="size-3.5" /> Video (&le; 100 MB)
        </button>
      </div>

      {!isVideo ? (
        <ImageUpload
          value={mediaUrl}
          onChange={(url, result) => {
            onUrlChange(url || "");
            onPublicIdChange(result?.key || result?.publicId || "");
          }}
          folder="hero"
          label={imageLabel}
          aspectRatio={imageAspectRatio}
          helperText={imageHelper}
        />
      ) : (
        <div className="space-y-3">
          {trimmedUrl && !videoUploading && (
            <div className="relative overflow-hidden rounded-lg border bg-black">
              <video
                src={sanitizeSafeUrl(trimmedUrl, { allowRelative: true }) || undefined}
                poster={
                  posterUrl
                    ? sanitizeSafeUrl(posterUrl, { allowRelative: true }) || undefined
                    : undefined
                }
                controls
                muted
                loop
                playsInline
                className="max-h-56 w-full object-cover"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="absolute right-2 top-2 bg-background/85 backdrop-blur-xs"
                onClick={() => {
                  onUrlChange("");
                  onPublicIdChange("");
                }}
              >
                <Trash2 className="mr-1.5 size-3.5" /> Clear Video
              </Button>
            </div>
          )}

          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => handleVideoFiles(e.target.files)}
          />

          <UploadDropzone
            variant="compact"
            disabled={videoUploading}
            uploading={videoUploading}
            progress={videoProgress}
            uploadLabel={uploadLabel}
            onFilesSelected={handleVideoFiles}
            onClick={() => !videoUploading && videoInputRef.current?.click()}
          >
            {videoUploading ? (
              <UploadProgressBar progress={videoProgress} label={uploadLabel} />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 py-3 text-center">
                <UploadCloud className="size-6 text-muted-foreground" />
                <div className="text-xs font-medium">
                  Click or drag &amp; drop {title.toLowerCase()} video
                </div>
                <p className="text-[11px] text-muted-foreground">{videoHelper}</p>
              </div>
            )}
          </UploadDropzone>
          <div className="pt-1">
            <ImageUpload
              value={posterUrl || ""}
              onChange={(url, result) => {
                onPosterUrlChange?.(url || "");
                onPosterPublicIdChange?.(result?.key || result?.publicId || "");
              }}
              folder="hero"
              label="Video Poster Frame (Optional — auto-captured on upload)"
              aspectRatio={imageAspectRatio}
              helperText="Fast WebP frame shown cleanly while the video buffers"
            />
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={urlInputId}>
          Or Enter {title.split(" ")[0]} {isVideo ? "Video" : "Image"} URL / Path
        </Label>
        <Input
          id={urlInputId}
          value={mediaUrl}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder={isVideo ? "https://pub-....r2.dev/hero-videos/..." : urlPlaceholder}
        />
      </div>
    </div>
  );
}

export function HeroHeaderSettingsCard({ form, onChange }) {
  const [previewViewport, setPreviewViewport] = React.useState("desktop");

  const desktopRawUrl = (form.heroMediaUrl || "").trim();
  const desktopUrl = isSafeInputUrl(desktopRawUrl, { allowRelative: true }) ? desktopRawUrl : "";
  const desktopType = form.heroMediaType === "video" ? "video" : "image";
  const mobileRawUrl = (form.heroMobileMediaUrl || "").trim();
  const mobileUrl = isSafeInputUrl(mobileRawUrl, { allowRelative: true }) ? mobileRawUrl : "";
  const mobileType = form.heroMobileMediaType === "video" ? "video" : "image";

  const ctaText = form.heroCtaText || "Shop Now";
  const ctaBgColor = HEX_COLOR_RE.test(String(form.heroCtaBgColor || ""))
    ? form.heroCtaBgColor
    : "#111111";
  const ctaTextColor = HEX_COLOR_RE.test(String(form.heroCtaTextColor || ""))
    ? form.heroCtaTextColor
    : "#ffffff";
  const captionColor = HEX_COLOR_RE.test(String(form.heroCaptionColor || ""))
    ? form.heroCaptionColor
    : "#faf9f6";

  const useMobileOverride = previewViewport === "mobile" && Boolean(mobileUrl);
  const previewSrc = useMobileOverride ? mobileUrl : desktopUrl;
  const previewType = useMobileOverride ? mobileType : desktopType;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Storefront Full-Screen Hero Header</CardTitle>
            <CardDescription>
              Configure Desktop &amp; Mobile view hero images or autoplay campaign videos (&le; 100
              MB each), bottom-left Shop Now button, and bottom-right small caption message.
            </CardDescription>
          </div>
          <Badge variant="outline">
            Desktop: {desktopType === "video" ? "Video" : "Image"} &bull; Mobile:{" "}
            {mobileUrl ? (mobileType === "video" ? "Video" : "Image") : "Auto Fallback"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <HeroViewportMediaPanel
            title="Desktop View (>= 768px)"
            badgeText="16:9 Landscape"
            icon={Monitor}
            mediaType={desktopType}
            mediaUrl={form.heroMediaUrl}
            posterUrl={form.heroPosterUrl}
            onTypeChange={(val) => onChange("heroMediaType", val)}
            onUrlChange={(val) => onChange("heroMediaUrl", val)}
            onPublicIdChange={(val) => onChange("heroMediaPublicId", val)}
            onPosterUrlChange={(val) => onChange("heroPosterUrl", val)}
            onPosterPublicIdChange={(val) => onChange("heroPosterPublicId", val)}
            imageLabel="Desktop Hero Image"
            imageAspectRatio="video"
            imageHelper="Recommended wide landscape 1920x1080 or higher (stored on R2)"
            videoHelper="Strictly <= 100 MB (MP4 / WebM / MOV) uploaded directly to R2"
            urlInputId="heroImageDirectUrl"
            urlPlaceholder="https://cdn.thriftshoewear.com/hero.jpg or uploaded URL"
            uploadLabel="Uploading Desktop Video to Cloudflare R2..."
          />

          <HeroViewportMediaPanel
            title="Mobile View (< 768px)"
            badgeText="Optional 9:16"
            icon={Smartphone}
            mediaType={mobileType}
            mediaUrl={form.heroMobileMediaUrl}
            posterUrl={form.heroMobilePosterUrl}
            onTypeChange={(val) => onChange("heroMobileMediaType", val)}
            onUrlChange={(val) => onChange("heroMobileMediaUrl", val)}
            onPublicIdChange={(val) => onChange("heroMobileMediaPublicId", val)}
            onPosterUrlChange={(val) => onChange("heroMobilePosterUrl", val)}
            onPosterPublicIdChange={(val) => onChange("heroMobilePosterPublicId", val)}
            imageLabel="Mobile Hero Image"
            imageAspectRatio="square"
            imageHelper="Recommended vertical crop (e.g. 1080x1440). Falls back to Desktop if empty."
            videoHelper="Strictly <= 100 MB mobile portrait video (MP4 / WebM / MOV). Falls back to Desktop if empty."
            urlInputId="heroMobileImageDirectUrl"
            urlPlaceholder="Optional mobile override URL (defaults to desktop)"
            uploadLabel="Uploading Mobile Video to Cloudflare R2..."
          />
        </div>

        <Separator />

        {/* Bottom-Left CTA Button + Bottom-Right Caption Settings */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4 rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Bottom-Left Button</h4>
              <Badge variant="outline">Pill CTA</Badge>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="heroCtaText">Button Text</Label>
              <Input
                id="heroCtaText"
                value={form.heroCtaText}
                onChange={(e) => onChange("heroCtaText", e.target.value)}
                placeholder="Shop Now"
                maxLength={40}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="heroCtaUrl">Button URL Target</Label>
              <Input
                id="heroCtaUrl"
                value={form.heroCtaUrl}
                onChange={(e) => onChange("heroCtaUrl", e.target.value)}
                placeholder="/shop?sort=newest"
                maxLength={300}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <ColorPickerField
                id="heroCtaBgColor"
                label="Button Background"
                value={form.heroCtaBgColor}
                fallback="#111111"
                onChange={(val) => onChange("heroCtaBgColor", val)}
              />
              <ColorPickerField
                id="heroCtaTextColor"
                label="Button Text Color"
                value={form.heroCtaTextColor}
                fallback="#ffffff"
                onChange={(val) => onChange("heroCtaTextColor", val)}
              />
            </div>
          </div>

          <div className="space-y-4 rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Bottom-Right Small Message</h4>
              <Badge variant="outline">Caption</Badge>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="heroCaptionText">Caption Text</Label>
                <span className="text-xs text-muted-foreground">
                  {(form.heroCaptionText || "").length}/180
                </span>
              </div>
              <Textarea
                id="heroCaptionText"
                rows={3}
                maxLength={180}
                value={form.heroCaptionText}
                onChange={(e) => onChange("heroCaptionText", e.target.value)}
                placeholder={"Step Into Effortless\nStyle With Curated Archive Pieces"}
              />
            </div>
            <ColorPickerField
              id="heroCaptionColor"
              label="Caption Text Color"
              value={form.heroCaptionColor}
              fallback="#faf9f6"
              onChange={(val) => onChange("heroCaptionColor", val)}
            />
          </div>
        </div>

        <Separator />

        {/* Live Corner Layout Preview with Desktop / Mobile Switch */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <Eye className="size-4 text-primary" />
              <span>Live Storefront Hero Corner Layout Preview</span>
            </div>
            <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setPreviewViewport("desktop")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                  previewViewport === "desktop"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Monitor className="size-3.5" /> Desktop View
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport("mobile")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                  previewViewport === "mobile"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Smartphone className="size-3.5" /> Mobile View
              </button>
            </div>
          </div>

          <div
            className={`relative overflow-hidden rounded-lg border bg-[#eceae5] transition-all ${
              previewViewport === "mobile"
                ? "mx-auto aspect-[9/16] max-w-[270px]"
                : "aspect-[16/9] w-full"
            }`}
          >
            {previewSrc && sanitizeSafeUrl(previewSrc, { allowRelative: true }) ? (
              previewType === "video" ? (
                <video
                  key={previewSrc}
                  src={sanitizeSafeUrl(previewSrc, { allowRelative: true })}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={sanitizeSafeUrl(previewSrc, { allowRelative: true })}
                  alt={`Hero ${previewViewport} preview`}
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                No hero media selected yet
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/25 via-black/5 to-transparent" />

            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
              <span
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold shadow-sm"
                style={{ backgroundColor: ctaBgColor, color: ctaTextColor }}
              >
                {ctaText}
              </span>
              {form.heroCaptionText && (
                <p
                  className="max-w-[190px] whitespace-pre-line text-right text-[10px] font-medium leading-snug"
                  style={{ color: captionColor }}
                >
                  {form.heroCaptionText}
                </p>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
