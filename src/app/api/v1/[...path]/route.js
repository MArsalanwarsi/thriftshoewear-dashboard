import { bumpCacheVersions, checkDashboardRateLimit } from "@/lib/redis";
import {
  buildSafeTelemetryHeaders,
  filterForwardedCookies,
  readBoundedRequestBody,
  signProxyAuthHeaders,
} from "@/lib/bffProxyHelpers";
import {
  PRIMARY_BACKEND_API_URL,
  FALLBACK_BACKEND_API_URL,
  sanitizeApiBaseUrl,
} from "@/lib/serverApiConfig";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "content-encoding",
]);

const FORWARD_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "cookie",
  "x-csrf-token",
  "x-auth-transport",
  "x-request-id",
  "user-agent",
  "sec-fetch-site",
  "referer",
];

const isLoopbackOrigin = (origin) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(String(origin || "").trim());

function resolveBackendBaseUrl(requestOrigin) {
  const configured = process.env.BACKEND_API_URL || PRIMARY_BACKEND_API_URL;

  const normalized = sanitizeApiBaseUrl(configured, PRIMARY_BACKEND_API_URL);
  if (requestOrigin && normalized.startsWith(`${requestOrigin}/`)) {
    return PRIMARY_BACKEND_API_URL;
  }
  return normalized;
}

function rewriteSetCookieForFirstParty(rawCookie, isHttps) {
  const parts = String(rawCookie)
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return "";
  const nameValue = parts[0];
  const attrs = [];

  for (const attr of parts.slice(1)) {
    const lower = attr.toLowerCase();
    if (lower.startsWith("domain=")) continue;
    if (lower.startsWith("samesite=")) continue;
    if (lower === "secure" && !isHttps) continue;
    attrs.push(attr);
  }

  attrs.push("SameSite=Lax");
  if (!attrs.some((a) => a.toLowerCase().startsWith("path="))) {
    attrs.push("Path=/");
  }
  if (isHttps && !attrs.some((a) => a.toLowerCase() === "secure")) {
    attrs.push("Secure");
  }

  return [nameValue, ...attrs].join("; ");
}

