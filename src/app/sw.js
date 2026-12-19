import { defaultCache } from "@serwist/next/worker";
import { Serwist, NetworkOnly, CacheFirst, ExpirationPlugin } from "serwist";

const isBackendHost = (hostname = "") => {
  const lower = String(hostname || "").toLowerCase();
  return lower.includes("thriftshoewear-backend") || lower === "backend.thriftshoewear.com";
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
  runtimeCaching: [
    // Never store API traffic (public or private) in CacheStorage inside the admin portal
    {
      matcher: ({ url }) => url.pathname.startsWith("/api/") || isBackendHost(url.hostname),
      handler: new NetworkOnly(),
    },
    // Private payment receipts, proofs, and user avatars must NEVER enter CacheStorage
    {
      matcher: ({ url, request }) =>
        request.destination === "image" && isPrivateImagePath(url.pathname),
      handler: new NetworkOnly(),
    },
    // Non-sensitive product/site media images -> CacheFirst (bounded 7 days)
    {
      matcher: ({ url, request }) =>
        request.destination === "image" && !isPrivateImagePath(url.pathname),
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
