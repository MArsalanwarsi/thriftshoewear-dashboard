import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = fileURLToPath(new URL("../..", import.meta.url))

function extractSidebarUrls() {
  const sidebarSrc = fs.readFileSync(path.join(projectRoot, "src/components/app-sidebar.jsx"), "utf8")
  return [...sidebarSrc.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1])
}

test("SEO & Routing Integrity: every sidebar URL resolves to an App Router page", () => {
  const urls = extractSidebarUrls()
  assert.ok(urls.length >= 12)

  for (const url of urls) {
    const clean = url.replace(/^\//, "")
    const candidate = clean
      ? path.join(projectRoot, "src/app/(dashboard)", clean, "page.jsx")
      : path.join(projectRoot, "src/app/(dashboard)/page.jsx")
    assert.ok(fs.existsSync(candidate), `Sidebar route "${url}" is missing App Router page at ${candidate}`)
  }
})

test("Admin Noindex & Routing Integrity: robots.js blocks crawlers, sitemap.js is empty, llms files removed, and layout schema valid", async () => {
  const [robotsMod, sitemapMod] = await Promise.all([
    import("../../src/app/robots.js"),
    import("../../src/app/sitemap.js"),
  ])

  const robots = robotsMod.default()
  assert.ok(robots.rules[0].disallow.includes("/"), "Dashboard robots.txt must disallow all paths")
  assert.equal(robots.sitemap, undefined, "Private admin dashboard must not advertise sitemap.xml")

  const sitemapEntries = sitemapMod.default()
  assert.deepEqual(sitemapEntries, [], "Private admin dashboard sitemap must be empty")

  assert.equal(fs.existsSync(path.join(projectRoot, "public/llms.txt")), false, "Admin dashboard must not publish public/llms.txt")
  assert.equal(fs.existsSync(path.join(projectRoot, "public/llms-full.txt")), false, "Admin dashboard must not publish public/llms-full.txt")

  const layoutSrc = fs.readFileSync(path.join(projectRoot, "src/app/layout.jsx"), "utf8")
  assert.match(layoutSrc, /BRAND_ORGANIZATION_SCHEMA/)
  assert.match(layoutSrc, /openGraph/)
  assert.match(layoutSrc, /twitter/)
})
