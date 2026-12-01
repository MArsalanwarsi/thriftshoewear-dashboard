export const PRIMARY_API_BASE_URL = "https://backend.thriftshoewear.com/api/v1"
export const FALLBACK_API_BASE_URL = "https://thriftshoewear-backend.vercel.app/api/v1"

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

const AUTH_CHANNEL_NAME = "tsw-dashboard-auth"
let inMemoryCsrfToken = ""

const appendQuery = (url, params = {}) => {
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return
    url.searchParams.set(key, value)
  })
}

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

/**
 * Remove any legacy auth tokens or PII left in browser storage from older releases.
 */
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

const inFlightGetRequests = new Map()
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, token, params, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS } = options
  const upperMethod = String(method).toUpperCase()
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(upperMethod)

  if (
    isMutation &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    const offlineErr = new Error(
      "You are offline. Cached views remain browsable, while changes are paused until connection returns."
    )
    offlineErr.status = 503
    offlineErr.code = "OFFLINE_MUTATION_BLOCKED"
    throw offlineErr
  }

  const url = new URL(`${getClientApiBaseUrl()}${path}`)
  appendQuery(url, params)

  const dedupeKey = !isMutation && !options.noDedupe ? `${upperMethod}:${url.toString()}` : ""
  if (dedupeKey && inFlightGetRequests.has(dedupeKey)) {
    return inFlightGetRequests.get(dedupeKey)
  }

  const execute = async () => {
    const headers = {
      Accept: "application/json",
    }

    if (path.startsWith("/auth/")) {
      headers["X-Auth-Transport"] = "cookie"
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json"
    }
    if (token && token !== "cookie-session") {
      headers.Authorization = `Bearer ${token}`
    }
    if (isMutation) {
      const csrf = getActiveCsrfToken()
      if (csrf) {
        headers["X-CSRF-Token"] = csrf
      }
    }

    const timeoutSignal =
      !options.signal && typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(timeoutMs)
        : options.signal

    const response = await fetch(url, {
      method: upperMethod,
      headers,
      credentials: "include",
      signal: timeoutSignal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    const text = await response.text()
    let payload = {}
    if (text) {
      try {
        payload = JSON.parse(text)
      } catch {
        payload = { message: response.ok ? text : response.statusText || "Unexpected server response" }
      }
    }

    if (payload?.data?.csrfToken) {
      setInMemoryCsrfToken(payload.data.csrfToken)
    }

    if (!response.ok) {
      if (response.status === 401 && typeof window !== "undefined") {
        purgeLegacyAuthStorage()
        inMemoryCsrfToken = ""
        if (
          window.location.pathname !== "/login" &&
          !path.startsWith("/auth/login") &&
          path !== "/auth/me"
        ) {
          window.location.href = "/login"
        }
      }
      const err = new Error(payload.message || `Request failed with ${response.status}`)
      err.status = response.status
      err.details = payload.details || null
      if (typeof window !== "undefined" && !path.startsWith("/logs") && response.status >= 500) {
        import("./telemetry.js")
          .then(({ reportClientTelemetry }) => {
            reportClientTelemetry({
              source: "dashboard",
              category: "error",
              level: "error",
              action: `DASHBOARD_API_${upperMethod}_${path.split("?")[0]}`,
              statusCode: response.status,
              message: err.message,
            })
          })
          .catch(() => {})
      }
      throw err
    }

    return payload
  }

  const promise = execute().finally(() => {
    if (dedupeKey) inFlightGetRequests.delete(dedupeKey)
  })

  if (dedupeKey) {
    inFlightGetRequests.set(dedupeKey, promise)
  }

  return promise
}
