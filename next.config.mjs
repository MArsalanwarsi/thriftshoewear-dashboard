import path from "node:path"
import { fileURLToPath } from "node:url"
import withSerwistInit from "@serwist/next"

const configDir = path.dirname(fileURLToPath(import.meta.url))
const serverApiConfigPath = path.resolve(configDir, "src/lib/serverApiConfig.js")
const browserApiConfigPath = path.resolve(configDir, "src/lib/browserApiConfig.js")

const R2_PUBLIC_HOST = (
  process.env.NEXT_PUBLIC_R2_PUBLIC_HOST || "pub-281667bd8ca44962bcc5372e4632e597.r2.dev"
)
  .replace(/^https?:\/\//i, "")
  .replace(/\/+$/, "")

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  {
    key: "Content-Security-Policy",
    value: `default-src 'self'; script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://challenges.cloudflare.com; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https://${R2_PUBLIC_HOST} https://*.thriftshoewear.com https://thriftshoewear.com; media-src 'self' data: blob: https://${R2_PUBLIC_HOST} https://*.thriftshoewear.com; connect-src 'self' https://backend.thriftshoewear.com https://${R2_PUBLIC_HOST} https://*.r2.cloudflarestorage.com https://challenges.cloudflare.com https://va.vercel-scripts.com https://vitals.vercel-insights.com https://*.vercel-insights.com; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests`,
  },
]

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.js",
  swDest: "public/sw.js",
  cacheOnNavigation: false,
  reloadOnOnline: false,
  disable: process.env.NODE_ENV === "development",
  additionalPrecacheEntries: [{ url: "/~offline", revision: "v1" }],
  manifestTransforms: [
    async (manifestEntries) => {
      const unique = new Map()
      for (const entry of manifestEntries) {
        if (!entry.url || /\.(mp4|webm|mov)$/i.test(entry.url)) continue
        if (!unique.has(entry.url)) {
          unique.set(entry.url, entry)
        }
      }
      return { manifest: Array.from(unique.values()), warnings: [] }
    },
  ],
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    remotePatterns: [
      { protocol: "https", hostname: R2_PUBLIC_HOST },
      { protocol: "https", hostname: "*.thriftshoewear.com" },
      { protocol: "https", hostname: "thriftshoewear.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ]
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "@radix-ui/react-alert-dialog",
      "@radix-ui/react-avatar",
      "@radix-ui/react-collapsible",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "@radix-ui/react-tooltip",
    ],
  },
  webpack(config, options = {}) {
    if (!options.isServer) {
      config.resolve = config.resolve || {}
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        "@/lib/serverApiConfig": browserApiConfigPath,
        [serverApiConfigPath]: browserApiConfigPath,
      }
      if (typeof options?.webpack?.NormalModuleReplacementPlugin === "function") {
        config.plugins = config.plugins || []
        config.plugins.push(
          new options.webpack.NormalModuleReplacementPlugin(
            /[\\/]src[\\/]lib[\\/]serverApiConfig(?:\.js)?$/,
            browserApiConfigPath,
          ),
        )
      }

      config.optimization = config.optimization || {}
      config.optimization.splitChunks = {
        chunks: "all",
        maxInitialRequests: 25,
        minSize: 20000,
        maxSize: 450000,
        cacheGroups: {
          framework: {
            test: /[\\/]node_modules[\\/](react|react-dom|scheduler|next)[\\/]/,
            name: "framework",
            chunks: "all",
            priority: 40,
          },
          redux: {
            test: /[\\/]node_modules[\\/](@reduxjs[\\/]toolkit|react-redux|redux|immer)[\\/]/,
            name: "redux-vendor",
            chunks: "all",
            priority: 30,
          },
          radix: {
            test: /[\\/]node_modules[\\/]@radix-ui[\\/]/,
            name: "radix-ui-vendor",
            chunks: "all",
            priority: 25,
          },
          recharts: {
            test: /[\\/]node_modules[\\/](recharts|d3-.*|victory-vendor)[\\/]/,
            name: "recharts-vendor",
            chunks: "all",
            priority: 22,
          },
          icons: {
            test: /[\\/]node_modules[\\/]lucide-react[\\/]/,
            name: "icons-vendor",
            chunks: "all",
            priority: 20,
          },
          commons: {
            minChunks: 2,
            priority: 10,
            reuseExistingChunk: true,
          },
        },
      }
    }
    return config
  },
}

export default withSerwist(nextConfig)
