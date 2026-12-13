export const PRIMARY_BACKEND_API_URL = "/api/v1";
export const FALLBACK_BACKEND_API_URL = "/api/v1";

export function sanitizeApiBaseUrl(rawUrl, fallback = "/api/v1") {
  const cleaned = String(rawUrl || "").trim();
  if (!cleaned) return fallback;
  if (cleaned.startsWith("/")) {
    return cleaned.replace(/\/+$/, "") || "/api/v1";
  }
  return fallback;
}

export function getServerApiBaseUrl() {
  return "/api/v1";
}