async function handleProxy(req, context) {
  const params = await context.params;
  const segments = Array.isArray(params?.path) ? params.path : [];
  if (segments.some((s) => s === "." || s === ".." || /[\\/\0]/.test(String(s || "")))) {
    return new Response(JSON.stringify({ success: false, message: "Invalid API path segment" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  const encodedPath = segments.map((s) => encodeURIComponent(s)).join("/");
  const encodedPathLower = encodedPath.toLowerCase();

  const incomingUrl = new URL(req.url);
  const isHttps =
    incomingUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  const backendBase = resolveBackendBaseUrl(incomingUrl.origin);
  const targetUrl = `${backendBase}/${encodedPath}${incomingUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const val = req.headers.get(name);
    if (!val) continue;
    if (name === "cookie") {
      const filtered = filterForwardedCookies(val);
      if (filtered) headers.set(name, filtered);
      continue;
    }
    headers.set(name, val);
  }
  buildSafeTelemetryHeaders(req.headers, headers);

  const proxyPath = `/api/v1/${encodedPath}`;
  const proxyAuthHeaders = signProxyAuthHeaders({ method: req.method, path: proxyPath });
  for (const [k, v] of Object.entries(proxyAuthHeaders)) {
    headers.set(k, v);
  }

  const upperMethod = req.method.toUpperCase();
  const clientIp = headers.get("x-tsw-client-ip") || "anonymous";
  const rateRule =
    (upperMethod === "POST" &&
      (encodedPathLower === "auth/login" ||
        encodedPathLower === "auth/dashboard-register" ||
        encodedPathLower === "auth/forgot-password")) ||
    ((upperMethod === "POST" || upperMethod === "PATCH") &&
      encodedPathLower.startsWith("auth/reset-password"))
      ? {
          scope: "dash-auth",
          limit: 20,
          windowSeconds: 600,
          msg: "Too many authentication requests. Please wait before trying again.",
        }
      : encodedPathLower.startsWith("auth/verify-email")
        ? {
            scope: "dash-verify-email",
            limit: 20,
            windowSeconds: 600,
            msg: "Too many verification attempts. Please wait before trying again.",
          }
        : encodedPathLower === "site/features" && upperMethod !== "GET"
          ? {
              scope: "dash-features",
              limit: 15,
              windowSeconds: 600,
              msg: "Too many feature control updates. Please wait.",
            }
          : encodedPathLower.startsWith("logs") && upperMethod === "DELETE"
            ? {
                scope: "dash-logs-del",
                limit: 20,
                windowSeconds: 600,
                msg: "Too many log deletion requests. Please wait.",
              }
            : encodedPathLower === "logs/client" && upperMethod === "POST"
              ? {
                  scope: "dash-client-log",
                  limit: 30,
                  windowSeconds: 600,
                  msg: "Too many client log submissions.",
                }
              : null;

  if (rateRule) {
    const rl = await checkDashboardRateLimit({
      scope: rateRule.scope,
      identifier: clientIp,
      limit: rateRule.limit,
      windowSeconds: rateRule.windowSeconds,
    });
    if (!rl.allowed) {
      const retryAfter = Math.max(1, Math.ceil((rl.reset - Date.now()) / 1000));
      return new Response(
        JSON.stringify({
          success: false,
          message: rateRule.msg,
          retryAfterSeconds: retryAfter,
        }),
        {
          status: 429,
          headers: {
            "content-type": "application/json",
            "Cache-Control": "private, no-store",
            "Retry-After": String(retryAfter),
            "X-RateLimit-Limit": String(rl.limit),
            "X-RateLimit-Remaining": String(rl.remaining),
          },
        },
      );
    }
  }

  // Forward the browser's actual Origin header when present (stripping same-origin loopback); never synthesize one when absent.
  const requestOrigin = req.headers.get("origin");
  if (requestOrigin && !(isLoopbackOrigin(requestOrigin) && requestOrigin === incomingUrl.origin)) {
    headers.set("origin", requestOrigin);
  }

  let body;
  if (!["GET", "HEAD"].includes(upperMethod)) {
    const bounded = await readBoundedRequestBody(req);
    if (bounded.tooLarge) {
      return new Response(
        JSON.stringify({ success: false, message: "Request body exceeds maximum allowed size" }),
        {
          status: 413,
          headers: { "content-type": "application/json", "Cache-Control": "private, no-store" },
        },
      );
    }
    body = bounded.body;
  }

  let upstream;
  const getTimeoutSignal = () =>
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(8000)
      : undefined;
  const isSafeRead = ["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
  try {
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      redirect: "manual",
      signal: getTimeoutSignal(),
    });
    if (isSafeRead && upstream.status >= 502 && backendBase === PRIMARY_BACKEND_API_URL) {
      const fallbackUrl = `${FALLBACK_BACKEND_API_URL}/${encodedPath}${incomingUrl.search}`;
      const fallbackRes = await fetch(fallbackUrl, {
        method: req.method,
        headers,
        body,
        redirect: "manual",
        signal: getTimeoutSignal(),
      }).catch(() => null);
      if (fallbackRes) upstream = fallbackRes;
    }
  } catch {
    if (isSafeRead && backendBase === PRIMARY_BACKEND_API_URL) {
      try {
        const fallbackUrl = `${FALLBACK_BACKEND_API_URL}/${encodedPath}${incomingUrl.search}`;
        upstream = await fetch(fallbackUrl, {
          method: req.method,
          headers,
          body,
          redirect: "manual",
          signal: getTimeoutSignal(),
        });
      } catch {
        upstream = null;
      }
    }
    if (!upstream) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Upstream service temporarily unavailable",
        }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    }
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === "set-cookie" || HOP_BY_HOP_HEADERS.has(lower)) return;
    responseHeaders.set(key, value);
  });
  responseHeaders.set("Cache-Control", "private, no-store, no-cache, must-revalidate");
  responseHeaders.set("Pragma", "no-cache");

  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : upstream.headers.get("set-cookie")
        ? [upstream.headers.get("set-cookie")]
        : [];

  for (const cookieStr of setCookies) {
    const rewritten = rewriteSetCookieForFirstParty(cookieStr, isHttps);
    if (rewritten) {
      responseHeaders.append("Set-Cookie", rewritten);
    }
  }

  const payload = await upstream.arrayBuffer();
  if (req.method.toUpperCase() !== "GET" && upstream.status < 400) {
    const namespaces = [];
    if (encodedPathLower.startsWith("products"))
      namespaces.push("products", "product-detail", "site", "sitemap", "dashboard");
    else if (encodedPathLower.startsWith("categories"))
      namespaces.push("categories", "products", "product-detail", "site", "sitemap", "dashboard");
    else if (encodedPathLower.startsWith("brands")) namespaces.push("brands", "site", "dashboard");
    else if (encodedPathLower.startsWith("site"))
      namespaces.push(
        "site",
        "features",
        "sitemap",
        "products",
        "product-detail",
        "coupons",
        "dashboard",
      );
    else if (encodedPathLower.startsWith("coupons"))
      namespaces.push("coupons", "orders", "dashboard");
    else if (encodedPathLower.startsWith("reviews"))
      namespaces.push("reviews", "products", "product-detail", "dashboard");
    else if (encodedPathLower.startsWith("payments"))
      namespaces.push("payments", "orders", "dashboard");
    else if (encodedPathLower.startsWith("shipments"))
      namespaces.push("shipments", "orders", "dashboard");
    else if (encodedPathLower.startsWith("feedback")) namespaces.push("feedback", "dashboard");
    else if (encodedPathLower.startsWith("users")) namespaces.push("users", "dashboard");
    else if (encodedPathLower.startsWith("orders"))
      namespaces.push(
        "orders",
        "products",
        "product-detail",
        "payments",
        "shipments",
        "coupons",
        "sitemap",
        "dashboard",
      );

    if (namespaces.length > 0) {
      await bumpCacheVersions(...namespaces);
    }
  }
  return new Response(payload, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const dynamic = "force-dynamic";

export async function GET(req, ctx) {
  return handleProxy(req, ctx);
}
export async function POST(req, ctx) {
  return handleProxy(req, ctx);
}
export async function PUT(req, ctx) {
  return handleProxy(req, ctx);
}
export async function PATCH(req, ctx) {
  return handleProxy(req, ctx);
}
export async function DELETE(req, ctx) {
  return handleProxy(req, ctx);
}
export async function HEAD(req, ctx) {
  return handleProxy(req, ctx);
}
