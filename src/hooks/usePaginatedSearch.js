"use client";

import * as React from "react";

/**
 * Shared debounced search + pagination state hook for admin directory tables.
 */
export function usePaginatedSearch({
  delay = 300,
  initialSearch = "",
  initialPage = 1,
  resetPageOnSearch = true,
} = {}) {
  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [page, setPage] = React.useState(initialPage);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      if (resetPageOnSearch) setPage(1);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [search, delay, resetPageOnSearch]);

  const resetSearch = React.useCallback(() => {
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }, []);

  return { search, setSearch, debouncedSearch, page, setPage, resetSearch };
}

export default usePaginatedSearch;
