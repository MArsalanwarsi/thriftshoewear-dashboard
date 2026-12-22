export const PRIMARY_BACKEND_API_URL = "https://backend.thriftshoewear.com/api/v1";

export const isLoopbackHostname = (hostname = "") =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";

export function sanitizeApiBaseUrl(
  rawUrl,
  fallback = PRIMARY_BACKEND_API_URL,
  { allowRelative = false } = {},
) {
  const cleaned = String(rawUrl || "")
    .trim()
    .replace(/^[("'[\s]+/, "")
    .replace(/[)\]"',;\s/]+$/, "");
  if (!cleaned) return fallback;
  if (allowRelative && cleaned.startsWith("/") && !cleaned.startsWith("//")) {
    return cleaned.replace(/\/+$/, "") || "/api/v1";
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return fallback;
    }
    parsed.pathname = parsed.pathname.replace(/[)\]"',;\s]+/g, "").replace(/\/+$/, "");
    if (!parsed.pathname || parsed.pathname === "/") {
      parsed.pathname = "/api/v1";
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export function getBrowserApiBaseUrl() {
  const configured =
    typeof globalThis !== "undefined" ? globalThis.process?.env?.NEXT_PUBLIC_API_URL : "";
  if (configured) {
    return sanitizeApiBaseUrl(configured, PRIMARY_BACKEND_API_URL, { allowRelative: true });
  }
  if (
    typeof window !== "undefined" &&
    window.location?.origin &&
    isLoopbackHostname(window.location.hostname)
  ) {
    return `${window.location.origin}/api/v1`;
  }
  return PRIMARY_BACKEND_API_URL;
}
