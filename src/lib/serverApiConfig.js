export const PRIMARY_BACKEND_API_URL = "https://backend.thriftshoewear.com/api/v1";
export const FALLBACK_BACKEND_API_URL = "https://thriftshoewear-backend.vercel.app/api/v1";

export function sanitizeApiBaseUrl(rawUrl, fallback = PRIMARY_BACKEND_API_URL) {
  const cleaned = String(rawUrl || "")
    .trim()
    .replace(/^[("'[\s]+/, "")
    .replace(/[)\]"',;\s/]+$/, "");
  if (!cleaned) return fallback;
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

export function getServerApiBaseUrl() {
  const configured =
    (typeof globalThis !== "undefined" && globalThis.process?.env?.BACKEND_API_URL) ||
    PRIMARY_BACKEND_API_URL;
  return sanitizeApiBaseUrl(configured, PRIMARY_BACKEND_API_URL);
}
