import {
  PRIMARY_BACKEND_API_URL,
  getBrowserApiBaseUrl,
  sanitizeApiBaseUrl as baseSanitizeApiBaseUrl,
} from "./apiUrlBase.js";

export { PRIMARY_BACKEND_API_URL, getBrowserApiBaseUrl };

export function sanitizeApiBaseUrl(rawUrl, fallback = PRIMARY_BACKEND_API_URL) {
  return baseSanitizeApiBaseUrl(rawUrl, fallback, { allowRelative: false });
}

export function getServerApiBaseUrl() {
  const configured =
    (typeof globalThis !== "undefined" && globalThis.process?.env?.BACKEND_API_URL) ||
    PRIMARY_BACKEND_API_URL;
  return sanitizeApiBaseUrl(configured, PRIMARY_BACKEND_API_URL);
}
