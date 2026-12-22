"use client";

import * as React from "react";
import Image from "next/image";
import { sanitizeSafeUrl } from "@/lib/url";

export function SafeImage({
  src,
  alt = "Product image",
  width = 64,
  height = 64,
  className = "",
  sizes = "(max-width: 768px) 64px, 64px",
  priority = false,
  ...props
}) {
  const resolvedSrc = typeof src === "string" ? src : src?.url || src?.src || "";
  if (!resolvedSrc) return null;

  const isLocalData = resolvedSrc.startsWith("data:") || resolvedSrc.startsWith("blob:");
  if (isLocalData) {
    if (
      resolvedSrc.startsWith("data:") &&
      !/^data:image\/(?:png|jpe?g|webp|gif|avif);/i.test(resolvedSrc)
    ) {
      return null;
    }
    return (
      <Image
        src={resolvedSrc}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        className={className}
        {...props}
      />
    );
  }

  const safeSrc = sanitizeSafeUrl(resolvedSrc, { allowRelative: true });
  if (!safeSrc) return null;

  return (
    <Image
      src={safeSrc}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      className={className}
      {...props}
    />
  );
}

export default SafeImage;
