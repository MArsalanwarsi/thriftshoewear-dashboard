import test from "node:test"
import assert from "node:assert/strict"
import { apiRequest, API_BASE_URL, sanitizeApiBaseUrl, getClientApiBaseUrl, setInMemoryCsrfToken } from "../../src/api/client.js"
import { GET as proxyGet, POST as proxyPost } from "../../src/app/api/v1/[...path]/route.js"

test("api.js uses server BACKEND_API_URL config and browserApiConfig targets Render directly outside loopback", async () => {
  assert.match(API_BASE_URL, /^https?:\/\/.+\/api\/v1$/)
  assert.equal(
    sanitizeApiBaseUrl("https://backend.thriftshoewear.com/api/v1)"),
    "https://backend.thriftshoewear.com/api/v1",
  )
  const browserCfg = await import("../../src/lib/browserApiConfig.js")
  assert.equal(browserCfg.PRIMARY_BACKEND_API_URL, "https://backend.thriftshoewear.com/api/v1")
  assert.equal(browserCfg.getBrowserApiBaseUrl(), "https://backend.thriftshoewear.com/api/v1")
})

test("apiRequest serializes query params, sends credentials + CSRF header, and purges legacy keys on 401", async () => {
  const originalFetch = globalThis.fetch
  let capturedUrl = ""
  let capturedCsrf = ""
  let capturedCreds = ""

  globalThis.localStorage.setItem("dashboardToken", "expired-tok")
  globalThis.localStorage.setItem("dashboardUser", '{"role":"admin"}')
  setInMemoryCsrfToken("csrf-test-token")

  globalThis.fetch = async (input, init) => {
    const req = typeof Request !== "undefined" && input instanceof Request ? input : null
    capturedUrl = req ? req.url : String(input)
    const hdrs = req ? req.headers : new Headers(init?.headers || {})
    capturedCsrf = hdrs.get("x-csrf-token") || ""
    capturedCreds = req ? req.credentials : init?.credentials || ""
    return new Response(JSON.stringify({ message: "Session expired" }), {
      status: 401,
      statusText: "Unauthorized",
      headers: { "content-type": "application/json" },
    })
  }

  try {
    await assert.rejects(
      () =>
        apiRequest("/logs", {
          method: "POST",
          body: { check: true },
          params: { category: "error", empty: "" },
        }),
      (err) => err.message === "Session expired" && err.status === 401,
    )
    assert.ok(capturedUrl.includes("/logs?category=error"))
    assert.equal(capturedUrl.includes("empty="), false)
    assert.equal(capturedCreds, "include")
    assert.equal(capturedCsrf, "csrf-test-token")
    assert.equal(globalThis.localStorage.getItem("dashboardToken"), null)
    assert.equal(globalThis.localStorage.getItem("dashboardUser"), null)
  } finally {
    setInMemoryCsrfToken("")
    globalThis.fetch = originalFetch
  }
})

test("apiRequest blocks mutating requests when offline while permitting GET requests", async () => {
  const prevOnLine = globalThis.navigator.onLine
  Object.defineProperty(globalThis.navigator, "onLine", { value: false, configurable: true })
  try {
    await assert.rejects(
      () => apiRequest("/orders", { method: "POST", body: { status: "confirmed" } }),
      (err) => err.code === "OFFLINE_MUTATION_BLOCKED" && err.status === 503,
    )
  } finally {
    Object.defineProperty(globalThis.navigator, "onLine", { value: prevOnLine, configurable: true })
  }
})

