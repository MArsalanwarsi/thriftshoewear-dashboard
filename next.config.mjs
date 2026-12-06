import path from "node:path"
import { fileURLToPath } from "node:url"
import withSerwistInit from "@serwist/next"

const configDir = path.dirname(fileURLToPath(import.meta.url))
const serverApiConfigPath = path.resolve(configDir, "src/lib/serverApiConfig.js")
const browserApiConfigPath = path.resolve(configDir, "src/lib/browserApiConfig.js")

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.js",
  swDest: "public/sw.js",
  cacheOnNavigation: true,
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
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    remotePatterns: [
      { protocol: "https", hostname: "*.r2.dev" },
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "*.thriftshoewear.com" },
      { protocol: "https", hostname: "thriftshoewear.com" },
    ],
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
