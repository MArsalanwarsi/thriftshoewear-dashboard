import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const VERSION_PREFIX = "cache:ver:";
const VERSION_REMOTE_TTL_SECONDS = 60 * 60 * 24 * 30;
const rateLimiters = new Map();
const ephemeralRateCache = new Map();

let cachedClient = null;
let cachedEnvSignature = "";

function readUpstashEnv() {
  if (typeof window !== "undefined") return null;
  if (process.env.REDIS_ENABLED === "false") return null;

  const url = String(process.env.UPSTASH_REDIS_REST_URL || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || "")
    .trim()
    .replace(/^["']|["']$/g, "");

  if (!url || !token || url.includes("your-upstash-host") || token.includes("replace_with_")) {
    return null;
  }
  return { url, token };
}

/**
 * Returns the singleton Upstash REST client on the server, or null in the browser
 * or when credentials are absent.
 */
export function getUpstashRedis() {
  const creds = readUpstashEnv();
  if (!creds) return null;

  const sig = `${creds.url}|${creds.token}`;
  if (!cachedClient || cachedEnvSignature !== sig) {
    cachedClient = new Redis({ url: creds.url, token: creds.token });
    cachedEnvSignature = sig;
    rateLimiters.clear();
  }
  return cachedClient;
}

export const redis = new Proxy(
  {},
  {
    get(_target, prop) {
      const client = getUpstashRedis();
      if (!client) return undefined;
      const value = client[prop];
      return typeof value === "function" ? value.bind(client) : value;
    },
  },
);

export async function getJsonCache(key) {
  const client = getUpstashRedis();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    if (raw === null || raw === undefined) return null;
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

export async function setJsonCache(key, value, ttlSeconds = 60) {
  const client = getUpstashRedis();
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value), { ex: Math.max(1, Math.ceil(ttlSeconds)) });
  } catch {
    // Ignore Upstash write failures so admin workflows never break
  }
}

/**
 * Bumps shared cache version counters in Upstash Redis so the Storefront BFF and
 * backend API invalidate immediately after dashboard mutations.
 */
export async function bumpCacheVersions(...namespaces) {
  const unique = Array.from(new Set(namespaces.map((n) => String(n || "").trim()).filter(Boolean)));
  if (unique.length === 0) return;

  const client = getUpstashRedis();
  if (!client) return;

  try {
    const pipeline = client.pipeline();
    for (const ns of unique) {
      const key = `${VERSION_PREFIX}${ns}`;
      pipeline.incr(key);
      pipeline.expire(key, VERSION_REMOTE_TTL_SECONDS);
    }
    await pipeline.exec();
  } catch {
    // Ignore transient Upstash errors
  }
}

const fallbackBuckets = new Map();
const MAX_FALLBACK_KEYS = 2000;

function checkFallbackRateLimit(key, limit, windowSeconds) {
  const now = Date.now();
  const windowMs = Math.max(1, Math.round(windowSeconds)) * 1000;
  if (fallbackBuckets.size >= MAX_FALLBACK_KEYS) {
    for (const [k, v] of fallbackBuckets.entries()) {
      if (now >= v.resetAt) fallbackBuckets.delete(k);
    }
    if (fallbackBuckets.size >= MAX_FALLBACK_KEYS) {
      const oldestKey = fallbackBuckets.keys().next().value;
      if (oldestKey) fallbackBuckets.delete(oldestKey);
    }
  }
  let bucket = fallbackBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    fallbackBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= limit,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    reset: bucket.resetAt,
  };
}

export async function checkDashboardRateLimit({
  scope = "dash-auth",
  identifier = "anonymous",
  limit = 20,
  windowSeconds = 600,
} = {}) {
  const cleanId = String(identifier || "anonymous");
  const fallbackKey = `${scope}:${cleanId}`;
  const client = getUpstashRedis();
  if (!client) {
    return checkFallbackRateLimit(fallbackKey, limit, windowSeconds);
  }

  const limiterKey = `${scope}:${limit}:${windowSeconds}`;
  let limiter = rateLimiters.get(limiterKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: client,
      limiter: Ratelimit.slidingWindow(limit, `${Math.max(1, Math.round(windowSeconds))} s`),
      prefix: `rl:dash:${scope}`,
      ephemeralCache: ephemeralRateCache,
      analytics: false,
    });
    rateLimiters.set(limiterKey, limiter);
  }

  try {
    const { success, limit: maxLimit, remaining, reset } = await limiter.limit(cleanId);
    return {
      allowed: Boolean(success),
      limit: Number(maxLimit) || limit,
      remaining: Math.max(0, Number(remaining) || 0),
      reset: Number(reset) || Date.now() + windowSeconds * 1000,
    };
  } catch {
    return checkFallbackRateLimit(fallbackKey, limit, windowSeconds);
  }
}