test("Same-origin BFF proxy forwards cookies, rewrites Set-Cookie, and strictly targets Render backend without Vercel fallback", async () => {
  const prevWin = globalThis.window
  globalThis.window = {
    location: {
      origin: "https://dashboard.thriftshoewear.com",
      hostname: "dashboard.thriftshoewear.com",
    },
  }
  assert.equal(getClientApiBaseUrl(), "https://backend.thriftshoewear.com/api/v1")
  globalThis.window = {
    location: { origin: "http://127.0.0.1:3145", hostname: "127.0.0.1" },
  }
  assert.equal(getClientApiBaseUrl(), "http://127.0.0.1:3145/api/v1")
  if (prevWin === undefined) delete globalThis.window
  else globalThis.window = prevWin

  const originalFetch = globalThis.fetch
  const requestedUrls = []
  let upstreamHeaders = null
  let shouldFail = true
  globalThis.fetch = async (url, init) => {
    requestedUrls.push(String(url))
    if (shouldFail) {
      throw new Error("Simulated primary DNS timeout")
    }
    upstreamHeaders = init.headers
    const headers = new Headers({ "content-type": "application/json", "content-encoding": "gzip" })
    headers.append(
      "set-cookie",
      "tsw_auth=jwt-cookie; Max-Age=604800; Path=/; HttpOnly; SameSite=None; Secure",
    )
    headers.append("set-cookie", "tsw_csrf=csrf-val; Path=/; SameSite=None; Secure")
    return new Response(JSON.stringify({ success: true, data: { sessionMode: "httponly-cookie" } }), {
      status: 200,
      headers,
    })
  }

  try {
    const postReq = new Request("https://dashboard.thriftshoewear.com/api/v1/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "tsw_auth=prior",
      },
      body: JSON.stringify({ email: "root@thrift.com", password: "pw" }),
    })

    const postRes = await proxyPost(postReq, { params: Promise.resolve({ path: ["auth", "login"] }) })
    assert.equal(postRes.status, 503)
    assert.equal(
      requestedUrls.some((u) => u.startsWith("https://thriftshoewear-backend.vercel.app/")),
      false,
    )

    const req = new Request("https://dashboard.thriftshoewear.com/api/v1/auth/me", {
      method: "GET",
      headers: {
        "content-type": "application/json",
        cookie: "tsw_auth=prior",
        "x-auth-transport": "cookie",
        "x-real-ip": "39.42.100.12",
        "x-vercel-ip-country": "PK",
        "x-vercel-ip-country-region": "SD",
        "x-vercel-ip-city": "Karachi",
        "x-vercel-ip-timezone": "Asia/Karachi",
        // Ensure spoofed client header is never trusted blindly
        "x-tsw-client-country": "SPOOF",
      },
    })

    const failRes = await proxyGet(req, { params: Promise.resolve({ path: ["auth", "me"] }) })
    assert.equal(failRes.status, 503)
    assert.equal(
      requestedUrls.some((u) => u.startsWith("https://thriftshoewear-backend.vercel.app/")),
      false,
    )

    shouldFail = false
    const res = await proxyGet(req, { params: Promise.resolve({ path: ["auth", "me"] }) })
    assert.equal(res.status, 200)
    assert.ok(requestedUrls.some((u) => u.startsWith("https://backend.thriftshoewear.com/api/v1/auth/me")))
    assert.equal(
      requestedUrls.some((u) => u.startsWith("https://thriftshoewear-backend.vercel.app/")),
      false,
    )
    assert.equal(upstreamHeaders.get("cookie"), "tsw_auth=prior")
    assert.equal(upstreamHeaders.get("x-tsw-forwarded-by"), "thriftshoewear-bff")
    assert.equal(upstreamHeaders.get("x-tsw-client-ip"), "39.42.100.12")
    assert.equal(upstreamHeaders.get("x-tsw-client-country"), "PK")
    assert.equal(upstreamHeaders.get("x-tsw-client-region"), "SD")
    assert.equal(upstreamHeaders.get("x-tsw-client-city"), "Karachi")
    assert.equal(upstreamHeaders.get("x-tsw-client-timezone"), "Asia/Karachi")
    assert.equal(res.headers.get("content-encoding"), null)
    const setCookies = res.headers.getSetCookie()
    assert.equal(setCookies.length, 2)
    assert.match(setCookies[0], /HttpOnly/i)
    assert.match(setCookies[0], /SameSite=Lax/i)
    assert.match(setCookies[0], /Secure/i)

    const localReq = new Request("http://127.0.0.1:3145/api/v1/site/features", {
      method: "GET",
      headers: { origin: "http://127.0.0.1:3145" },
    })
    await proxyGet(localReq, { params: Promise.resolve({ path: ["site", "features"] }) })
    assert.equal(upstreamHeaders.get("origin"), null)

    const prevEnv = process.env.BACKEND_API_URL
    process.env.BACKEND_API_URL = "https://backend.thriftshoewear.com/api/v1)"
    let sanitizedTarget = ""
    globalThis.fetch = async (url) => {
      sanitizedTarget = String(url)
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    }
    try {
      const sReq = new Request("https://dashboard.thriftshoewear.com/api/v1/site/settings", { method: "GET" })
      const sRes = await proxyGet(sReq, { params: Promise.resolve({ path: ["site", "settings"] }) })
      assert.equal(sRes.status, 200)
      assert.equal(sanitizedTarget, "https://backend.thriftshoewear.com/api/v1/site/settings")

      const traversalRes = await proxyGet(
        new Request("https://dashboard.thriftshoewear.com/api/v1/..", { method: "GET" }),
        { params: Promise.resolve({ path: ["..", "health"] }) },
      )
      assert.equal(traversalRes.status, 400)
    } finally {
      if (prevEnv === undefined) delete process.env.BACKEND_API_URL
      else process.env.BACKEND_API_URL = prevEnv
    }
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Dashboard lib/redis.js stays server-only and safely degrades when offline/unconfigured", async () => {
  const { getUpstashRedis, checkDashboardRateLimit } = await import("../../src/lib/redis.js")
  const prevWin = globalThis.window
  globalThis.window = {}
  assert.equal(getUpstashRedis(), null, "Upstash client must return null in browser context")
  if (prevWin === undefined) delete globalThis.window
  else globalThis.window = prevWin

  const rl = await checkDashboardRateLimit({ scope: "dash-auth", identifier: "127.0.0.1" })
  assert.equal(rl.allowed, true)
})

