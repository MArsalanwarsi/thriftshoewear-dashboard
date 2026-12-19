import crypto from "crypto";

export const ALLOWED_PROXY_COOKIE_NAMES = new Set(["tsw_auth", "tsw_csrf"]);
export const DEFAULT_MAX_BODY_BYTES = 12 * 1024 * 1024; // 12 MB
export const PROXY_AUTH_HEADER = "x-tsw-proxy-auth";
export const PROXY_TIMESTAMP_HEADER = "x-tsw-proxy-ts";

function firstForwardedIp(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw.split(",")[0].trim();
}

/**
 * Filter Cookie header down to an explicit allowlist before forwarding to the backend API.
 */
export function filterForwardedCookies(rawCookieHeader = "") {
  if (!rawCookieHeader || typeof rawCookieHeader !== "string") return "";
  const kept = [];
  for (const part of rawCookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    if (!ALLOWED_PROXY_COOKIE_NAMES.has(name)) continue;
    kept.push(part.trim());
  }
  return kept.join("; ");
}

/**
 * Produce HMAC-SHA256 headers proving the request originated from our BFF/SSR proxy.
 * Signature format matches backend `src/utils/originGuard.js`.
 */
export function signProxyAuthHeaders({
  method = "GET",
  path = "/",
  secret = process.env.PROXY_TELEMETRY_SECRET,
} = {}) {
  const cleanSecret = String(secret || "").trim();
  if (!cleanSecret) return {};
  const timestamp = String(Date.now());
  const cleanMethod = String(method || "GET").toUpperCase();
  const cleanPath = String(path || "/").split("?")[0];
  const sig = crypto
    .createHmac("sha256", cleanSecret)
    .update(`${timestamp}|${cleanMethod}|${cleanPath}`)
    .digest("hex");
  return {
    [PROXY_TIMESTAMP_HEADER]: timestamp,
    [PROXY_AUTH_HEADER]: sig,
  };
}

/**
 * Build safe client IP & geo telemetry headers without trusting spoofable Cloudflare/XFF headers
 * unless explicitly configured behind Cloudflare proxy.
 */
export function buildSafeTelemetryHeaders(incomingHeaders, outgoingHeaders) {
  const trustCloudflare = process.env.TRUST_CLOUDFLARE_PROXY === "true";
  const isProd = process.env.NODE_ENV === "production";

  const clientIp = trustCloudflare
    ? incomingHeaders.get("cf-connecting-ip") ||
      incomingHeaders.get("true-client-ip") ||
      firstForwardedIp(incomingHeaders.get("x-vercel-forwarded-for")) ||
      incomingHeaders.get("x-real-ip") ||
      ""
    : firstForwardedIp(incomingHeaders.get("x-vercel-forwarded-for")) ||
      incomingHeaders.get("x-real-ip") ||
      (!isProd ? firstForwardedIp(incomingHeaders.get("x-forwarded-for")) : "");

  const country =
    incomingHeaders.get("x-vercel-ip-country") ||
    (trustCloudflare ? incomingHeaders.get("cf-ipcountry") : "") ||
    "";
  const region =
    incomingHeaders.get("x-vercel-ip-country-region") ||
    (trustCloudflare ? incomingHeaders.get("cf-region") : "") ||
    "";
  const city =
    incomingHeaders.get("x-vercel-ip-city") ||
    (trustCloudflare ? incomingHeaders.get("cf-ipcity") : "") ||
    "";
  const timezone =
    incomingHeaders.get("x-vercel-ip-timezone") ||
    (trustCloudflare ? incomingHeaders.get("cf-timezone") : "") ||
    "";
  const latitude =
    incomingHeaders.get("x-vercel-ip-latitude") ||
    (trustCloudflare ? incomingHeaders.get("cf-iplatitude") : "") ||
    "";
  const longitude =
    incomingHeaders.get("x-vercel-ip-longitude") ||
    (trustCloudflare ? incomingHeaders.get("cf-iplongitude") : "") ||
    "";

  const geoSource =
    incomingHeaders.get("x-vercel-ip-country") || incomingHeaders.get("x-vercel-ip-city")
      ? "vercel-edge"
      : trustCloudflare &&
          (incomingHeaders.get("cf-ipcountry") || incomingHeaders.get("cf-connecting-ip"))
        ? "cloudflare"
        : "";

  outgoingHeaders.set("x-tsw-forwarded-by", "thriftshoewear-bff");
  if (clientIp) outgoingHeaders.set("x-tsw-client-ip", clientIp);
  if (country) outgoingHeaders.set("x-tsw-client-country", country);
  if (region) outgoingHeaders.set("x-tsw-client-region", region);
  if (city) outgoingHeaders.set("x-tsw-client-city", city);
  if (timezone) outgoingHeaders.set("x-tsw-client-timezone", timezone);
  if (latitude) outgoingHeaders.set("x-tsw-client-latitude", latitude);
  if (longitude) outgoingHeaders.set("x-tsw-client-longitude", longitude);
  if (geoSource) outgoingHeaders.set("x-tsw-client-geo-source", geoSource);

  const secret = process.env.PROXY_TELEMETRY_SECRET;
  if (secret && String(secret).trim()) {
    const payload = [clientIp || "", country, region, city, timezone, latitude, longitude].join(
      "|",
    );
    const sig = crypto.createHmac("sha256", String(secret).trim()).update(payload).digest("hex");
    outgoingHeaders.set("x-tsw-client-sig", sig);
  }
}

/**
 * Reject oversized request bodies before buffering them into memory.
 */
export async function readBoundedRequestBody(req, maxBytes = DEFAULT_MAX_BODY_BYTES) {
  const declaredLen = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    return { tooLarge: true, body: undefined };
  }
  const raw = await req.arrayBuffer();
  if (raw.byteLength > maxBytes) {
    return { tooLarge: true, body: undefined };
  }
  return { tooLarge: false, body: raw.byteLength > 0 ? raw : undefined };
}
