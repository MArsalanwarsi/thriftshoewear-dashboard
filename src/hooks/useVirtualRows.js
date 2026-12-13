"use client";

import { useCallback, useMemo, useState } from "react";

/**
 * Lightweight zero-dependency windowing hook for long tables/galleries (>= 40 items).
 * Renders only visible rows plus small overscan buffer while preserving total scroll height.
 */
export function useVirtualRows({
  items = [],
  rowHeight = 56,
  containerHeight = 520,
  overscan = 6,
  virtualizeAbove = 40,
} = {}) {
  const [scrollTop, setScrollTop] = useState(0);

  const totalCount = Array.isArray(items) ? items.length : 0;
  const isVirtualized = totalCount >= virtualizeAbove;

  const onScroll = useCallback((event) => {
    setScrollTop(event.currentTarget?.scrollTop || 0);
  }, []);

  return useMemo(() => {
    if (!isVirtualized) {
      return {
        isVirtualized: false,
        visibleItems: items,
        startIndex: 0,
        paddingTop: 0,
        paddingBottom: 0,
        containerProps: {},
      };
    }

    const visibleCount = Math.ceil(containerHeight / rowHeight);
    const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const endIndex = Math.min(totalCount, startIndex + visibleCount + overscan * 2);

    return {
      isVirtualized: true,
      visibleItems: items.slice(startIndex, endIndex),
      startIndex,
      paddingTop: startIndex * rowHeight,
      paddingBottom: Math.max(0, (totalCount - endIndex) * rowHeight),
      containerProps: {
        onScroll,
        style: { maxHeight: `${containerHeight}px`, overflowY: "auto" },
      },
    };
  }, [isVirtualized, items, totalCount, scrollTop, containerHeight, rowHeight, overscan, onScroll]);
}

export default useVirtualRows;
