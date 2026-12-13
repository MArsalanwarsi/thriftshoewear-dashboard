"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Camera, Plus, Trash2 } from "lucide-react";

import { ImageUpload } from "@/components/common/ImageUpload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const MAX_LOOKBOOK_POSTS = 6;

function reindexLookbook(list) {
  return list.map((item, idx) => ({
    ...item,
    order: idx,
  }));
}

export function CommunityLookbookSettingsCard({ items = [], onChange }) {
  const safeItems = Array.isArray(items) ? items : [];
  const activeCount = safeItems.filter(
    (item) => item?.isActive !== false && String(item?.image || "").trim(),
  ).length;

  const updateItems = (updater) => {
    const next = typeof updater === "function" ? updater(safeItems) : updater;
    onChange?.(reindexLookbook(next));
  };

  const handleAddPost = () => {
    if (safeItems.length >= MAX_LOOKBOOK_POSTS) return;
    updateItems((prev) => [
      ...prev,
      {
        _id: `lookbook_${Date.now()}_${prev.length}`,
        image: "",
        publicId: "",
        alt: "",
        postUrl: "",
        isActive: true,
        order: prev.length,
      },
    ]);
  };

  const handleFieldChange = (index, field, value) => {
    updateItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleImageUpload = (index, url, result) => {
    updateItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        image: url || "",
        publicId: result?.key || result?.publicId || "",
      };
      return copy;
    });
  };

  const handleMove = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= safeItems.length) return;
    updateItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Camera className="size-4 text-primary" />
              Community Lookbook (#THRIFTSHOEWEAR)
            </CardTitle>
            <CardDescription>
              Upload up to 6 square lookbook photos linked to Instagram posts. Displayed last on the
              homepage right above the footer; hidden automatically until at least one active photo
              is configured.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs tabular-nums">
              {activeCount} / {MAX_LOOKBOOK_POSTS} active
            </Badge>
            <Button
              type="button"
              size="sm"
              onClick={handleAddPost}
              disabled={safeItems.length >= MAX_LOOKBOOK_POSTS}
            >
              <Plus className="mr-1.5 size-3.5" /> Add Tile
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {safeItems.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No community lookbook photos uploaded yet. The #THRIFTSHOEWEAR Instagram section stays
            hidden on the storefront until you add photos here.
          </div>
        ) : (
          safeItems.map((post, idx) => (
            <div
              key={post._id || `lookbook_${idx}`}
              className="space-y-4 rounded-lg border bg-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                    Tile #{idx + 1}
                  </Badge>
                  <span className="text-sm font-medium truncate max-w-[220px]">
                    {post.alt || "Community Archive Tile"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 pr-2">
                    <Label
                      htmlFor={`lookbook-active-${idx}`}
                      className="text-xs text-muted-foreground"
                    >
                      Active
                    </Label>
                    <Switch
                      id={`lookbook-active-${idx}`}
                      checked={post.isActive !== false}
                      onCheckedChange={(checked) => handleFieldChange(idx, "isActive", checked)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move tile up"
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === safeItems.length - 1}
                    aria-label="Move tile down"
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    onClick={() => updateItems((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove tile"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)]">
                <ImageUpload
                  value={post.image || ""}
                  onChange={(url, result) => handleImageUpload(idx, url, result)}
                  folder="site"
                  label="Square Tile Image"
                  aspectRatio="square"
                  helperText="Recommended 1:1 square photo"
                />

                <div className="grid gap-4 content-start">
                  <div className="space-y-1.5">
                    <Label htmlFor={`lookbook-post-url-${idx}`}>Instagram Post / Profile URL</Label>
                    <Input
                      id={`lookbook-post-url-${idx}`}
                      value={post.postUrl || ""}
                      onChange={(e) => handleFieldChange(idx, "postUrl", e.target.value)}
                      placeholder="https://www.instagram.com/p/..."
                      maxLength={300}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`lookbook-alt-${idx}`}>Caption / Accessible Description</Label>
                    <Input
                      id={`lookbook-alt-${idx}`}
                      value={post.alt || ""}
                      onChange={(e) => handleFieldChange(idx, "alt", e.target.value)}
                      placeholder="e.g. Vintage Nike Runner styled in Lahore"
                      maxLength={160}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
