import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";

const isBackendHost = (hostname = "") => {
  const lower = String(hostname || "").toLowerCase();
  return lower.includes("thriftshoewear-backend") || lower === "backend.thriftshoewear.com";
};

const isPublicR2ImagePath = (pathname = "") => {
  const lower = String(pathname || "").toLowerCase();
  return /^\/?(?:products|categories|brands|site|hero|uploads)\//.test(lower);
};

const isPrivateImagePath = (pathname = "") => {
  const lower = String(pathname || "").toLowerCase();
  return (
    lower.includes("/payments/") ||
    lower.includes("/receipts/") ||
    lower.includes("/profiles/") ||
    lower.includes("/avatars/")
  );
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // Strict allowlist: never store admin HTML, RSC payloads, API data, or private proofs in CacheStorage
  runtimeCaching: [
    {
      matcher: ({ url }) => url.pathname.startsWith("/api/") || isBackendHost(url.hostname),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url, request }) =>
        request.destination === "image" && isPrivateImagePath(url.pathname),
      handler: new NetworkOnly(),
    },
    {
      matcher: ({ url, request, sameOrigin }) =>
        sameOrigin && request.method === "GET" && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "tsw-admin-static-v1",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 120,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          }),
        ],
      }),
    },
    {
      matcher: ({ request }) => request.method === "GET" && request.destination === "font",
      handler: new CacheFirst({
        cacheName: "tsw-admin-fonts-v1",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 30,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          }),
        ],
      }),
    },
    {
      matcher: ({ url, request }) =>
        request.method === "GET" &&
        request.destination === "image" &&
        !isPrivateImagePath(url.pathname) &&
        isPublicR2ImagePath(url.pathname),
      handler: new CacheFirst({
        cacheName: "tsw-admin-images-v2",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 150,
            maxAgeSeconds: 7 * 24 * 60 * 60,
          }),
        ],
      }),
    },
    {
      matcher: () => true,
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();

// Purge legacy HTML/RSC caches when a new deployment activates
self.addEventListener("activate", (event) => {
  const STALE_CACHES = new Set([
    "pages",
    "pages-rsc",
    "pages-rsc-prefetch",
    "others",
    "cross-origin",
    "static-image-assets",
    "start-url",
    "next-data",
  ]);
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => STALE_CACHES.has(name)).map((name) => caches.delete(name)),
        ),
      ),
  );
});
