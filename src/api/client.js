import axios from "axios";
import { purgeAdminRuntimeCaches } from "../lib/cachePurge.js";
import {
  sanitizeApiBaseUrl,
  getBrowserApiBaseUrl,
  getServerApiBaseUrl,
} from "../lib/serverApiConfig.js";

// shortcut: 25s accommodates Render Free cold starts; lower to 10s once upgraded to always-on
const DEFAULT_REQUEST_TIMEOUT_MS = 25_000;
const RETRYABLE_GET_STATUSES = new Set([502, 503, 504]);
const GET_RETRY_DELAYS_MS = [1500, 3000];

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGetError(error, config) {
  if (!config || config.noRetry || config.signal?.aborted) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const method = String(config._upperMethod || config.method || "GET").toUpperCase();
  if (method !== "GET") return false;
  if (axios.isCancel(error) || error?.name === "AbortError" || error?.name === "CanceledError") {
    return false;
  }
  const status = error?.response?.status ?? error?.status ?? 0;
  return status === 0 || RETRYABLE_GET_STATUSES.has(status);
}

import { encodeSegment } from "../lib/url.js";
export { sanitizeApiBaseUrl, encodeSegment };

export const API_BASE_URL = getServerApiBaseUrl();

export function getClientApiBaseUrl() {
  if (typeof window !== "undefined") {
    return getBrowserApiBaseUrl();
  }
  return getServerApiBaseUrl();
}

const AUTH_CHANNEL_NAME = "tsw-dashboard-auth";
let inMemoryCsrfToken = "";

export function setInMemoryCsrfToken(token) {
  inMemoryCsrfToken = typeof token === "string" ? token : "";
}

export function readCookieValue(name) {
  if (typeof document === "undefined" || !document.cookie) return "";
  const target = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length));
      } catch {
        return trimmed.slice(target.length);
      }
    }
  }
  return "";
}

export function getActiveCsrfToken() {
  return inMemoryCsrfToken || readCookieValue("tsw_csrf") || "";
}

export function purgeLegacyAuthStorage() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.removeItem("dashboardToken");
    window.localStorage?.removeItem("dashboardUser");
    window.sessionStorage?.removeItem("dashboardToken");
    window.sessionStorage?.removeItem("dashboardUser");
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function broadcastAuthEvent(type) {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    channel.postMessage({ type });
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
}

function cleanQueryParams(params) {
  if (!params || typeof params !== "object") return undefined;
  const cleaned = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    cleaned[key] = Array.isArray(value) ? value : String(value);
  }
  return cleaned;
}

function buildDedupeUrl(baseURL = "", url = "", params) {
  const base = String(baseURL).replace(/\/+$/, "");
  const suffix = url ? (url.startsWith("/") ? url : `/${url}`) : "";
  const qs = params ? new URLSearchParams(params).toString() : "";
  return `${base}${suffix}${qs ? `?${qs}` : ""}`;
}

function createOfflineError() {
  const offlineErr = new Error(
    "You are offline. Cached views remain browsable, while changes are paused until connection returns.",
  );
  offlineErr.status = 503;
  offlineErr.code = "OFFLINE_MUTATION_BLOCKED";
  return offlineErr;
}

function normalizeAxiosError(error, fullPath, upperMethod) {
  if (error?.code === "OFFLINE_MUTATION_BLOCKED") {
    return error;
  }
  if (axios.isCancel(error) || error?.name === "AbortError" || error?.name === "CanceledError") {
    const cancelErr = new Error("Request aborted");
    cancelErr.name = "AbortError";
    cancelErr.code = error?.code || "ERR_CANCELED";
    return cancelErr;
  }

  const status = error?.response?.status ?? error?.status ?? 0;
  const rawData = error?.response?.data;
  const payload =
    rawData && typeof rawData === "object" ? rawData : rawData ? { message: String(rawData) } : {};

  if (status === 401 && typeof window !== "undefined") {
    purgeLegacyAuthStorage();
    inMemoryCsrfToken = "";
    const currentPath = window.location?.pathname || "";
    const isAuthPage = /^\/(login|register|forgot-password|reset-password|verify-email)(\/|$)/.test(
      currentPath,
    );
    const shouldRedirect =
      !isAuthPage &&
      !fullPath.startsWith("/auth/login") &&
      fullPath !== "/auth/me" &&
      !fullPath.startsWith("/logs/client");
    const purgePromise = purgeAdminRuntimeCaches();
    if (shouldRedirect) {
      purgePromise.finally(() => {
        window.location.href = "/login";
      });
    }
  }

  const message =
    payload.message ||
    (status ? `Request failed with ${status}` : error?.message || "Network request failed");

  const err = new Error(message);
  err.status = status;
  err.details = payload.details || null;
  err.payload = payload;
  if (payload.code || error?.code) err.code = payload.code || error.code;
  if (Array.isArray(payload.usages)) err.usages = payload.usages;

  if (typeof window !== "undefined" && !fullPath.startsWith("/logs") && status >= 500) {
    import("../lib/telemetry.js")
      .then(({ reportClientTelemetry }) => {
        reportClientTelemetry({
          source: "dashboard",
          category: "error",
          level: "error",
          action: `DASHBOARD_API_${upperMethod}_${fullPath.split("?")[0]}`,
          statusCode: status,
          message: err.message,
        });
      })
      .catch(() => {});
  }

  return err;
}

