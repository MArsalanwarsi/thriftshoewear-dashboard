import axios from "axios"

export const PRIMARY_API_BASE_URL = "https://backend.thriftshoewear.com/api/v1"
export const FALLBACK_API_BASE_URL = "https://thriftshoewear-backend.vercel.app/api/v1"
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000

export function sanitizeApiBaseUrl(rawUrl, fallback = PRIMARY_API_BASE_URL) {
  const cleaned = String(rawUrl || "")
    .trim()
    .replace(/^[("'[\s]+/, "")
    .replace(/[)\]"',;\s/]+$/, "")
  if (!cleaned) return fallback
  try {
    const parsed = new URL(cleaned)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return fallback
    }
    parsed.pathname = parsed.pathname.replace(/[)\]"',;\s]+/g, "").replace(/\/+$/, "")
    if (!parsed.pathname || parsed.pathname === "/") {
      parsed.pathname = "/api/v1"
    }
    return parsed.toString().replace(/\/+$/, "")
  } catch {
    return fallback
  }
}

export const API_BASE_URL = sanitizeApiBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL || PRIMARY_API_BASE_URL
)

export function getClientApiBaseUrl() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api/v1`
  }
  return API_BASE_URL
}

export const encodeSegment = (value) => encodeURIComponent(String(value ?? "").trim())

const AUTH_CHANNEL_NAME = "tsw-dashboard-auth"
let inMemoryCsrfToken = ""

export function setInMemoryCsrfToken(token) {
  inMemoryCsrfToken = typeof token === "string" ? token : ""
}

export function readCookieValue(name) {
  if (typeof document === "undefined" || !document.cookie) return ""
  const target = `${name}=`
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim()
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length))
      } catch {
        return trimmed.slice(target.length)
      }
    }
  }
  return ""
}

export function getActiveCsrfToken() {
  return readCookieValue("tsw_csrf") || inMemoryCsrfToken || ""
}

export function purgeLegacyAuthStorage() {
  if (typeof window === "undefined") return
  try {
    window.localStorage?.removeItem("dashboardToken")
    window.localStorage?.removeItem("dashboardUser")
    window.sessionStorage?.removeItem("dashboardToken")
    window.sessionStorage?.removeItem("dashboardUser")
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export function broadcastAuthEvent(type) {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return
  try {
    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME)
    channel.postMessage({ type })
    channel.close()
  } catch {
    // Ignore BroadcastChannel errors
  }
}

function cleanQueryParams(params) {
  if (!params || typeof params !== "object") return undefined
  const cleaned = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue
    cleaned[key] = Array.isArray(value) ? value : String(value)
  }
  return cleaned
}

function buildDedupeUrl(baseURL = "", url = "", params) {
  const base = String(baseURL).replace(/\/+$/, "")
  const suffix = url ? (url.startsWith("/") ? url : `/${url}`) : ""
  const qs = params ? new URLSearchParams(params).toString() : ""
  return `${base}${suffix}${qs ? `?${qs}` : ""}`
}

function createOfflineError() {
  const offlineErr = new Error(
    "You are offline. Cached views remain browsable, while changes are paused until connection returns."
  )
  offlineErr.status = 503
  offlineErr.code = "OFFLINE_MUTATION_BLOCKED"
  return offlineErr
}

function normalizeAxiosError(error, fullPath, upperMethod) {
  if (error?.code === "OFFLINE_MUTATION_BLOCKED") {
    return error
  }
  if (axios.isCancel(error) || error?.name === "AbortError" || error?.name === "CanceledError") {
    const cancelErr = new Error("Request aborted")
    cancelErr.name = "AbortError"
    cancelErr.code = error?.code || "ERR_CANCELED"
    return cancelErr
  }

  const status = error?.response?.status ?? error?.status ?? 0
  const rawData = error?.response?.data
  const payload =
    rawData && typeof rawData === "object"
      ? rawData
      : rawData
        ? { message: String(rawData) }
        : {}

  if (status === 401 && typeof window !== "undefined") {
    purgeLegacyAuthStorage()
    inMemoryCsrfToken = ""
    if (
      window.location?.pathname !== "/login" &&
      !fullPath.startsWith("/auth/login") &&
      fullPath !== "/auth/me"
    ) {
      window.location.href = "/login"
    }
  }

  const message =
    payload.message ||
    (status ? `Request failed with ${status}` : error?.message || "Network request failed")

  const err = new Error(message)
  err.status = status
  err.details = payload.details || null
  err.payload = payload
  if (payload.code || error?.code) err.code = payload.code || error.code
  if (Array.isArray(payload.usages)) err.usages = payload.usages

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
        })
      })
      .catch(() => {})
  }

  return err
}

/**
 * Create a domain-scoped Axios client wired to .env API_BASE_URL (SSR/Node)
 * and Next.js /api/v1 BFF proxy (browser) with HttpOnly credentials & CSRF headers.
 */
export function createApiClient(resourcePrefix = "", { useXhr = false, timeout = DEFAULT_REQUEST_TIMEOUT_MS } = {}) {
  const cleanPrefix = resourcePrefix
    ? `/${String(resourcePrefix).replace(/^\/+|\/+$/g, "")}`
    : ""

  const instance = axios.create({
    baseURL: `${API_BASE_URL}${cleanPrefix}`,
    withCredentials: true,
    timeout,
    adapter: useXhr ? "xhr" : "fetch",
    headers: {
      Accept: "application/json",
    },
  })

  instance.interceptors.request.use((config) => {
    const nextConfig = { ...config }
    const method = String(nextConfig.method || "GET").toUpperCase()
    const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method)

    if (
      isMutation &&
      typeof navigator !== "undefined" &&
      navigator.onLine === false
    ) {
      return Promise.reject(createOfflineError())
    }

    const reqUrl = String(nextConfig.url || "")
    const suffix = reqUrl && !reqUrl.startsWith("/") ? `/${reqUrl}` : reqUrl
    const fullPath = `${cleanPrefix}${suffix}` || "/"

    nextConfig.baseURL = `${getClientApiBaseUrl()}${cleanPrefix}`
    nextConfig.url = suffix
    nextConfig.withCredentials = true

    if (nextConfig.params) {
      nextConfig.params = cleanQueryParams(nextConfig.params)
    }

    const headers = nextConfig.headers || {}
    if (fullPath.startsWith("/auth/")) {
      headers["X-Auth-Transport"] = "cookie"
    }

    if (nextConfig.token && nextConfig.token !== "cookie-session") {
      headers.Authorization = `Bearer ${nextConfig.token}`
    }

    const isFormData = typeof FormData !== "undefined" && nextConfig.data instanceof FormData
    if (nextConfig.data !== undefined && !isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json"
    }

    if (isMutation) {
      const csrf = getActiveCsrfToken()
      if (csrf) {
        headers["X-CSRF-Token"] = csrf
      }
    }

    nextConfig.headers = headers
    nextConfig._fullApiPath = fullPath
    nextConfig._upperMethod = method
    return nextConfig
  })

  instance.interceptors.response.use(
    (response) => {
      const payload =
        response?.data && typeof response.data === "object"
          ? response.data
          : response?.data
            ? { message: String(response.data) }
            : {}
      if (payload?.data?.csrfToken) {
        setInMemoryCsrfToken(payload.data.csrfToken)
      }
      return payload
    },
    (error) => {
      const fullPath = error?.config?._fullApiPath || cleanPrefix || "/"
      const upperMethod =
        error?.config?._upperMethod || String(error?.config?.method || "GET").toUpperCase()
      return Promise.reject(normalizeAxiosError(error, fullPath, upperMethod))
    }
  )

  return instance
}

const inFlightGetRequests = new Map()

export function dedupedGet(client, path = "", config = {}) {
  const { noDedupe, ...axiosConfig } = config
  if (noDedupe || axiosConfig.signal) {
    return client.get(path, axiosConfig)
  }
  const cleanParams = cleanQueryParams(axiosConfig.params)
  const key = buildDedupeUrl(client.defaults?.baseURL || getClientApiBaseUrl(), path, cleanParams)
  if (inFlightGetRequests.has(key)) {
    return inFlightGetRequests.get(key)
  }
  const promise = client
    .get(path, { ...axiosConfig, params: cleanParams })
    .finally(() => {
      inFlightGetRequests.delete(key)
    })
  inFlightGetRequests.set(key, promise)
  return promise
}

export const rootClient = createApiClient("")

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
    fetchOptions,
  } = options
  const upperMethod = String(method).toUpperCase()
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  const config = {
    params,
    headers,
    token,
    signal,
    fetchOptions,
    timeout: timeout ?? timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
  }

  if (upperMethod === "GET") {
    return dedupedGet(rootClient, normalizedPath, { ...config, noDedupe })
  }

  return rootClient.request({
    ...config,
    url: normalizedPath,
    method: upperMethod,
    data: data !== undefined ? data : body,
  })
}

export default rootClient