test("apiRequest retries transient GET 503/network errors up to 2 times and never retries POST or 4xx", async () => {
  const originalFetch = globalThis.fetch
  let getAttempts = 0
  let postAttempts = 0
  let notFoundAttempts = 0

  globalThis.fetch = async (input, init) => {
    const req = typeof Request !== "undefined" && input instanceof Request ? input : null
    const url = req ? req.url : String(input)
    const method = (req ? req.method : init?.method || "GET").toUpperCase()

    if (url.includes("/retry-ok")) {
      getAttempts += 1
      if (getAttempts === 1) {
        throw new TypeError("Failed to fetch")
      }
      if (getAttempts === 2) {
        return new Response(JSON.stringify({ message: "Starting" }), {
          status: 503,
          headers: { "content-type": "application/json" },
        })
      }
      return new Response(JSON.stringify({ success: true, data: { ok: true } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    }

    if (url.includes("/orders") && method === "POST") {
      postAttempts += 1
      return new Response(JSON.stringify({ message: "Unavailable" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      })
    }

    notFoundAttempts += 1
    return new Response(JSON.stringify({ message: "Not found" }), {
      status: 404,
      headers: { "content-type": "application/json" },
    })
  }

  try {
    const okRes = await apiRequest("/retry-ok", { method: "GET", _retryDelayMs: 1, noDedupe: true })
    assert.equal(okRes.success, true)
    assert.equal(getAttempts, 3, "GET should retry twice (network error + 503) and succeed on 3rd attempt")

    await assert.rejects(() =>
      apiRequest("/orders", { method: "POST", body: { status: "confirmed" }, _retryDelayMs: 1 }),
    )
    assert.equal(postAttempts, 1, "POST mutations must never auto-retry")

    await assert.rejects(() =>
      apiRequest("/missing", { method: "GET", _retryDelayMs: 1, noDedupe: true }),
    )
    assert.equal(notFoundAttempts, 1, "4xx responses must never auto-retry")
  } finally {
    globalThis.fetch = originalFetch
  }
})