/**
 * Create a domain-scoped Axios client wired to .env API_BASE_URL (SSR/Node)
 * and Next.js /api/v1 BFF proxy (browser) with HttpOnly credentials & CSRF headers.
 */
export function createApiClient(
  resourcePrefix = "",
  { useXhr = false, timeout = DEFAULT_REQUEST_TIMEOUT_MS } = {},
) {
  const cleanPrefix = resourcePrefix ? `/${String(resourcePrefix).replace(/^\/+|\/+$/g, "")}` : "";

  const instance = axios.create({
    baseURL: `${API_BASE_URL}${cleanPrefix}`,
    withCredentials: true,
    timeout,
    adapter: useXhr ? "xhr" : "fetch",
    headers: {
      Accept: "application/json",
    },
  });

  instance.interceptors.request.use((config) => {
    const nextConfig = { ...config };
    const method = String(nextConfig.method || "GET").toUpperCase();
    const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);

    if (isMutation && typeof navigator !== "undefined" && navigator.onLine === false) {
      return Promise.reject(createOfflineError());
    }

    const reqUrl = String(nextConfig.url || "");
    const suffix = reqUrl && !reqUrl.startsWith("/") ? `/${reqUrl}` : reqUrl;
    const fullPath = `${cleanPrefix}${suffix}` || "/";

    nextConfig.baseURL = `${getClientApiBaseUrl()}${cleanPrefix}`;
    nextConfig.url = suffix;
    nextConfig.withCredentials = true;

    if (nextConfig.params) {
      nextConfig.params = cleanQueryParams(nextConfig.params);
    }

    const headers = nextConfig.headers || {};
    if (fullPath.startsWith("/auth/")) {
      headers["X-Auth-Transport"] = "cookie";
    }

    if (nextConfig.token && nextConfig.token !== "cookie-session") {
      headers.Authorization = `Bearer ${nextConfig.token}`;
    }

    const isFormData = typeof FormData !== "undefined" && nextConfig.data instanceof FormData;
    if (nextConfig.data !== undefined && !isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    if (isMutation) {
      const csrf = getActiveCsrfToken();
      if (csrf) {
        headers["X-CSRF-Token"] = csrf;
      }
    }

    nextConfig.headers = headers;
    nextConfig._fullApiPath = fullPath;
    nextConfig._upperMethod = method;
    return nextConfig;
  });

  instance.interceptors.response.use(
    (response) => {
      const payload =
        response?.data && typeof response.data === "object"
          ? response.data
          : response?.data
            ? { message: String(response.data) }
            : {};
      if (payload?.data?.csrfToken) {
        setInMemoryCsrfToken(payload.data.csrfToken);
      }
      return payload;
    },
    async (error) => {
      const cfg = error?.config;
      const retryCount = Number(cfg?._retryCount || 0);
      if (isRetryableGetError(error, cfg) && retryCount < GET_RETRY_DELAYS_MS.length) {
        cfg._retryCount = retryCount + 1;
        const delayMs = cfg._retryDelayMs ?? GET_RETRY_DELAYS_MS[retryCount];
        await waitMs(delayMs);
        if (!cfg.signal?.aborted) {
          return instance.request(cfg);
        }
      }
      const fullPath = cfg?._fullApiPath || cleanPrefix || "/";
      const upperMethod = cfg?._upperMethod || String(cfg?.method || "GET").toUpperCase();
      return Promise.reject(normalizeAxiosError(error, fullPath, upperMethod));
    },
  );

  return instance;
}

const inFlightGetRequests = new Map();

export function dedupedGet(client, path = "", config = {}) {
  const { noDedupe, ...axiosConfig } = config;
  if (noDedupe || axiosConfig.signal) {
    return client.get(path, axiosConfig);
  }
  const cleanParams = cleanQueryParams(axiosConfig.params);
  const key = buildDedupeUrl(client.defaults?.baseURL || getClientApiBaseUrl(), path, cleanParams);
  if (inFlightGetRequests.has(key)) {
    return inFlightGetRequests.get(key);
  }
  const promise = client.get(path, { ...axiosConfig, params: cleanParams }).finally(() => {
    inFlightGetRequests.delete(key);
  });
  inFlightGetRequests.set(key, promise);
  return promise;
}

export const rootClient = createApiClient("");

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    data,
    token,
    params,
    headers,
    timeoutMs,
    timeout,
    signal,
    noDedupe,
    noRetry,
    _retryDelayMs,
    fetchOptions,
  } = options;
  const upperMethod = String(method).toUpperCase();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const config = {
    params,
    headers,
    token,
    signal,
    noRetry,
    _retryDelayMs,
    fetchOptions,
    timeout: timeout ?? timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
  };

  if (upperMethod === "GET") {
    return dedupedGet(rootClient, normalizedPath, { ...config, noDedupe });
  }

  return rootClient.request({
    ...config,
    url: normalizedPath,
    method: upperMethod,
    data: data !== undefined ? data : body,
  });
}

export default rootClient;
