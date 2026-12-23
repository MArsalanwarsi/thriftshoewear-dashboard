import { describe, it } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { sanitizeSafeUrl, encodeSegment } from "../src/lib/url.js"
import { isSafeInputUrl } from "../src/lib/sanitize.js"
import { filterForwardedCookies, signProxyAuthHeaders } from "../src/lib/bffProxyHelpers.js"
import { MAX_VIDEO_UPLOAD_BYTES, validateHeroVideo } from "../src/api/uploadApi.js"

const root = path.resolve(import.meta.dirname, "..")

describe("Dashboard Security Hardening Regression Suite", () => {
  it("sanitizeSafeUrl accepts https/http/relative (when opted in) and blocks javascript/data/vbscript URLs", () => {
    assert.equal(sanitizeSafeUrl("https://cdn.thriftshoewear.com/proof.webp"), "https://cdn.thriftshoewear.com/proof.webp")
    assert.equal(sanitizeSafeUrl("http://localhost:5000/img.png"), "http://localhost:5000/img.png")
    assert.equal(sanitizeSafeUrl("/uploads/receipt.webp", { allowRelative: true }), "/uploads/receipt.webp")
    assert.equal(sanitizeSafeUrl("/uploads/receipt.webp", { allowRelative: false }), null)
    assert.equal(sanitizeSafeUrl("//evil.example/payload.js", { allowRelative: true }), null)
    assert.equal(sanitizeSafeUrl("javascript:alert(document.cookie)"), null)
    assert.equal(sanitizeSafeUrl("data:text/html,<script>alert(1)</script>", { allowRelative: true }), null)
    assert.equal(sanitizeSafeUrl("vbscript:msgbox(1)"), null)
  })

  it("encodeSegment encodes slashes and query characters in dynamic route IDs", () => {
    assert.equal(encodeSegment("abc/../../admin?x=1"), "abc%2F..%2F..%2Fadmin%3Fx%3D1")
  })

  it("RequireAuth fails closed while user profile is unresolved and zero sensitive data persists in browser storage", () => {
    const layoutSrc = fs.readFileSync(path.join(root, "src/app/(dashboard)/layout.jsx"), "utf8")
    const providersSrc = fs.readFileSync(path.join(root, "src/app/providers.jsx"), "utf8")
    const authSliceSrc = fs.readFileSync(path.join(root, "src/redux/slices/authSlice.js"), "utf8")
    const authReducerSrc = fs.readFileSync(path.join(root, "src/redux/reducers/authReducer.js"), "utf8")
    const apiSrc = fs.readFileSync(path.join(root, "src/api/client.js"), "utf8")
    const uploadApiSrc = fs.readFileSync(path.join(root, "src/api/uploadApi.js"), "utf8")
    const swSrc = fs.readFileSync(path.join(root, "src/app/sw.js"), "utf8")

    assert.match(layoutSrc, /if\s*\(!user\)\s*return\s*<PageLoader\s*\/>/)
    assert.match(providersSrc, /BroadcastChannel/)
    assert.match(providersSrc, /fetchMe\(\)/)
    assert.equal(/setItem\(["']dashboardToken/.test(authSliceSrc + authReducerSrc), false)
    assert.equal(/setItem\(["']dashboardUser/.test(authSliceSrc + authReducerSrc), false)
    assert.match(apiSrc, /withCredentials:\s*true/)
    assert.match(uploadApiSrc, /createApiClient\("\/upload"/)
    assert.match(swSrc, /NetworkOnly/)
    assert.match(swSrc, /url\.pathname\.startsWith\("\/api\/"\)/)
    assert.match(swSrc, /isBackendHost\(url\.hostname\)/)

    const adminReducerSrc = fs.readFileSync(path.join(root, "src/redux/reducers/adminReducer.js"), "utf8")
    assert.match(adminReducerSrc, /\.addCase\(logoutAction,/)
    assert.match(adminReducerSrc, /\.addCase\(fetchMe\.rejected,/)
  })

  it("upload components enforce strict raster MIME allowlist (no SVG)", () => {
    for (const rel of [
      "src/components/common/ImageUpload.jsx",
      "src/components/common/ImageGalleryUpload.jsx",
      "src/components/common/MediaGalleryDialog.jsx",
    ]) {
      const src = fs.readFileSync(path.join(root, rel), "utf8")
      assert.match(src, /ALLOWED_RASTER_MIME/)
      assert.equal(/file\.type\.startsWith\("image\/"\)/.test(src), false, `${rel} still permits image/svg+xml`)
    }
  })

  it("vercel.json includes CSP, HSTS, and X-Frame-Options DENY", () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"))
    const catchAll = cfg.headers.find((rule) => rule.source === "/(.*)")
    const keys = new Map(catchAll.headers.map((h) => [h.key, h.value]))
    assert.equal(keys.get("X-Frame-Options"), "DENY")
    assert.ok(keys.get("Strict-Transport-Security")?.includes("max-age=31536000"))
    assert.ok(keys.get("Content-Security-Policy")?.includes("frame-ancestors 'none'"))
    assert.ok(keys.get("Content-Security-Policy")?.includes("media-src 'self' data: blob: https:"))
    assert.ok(keys.get("Content-Security-Policy")?.includes("https://*.r2.cloudflarestorage.com"))
    assert.ok(keys.get("Content-Security-Policy")?.includes("https://challenges.cloudflare.com"))
    assert.ok(keys.get("Content-Security-Policy")?.includes("frame-src 'self' https://challenges.cloudflare.com"))
  })

  it("ProductFormPage TabsList uses wrapping intrinsic layout instead of cramped equal-column grid", () => {
    const src = fs.readFileSync(path.join(root, "src/components/pages/ProductFormPage.jsx"), "utf8")
    assert.match(src, /<TabsList className="inline-flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">/)
  })

  it("validateHeroVideo strictly allows MP4/WebM/MOV at <= 100 MB", () => {
    assert.equal(validateHeroVideo({ name: "hero.mp4", type: "video/mp4", size: MAX_VIDEO_UPLOAD_BYTES }).ok, true)
    assert.equal(validateHeroVideo({ name: "too-big.mp4", type: "video/mp4", size: MAX_VIDEO_UPLOAD_BYTES + 1 }).ok, false)
    assert.equal(validateHeroVideo({ name: "bad.svg", type: "image/svg+xml", size: 1024 }).ok, false)
    assert.equal(validateHeroVideo({ name: "empty.mp4", type: "video/mp4", size: 0 }).ok, false)
  })

  it("ChartStyle sanitizes CSS IDs and color tokens before rendering style element", () => {
    const chartSrc = fs.readFileSync(path.join(root, "src/components/ui/chart.jsx"), "utf8")
    assert.match(chartSrc, /SAFE_CSS_ID_RE/)
    assert.match(chartSrc, /SAFE_CSS_COLOR_RE/)
  })

  it("rejects backslash relative URL bypasses and filters forwarded cookies", () => {
    assert.equal(sanitizeSafeUrl("/\\evil.example", { allowRelative: true }), null)
    assert.equal(isSafeInputUrl("/\\evil.example", { allowRelative: true }), false)
    assert.equal(
      filterForwardedCookies("tsw_auth=abc; analytics=xyz; tsw_csrf=def; other=1"),
      "tsw_auth=abc; tsw_csrf=def",
    )
    const sigHeaders = signProxyAuthHeaders({
      method: "GET",
      path: "/api/v1/orders",
      secret: "dashboard-test-secret-32-bytes-ok",
    })
    assert.ok(sigHeaders["x-tsw-proxy-ts"])
    assert.match(sigHeaders["x-tsw-proxy-auth"], /^[a-f0-9]{64}$/)
  })

  it("sw.js keeps APIs and private images NetworkOnly and OverviewPage disables background polling", () => {
    const swSrc = fs.readFileSync(path.join(root, "src/app/sw.js"), "utf8")
    assert.match(swSrc, /\/payments\//)
    assert.match(swSrc, /\/receipts\//)
    assert.doesNotMatch(swSrc, /tsw-admin-catalog-cache-v2/)
    assert.match(swSrc, /new NetworkOnly\(\)/)

    const overviewSrc = fs.readFileSync(
      path.join(root, "src/components/pages/OverviewPage.jsx"),
      "utf8",
    )
    assert.doesNotMatch(overviewSrc, /pollingInterval/)
  })

  it("every file calling sanitizeSafeUrl imports or defines it", () => {
    const missing = []
    function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (/\.(js|jsx|mjs)$/.test(entry.name)) {
          const src = fs.readFileSync(full, "utf8")
          if (!/\bsanitizeSafeUrl\s*\(/.test(src)) continue
          const hasImport = /import\s*\{[^}]*\bsanitizeSafeUrl\b[^}]*\}\s*from/.test(src)
          const hasDef = /export\s+function\s+sanitizeSafeUrl\b|function\s+sanitizeSafeUrl\b/.test(
            src,
          )
          if (!hasImport && !hasDef) missing.push(path.relative(root, full))
        }
      }
    }
    walk(path.join(root, "src"))
    assert.deepEqual(missing, [], `Missing sanitizeSafeUrl import in: ${missing.join(", ")}`)
  })

  it("Phase 1 hardening: SW drops defaultCache, 401 purges caches, preview uses hash, BFF checks prod", () => {
    const swSrc = fs.readFileSync(path.join(root, "src/app/sw.js"), "utf8")
    assert.equal(swSrc.includes("defaultCache"), false, "Dashboard SW must not spread defaultCache")

    const clientSrc = fs.readFileSync(path.join(root, "src/api/client.js"), "utf8")
    assert.match(clientSrc, /purgeAdminRuntimeCaches/)

    const settingsSrc = fs.readFileSync(
      path.join(root, "src/components/pages/SettingsPage.jsx"),
      "utf8",
    )
    assert.match(settingsSrc, /\/preview#token=/)
    assert.equal(settingsSrc.includes("/api/preview?token="), false)

    const proxySrc = fs.readFileSync(
      path.join(root, "src/app/api/v1/[...path]/route.js"),
      "utf8",
    )
    assert.match(proxySrc, /NODE_ENV === "production" && !isLoopbackRequest/)
    assert.match(proxySrc, /status:\s*404/)
  })

  it("Phase 2: CSRF precedence, superAdmin layout gate, module-gated overview, and SafeImage URL validation", () => {
    const clientSrc = fs.readFileSync(path.join(root, "src/api/client.js"), "utf8")
    assert.match(clientSrc, /inMemoryCsrfToken \|\| readCookieValue\("tsw_csrf"\)/)

    const layoutSrc = fs.readFileSync(path.join(root, "src/app/(dashboard)/layout.jsx"), "utf8")
    assert.match(layoutSrc, /SUPERADMIN_ONLY_PREFIXES/)
    assert.match(layoutSrc, /\/users\/access-requests/)

    const overviewSrc = fs.readFileSync(
      path.join(root, "src/components/pages/OverviewPage.jsx"),
      "utf8",
    )
    assert.match(overviewSrc, /skip:\s*!token \|\| !canViewOrders/)
    assert.match(overviewSrc, /canViewAssets && <MediaGalleryDialog/)

    const usersSrc = fs.readFileSync(path.join(root, "src/components/pages/UsersPage.jsx"), "utf8")
    assert.match(usersSrc, /\{isSuperAdmin && \(\s*<Button asChild size="sm">\s*<Link href="\/users\/access-requests">/)

    const safeImageSrc = fs.readFileSync(
      path.join(root, "src/components/ui/safe-image.jsx"),
      "utf8",
    )
    assert.match(safeImageSrc, /sanitizeSafeUrl\(resolvedSrc,\s*\{\s*allowRelative:\s*true\s*\}\)/)
  })

  it("Phase 3: 0-byte upload rejection, SameSite sidebar cookie, Overview badge, and Settings URL checks", () => {
    const uploadSrc = fs.readFileSync(path.join(root, "src/api/uploadApi.js"), "utf8")
    assert.match(uploadSrc, /!file\.size \|\| file\.size <= 0/)

    const sidebarSrc = fs.readFileSync(path.join(root, "src/components/ui/sidebar.jsx"), "utf8")
    assert.match(sidebarSrc, /SameSite=Lax/)

    const overviewSrc = fs.readFileSync(
      path.join(root, "src/components/pages/OverviewPage.jsx"),
      "utf8",
    )
    assert.equal(overviewSrc.includes("Live (5m poll)"), false)
    assert.match(overviewSrc, /On-demand sync/)

    const settingsSrc = fs.readFileSync(
      path.join(root, "src/components/pages/SettingsPage.jsx"),
      "utf8",
    )
    assert.match(settingsSrc, /form\.logoUrl/)
    assert.match(settingsSrc, /form\.heroPosterUrl/)
  })

  it("Phase 4: fail-closed RBAC, presigned PUT host check, public-only SW image cache, and bounded telemetry", () => {
    const modulesSrc = fs.readFileSync(path.join(root, "src/config/modules.js"), "utf8")
    assert.match(modulesSrc, /if \(!Array\.isArray\(user\.assignedModules\)\) return false/)

    const uploadSrc = fs.readFileSync(path.join(root, "src/api/uploadApi.js"), "utf8")
    assert.match(uploadSrc, /\.r2\.cloudflarestorage\.com/)

    const swSrc = fs.readFileSync(path.join(root, "src/app/sw.js"), "utf8")
    assert.match(swSrc, /isPublicR2ImagePath/)

    const telemetrySrc = fs.readFileSync(path.join(root, "src/lib/telemetry.js"), "utf8")
    assert.match(telemetrySrc, /reportedKeys\.size >= 200/)
  })
})
