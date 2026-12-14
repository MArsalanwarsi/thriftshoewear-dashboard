import { defaultCache } from "@serwist/next/worker";
import { Serwist, NetworkFirst, NetworkOnly, CacheFirst, ExpirationPlugin } from "serwist";

const SENSITIVE_API_SEGMENTS = [
  "/auth",
  "/logs",
  "/users",
  "/orders",
  "/payments",
  "/upload",
  "/site/dashboard",
  "/site/settings",
  "/site/features",
  "/feedback",
  "/coupons",
];

const isSensitiveApiPath = (pathname = "") => {
  const lower = String(pathname || "").toLowerCase();
  return SENSITIVE_API_SEGMENTS.some((segment) => lower.includes(segment));
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Sensitive auth, PII, audit logs & financial APIs must NEVER be stored in browser CacheStorage
    {
      matcher: ({ url, request }) =>
        (url.pathname.startsWith("/api/") || url.hostname.includes("thriftshoewear-backend")) &&
        (request.method !== "GET" || isSensitiveApiPath(url.pathname)),
      handler: new NetworkOnly(),
    },
    // Non-sensitive Product & Category Catalog GET requests -> NetworkFirst with offline cache fallback
    {
      matcher: ({ url, request }) =>
        request.method === "GET" &&
        !isSensitiveApiPath(url.pathname) &&
        (url.pathname.includes("/products") || url.pathname.includes("/categories")),
      handler: new NetworkFirst({
        cacheName: "tsw-admin-catalog-cache-v2",
        networkTimeoutSeconds: 5,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 80,
            maxAgeSeconds: 24 * 60 * 60,
          }),
        ],
      }),
    },
    // All remaining API routes must bypass CacheStorage
    {
      matcher: ({ url }) =>
        url.pathname.startsWith("/api/") || url.hostname.includes("thriftshoewear-backend"),
      handler: new NetworkOnly(),
    },
    // Product, User Avatar & Media Images (excluding private payment receipts) -> CacheFirst (up to 150 entries, 7 days)
    {
      matcher: ({ url, request }) =>
        request.destination === "image" && !url.pathname.toLowerCase().includes("/payments/"),
      handler: new CacheFirst({
        cacheName: "tsw-admin-images-v1",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 150,
            maxAgeSeconds: 7 * 24 * 60 * 60,
          }),
        ],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
