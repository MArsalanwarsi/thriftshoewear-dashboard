"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Eye,
  Film,
  Image as ImageIcon,
  Trash2,
  UploadCloud,
} from "lucide-react"

import { ImageUpload } from "@/components/common/ImageUpload"
import { UploadDropzone, UploadProgressBar } from "@/components/common/UploadDropzone"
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
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { uploadVideo, validateHeroVideo } from "@/lib/uploadApi"

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

function ColorPickerField({ id, label, value, fallback, onChange }) {
  const safePickerValue = HEX_COLOR_RE.test(String(value || "").trim())
    ? value.trim()
    : fallback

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
  )
}

export function HeroHeaderSettingsCard({ form, onChange }) {
  const [videoUploading, setVideoUploading] = React.useState(false)
  const [videoProgress, setVideoProgress] = React.useState(0)
  const videoInputRef = React.useRef(null)

  const handleVideoFiles = async (fileList) => {
    const file = fileList?.[0]
    if (!file) return

    const check = validateHeroVideo(file)
    if (!check.ok) {
      toast.error(check.error)
      return
    }

    setVideoUploading(true)
    setVideoProgress(2)
    try {
      const result = await uploadVideo(file, (pct) => setVideoProgress(pct), {
        folder: "hero-videos",
      })
      onChange("heroMediaType", "video")
      onChange("heroMediaUrl", result.url)
      onChange("heroMediaPublicId", result.key || "")
      toast.success("Hero video uploaded to Cloudflare R2")
    } catch (err) {
      toast.error(err.message || "Failed to upload hero video")
    } finally {
      setVideoUploading(false)
      setVideoProgress(0)
      if (videoInputRef.current) videoInputRef.current.value = ""
    }
  }

  const handleImageChange = (url, result) => {
    onChange("heroMediaUrl", url || "")
    onChange("heroMediaPublicId", result?.key || result?.publicId || "")
  }

  const mediaUrl = (form.heroMediaUrl || "").trim()
  const isVideo = form.heroMediaType === "video"
  const ctaText = form.heroCtaText || "Shop Now"
  const ctaBgColor = HEX_COLOR_RE.test(String(form.heroCtaBgColor || ""))
    ? form.heroCtaBgColor
    : "#111111"
  const ctaTextColor = HEX_COLOR_RE.test(String(form.heroCtaTextColor || ""))
    ? form.heroCtaTextColor
    : "#ffffff"
  const captionColor = HEX_COLOR_RE.test(String(form.heroCaptionColor || ""))
    ? form.heroCaptionColor
    : "#faf9f6"

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Storefront Full-Screen Hero Header</CardTitle>
            <CardDescription>
              Configure the full-viewport landing image or video, bottom-left Shop Now button, and bottom-right small caption message.
            </CardDescription>
          </div>
          <Badge variant="outline">
            {isVideo ? "Video Mode (<= 100 MB)" : "Image Mode"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Media Type Selector */}
        <div className="space-y-2">
          <Label>Header Media Type</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onChange("heroMediaType", "image")}
              className={`flex items-center gap-3 rounded-lg border p-3.5 text-left transition ${
                !isVideo
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <ImageIcon className="size-5 shrink-0 text-primary" />
              <div>
                <div className="text-sm font-semibold">Full-Screen Image</div>
                <div className="text-xs text-muted-foreground">
                  Upload a crisp campaign still or select from Media Library
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onChange("heroMediaType", "video")}
              className={`flex items-center gap-3 rounded-lg border p-3.5 text-left transition ${
                isVideo
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <Film className="size-5 shrink-0 text-primary" />
              <div>
                <div className="text-sm font-semibold">Looping Campaign Video</div>
                <div className="text-xs text-muted-foreground">
                  Autoplay muted MP4, WebM, or MOV up to 100 MB
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Active Media Uploader */}
        {!isVideo ? (
          <div className="space-y-3 rounded-lg border p-4">
            <ImageUpload
              value={form.heroMediaUrl}
              onChange={handleImageChange}
              folder="hero"
              label="Hero Background Image"
              aspectRatio="video"
              helperText="Recommended landscape resolution 1920x1080 or higher (automatically optimized to WebP)"
            />
            <div className="space-y-1.5">
              <Label htmlFor="heroImageDirectUrl">Or Enter Image URL / Path</Label>
              <Input
                id="heroImageDirectUrl"
                value={form.heroMediaUrl}
                onChange={(e) => onChange("heroMediaUrl", e.target.value)}
                placeholder="/pixio/campaign-hero-drop04.jpg"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="font-semibold">Hero Campaign Video (Max 100 MB)</Label>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">MP4 / WebM / MOV</Badge>
                {mediaUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onChange("heroMediaUrl", "")
                      onChange("heroMediaPublicId", "")
                    }}
                    disabled={videoUploading}
                  >
                    <Trash2 className="mr-1.5 size-3.5" /> Clear Video
                  </Button>
                )}
              </div>
            </div>

            {mediaUrl && !videoUploading && (
              <div className="overflow-hidden rounded-lg border bg-black">
                <video
                  src={mediaUrl}
                  controls
                  muted
                  loop
                  playsInline
                  className="max-h-64 w-full object-cover"
                />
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
              uploadLabel="Uploading Video Directly to Cloudflare R2..."
              onFilesSelected={handleVideoFiles}
              onClick={() => !videoUploading && videoInputRef.current?.click()}
            >
              {videoUploading ? (
                <UploadProgressBar
                  progress={videoProgress}
                  label="Uploading Hero Video to R2..."
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-3 text-center">
                  <UploadCloud className="size-7 text-muted-foreground" />
                  <div className="text-sm font-medium">
                    Click or drag & drop hero video here
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Strictly 100 MB max • Supports MP4, WebM, and QuickTime MOV
                  </p>
                </div>
              )}
            </UploadDropzone>

            <div className="space-y-1.5">
              <Label htmlFor="heroVideoDirectUrl">Active Video URL</Label>
              <Input
                id="heroVideoDirectUrl"
                value={form.heroMediaUrl}
                onChange={(e) => onChange("heroMediaUrl", e.target.value)}
                placeholder="https://pub-....r2.dev/hero-videos/..."
              />
            </div>
          </div>
        )}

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
                placeholder="/shop-style-1"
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

        {/* Live Corner Layout Preview */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Eye className="size-4 text-primary" />
            <span>Live Storefront Hero Corner Layout Preview</span>
          </div>
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border bg-[#eceae5]">
            {mediaUrl ? (
              isVideo ? (
                <video
                  src={mediaUrl}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Hero preview"
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                No hero media selected yet
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/25 via-black/5 to-transparent" />

            <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
              <span
                className="inline-flex items-center rounded-full px-5 py-2 text-xs font-semibold shadow-sm"
                style={{ backgroundColor: ctaBgColor, color: ctaTextColor }}
              >
                {ctaText}
              </span>
              {form.heroCaptionText && (
                <p
                  className="max-w-[220px] whitespace-pre-line text-right text-[11px] font-medium leading-snug"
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
  )
}
