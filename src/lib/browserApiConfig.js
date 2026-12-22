import {
  PRIMARY_BACKEND_API_URL,
  getBrowserApiBaseUrl,
  sanitizeApiBaseUrl as baseSanitizeApiBaseUrl,
} from "./apiUrlBase.js";

export { PRIMARY_BACKEND_API_URL, getBrowserApiBaseUrl };

export function sanitizeApiBaseUrl(rawUrl, fallback = PRIMARY_BACKEND_API_URL) {
  return baseSanitizeApiBaseUrl(rawUrl, fallback, { allowRelative: true });
}

export function getServerApiBaseUrl() {
  return getBrowserApiBaseUrl();
}
