"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "PATH"]);

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function measureElementShapes(rootEl) {
  if (!rootEl || typeof document === "undefined") return [];
  const rootRect = rootEl.getBoundingClientRect();
  if (!rootRect.width || !rootRect.height) return [];

  const shapes = [];
  const blockNodes = new Set(
    rootEl.querySelectorAll("img, video, button, input, select, textarea, [data-skullet-block]"),
  );

  for (const el of blockNodes) {
    if (el.closest("[data-skullet-ignore]")) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const cs = window.getComputedStyle(el);
    shapes.push({
      top: r.top - rootRect.top,
      left: r.left - rootRect.left,
      width: r.width,
      height: r.height,
      radius: cs.borderRadius || "4px",
    });
  }

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node;

  while ((node = walker.nextNode())) {
    if (!node.textContent || !node.textContent.trim()) continue;
    const parent = node.parentElement;
    if (!parent || SKIP_TAGS.has(parent.tagName)) continue;
    if (
      parent.closest("[data-skullet-ignore]") ||
      parent.closest("[data-skullet-block]") ||
      parent.closest("button")
    ) {
      continue;
    }
    const cs = window.getComputedStyle(parent);
    if (cs.display === "none" || cs.visibility === "hidden") continue;

    range.selectNodeContents(node);
    const rects = range.getClientRects();
    for (const r of rects) {
      if (r.width < 2 || r.height < 2) continue;
      shapes.push({
        top: r.top - rootRect.top,
        left: r.left - rootRect.left,
        width: r.width,
        height: r.height,
        radius: "4px",
      });
    }
  }

  return shapes;
}

/**
 * SmartSkeleton — Skullet-style automatic DOM measurement skeleton wrapper.
 */
export function SmartSkeleton({
  loading = false,
  data = null,
  sample = null,
  className = "",
  fallback = null,
  children,
}) {
  const sampleRef = useRef(null);
  const [shapes, setShapes] = useState([]);

  const showSkeleton = Boolean(loading || (!data && sample));

  useIsomorphicLayoutEffect(() => {
    if (!showSkeleton || !sampleRef.current) return undefined;

    const compute = () => {
      if (sampleRef.current) {
        setShapes(measureElementShapes(sampleRef.current));
      }
    };

    compute();

    let ro;
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(compute);
      ro.observe(sampleRef.current);
    }

    return () => ro?.disconnect();
  }, [showSkeleton]);

  if (!showSkeleton) {
    return typeof children === "function" ? children(data) : children;
  }

  const renderedSample =
    sample !== null && typeof children === "function" ? children(sample) : null;

  return (
    <div
      className={`skullet-root relative select-none ${className}`}
      aria-busy="true"
      aria-live="polite"
    >
      {renderedSample ? (
        <div ref={sampleRef} aria-hidden="true" className="invisible pointer-events-none">
          {renderedSample}
        </div>
      ) : (
        fallback
      )}

      {shapes.length > 0 ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {shapes.map((shape, idx) => (
            <span
              key={`${idx}-${Math.round(shape.top)}-${Math.round(shape.left)}`}
              className="skullet-shimmer absolute block bg-muted"
              style={{
                top: `${shape.top}px`,
                left: `${shape.left}px`,
                width: `${shape.width}px`,
                height: `${shape.height}px`,
                borderRadius: shape.radius,
              }}
            />
          ))}
        </div>
      ) : (
        renderedSample &&
        fallback && (
          <div aria-hidden="true" className="absolute inset-0">
            {fallback}
          </div>
        )
      )}
    </div>
  );
}

export default SmartSkeleton;
