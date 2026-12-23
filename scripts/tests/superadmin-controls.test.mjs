import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { FEATURE_CATALOG } from "../../src/components/pages/FeaturesPage.jsx"
import { ADMIN_MODULES, getModuleForPathname, hasModuleAccess } from "../../src/config/modules.js"

const projectRoot = fileURLToPath(new URL("../..", import.meta.url))

test("Super Admin Feature Controls contract: covers all 9 capabilities and requires password modal before PATCH", () => {
  const expectedKeys = [
    "cart",
    "wishlist",
    "checkout",
    "sales",
    "coupons",
    "reviews",
    "orderTracking",
    "registration",
    "search",
  ]
  const actualKeys = FEATURE_CATALOG.map((item) => item.key)
  assert.deepEqual(actualKeys, expectedKeys)

  const src = fs.readFileSync(path.join(projectRoot, "src/components/pages/FeaturesPage.jsx"), "utf8")
  assert.match(src, /Confirm Super Admin Password/)
  assert.match(src, /type="password"/)
  assert.match(src, /useUpdateFeaturesMutation/)
  assert.match(src, /password,/)

  const apiSrc = fs.readFileSync(path.join(projectRoot, "src/api/siteApi.js"), "utf8")
  assert.match(apiSrc, /createApiClient\("\/site"\)/)
  assert.match(apiSrc, /siteClient\.patch\("\/features"/)

  const saleCard = fs.readFileSync(path.join(projectRoot, "src/components/common/SalePopupSettingsCard.jsx"), "utf8")
  assert.match(saleCard, /salePopupEnabled/)
  assert.match(saleCard, /folder="sale-popup"/)

  const categoriesSrc = fs.readFileSync(path.join(projectRoot, "src/components/pages/CategoriesPage.jsx"), "utf8")
  assert.match(categoriesSrc, /imagePublicId/)
  assert.match(categoriesSrc, /useCreateCategoryMutation/)
})

test("Super Admin LogsPage contract: queries /logs with source/category/level/status filters and supports password-locked delete/clear + resolve", () => {
  const src = fs.readFileSync(path.join(projectRoot, "src/components/pages/LogsPage.jsx"), "utf8")
  assert.match(src, /logApi\.getLogs\(/)
  assert.match(src, /All Sources/)
  assert.match(src, /Backend API/)
  assert.match(src, /Admin Dashboard/)
  assert.match(src, /Storefront/)
  assert.match(src, /Mark Resolved/)
  assert.match(src, /Clear All Logs/)
  assert.match(src, /Confirm Clear Logs/)
  assert.match(src, /type="password"/)
  assert.match(src, /Metadata \(Redacted\)/)
  assert.match(src, /Stack Trace/)
})

test("Dashboard UI contracts: bespoke favicon, Redux light/dark button, sale toggle (no Best Seller), pre-upload compression, and SuperAdmin user controls", () => {
  const favicon = fs.readFileSync(path.join(projectRoot, "public/favicon.svg"), "utf8")
  const appIcon = fs.readFileSync(path.join(projectRoot, "src/app/icon.svg"), "utf8")
  assert.equal(favicon.includes("#863bff"), false, "Dashboard favicon must replace default Vite purple icon")
  assert.equal(appIcon.includes("#863bff"), false)

  const modeToggle = fs.readFileSync(path.join(projectRoot, "src/components/mode-toggle.jsx"), "utf8")
  assert.equal(modeToggle.includes("DropdownMenu"), false, "Theme switcher must be a direct light/dark switch button")
  assert.match(modeToggle, /toggleTheme/)

  const productForm = fs.readFileSync(path.join(projectRoot, "src/components/pages/ProductFormPage.jsx"), "utf8")
  const productsPage = fs.readFileSync(path.join(projectRoot, "src/components/pages/ProductsPage.jsx"), "utf8")
  assert.equal(productForm.includes("Best Seller"), false)
  assert.equal(productsPage.includes("Best Seller"), false)
  assert.match(productForm, /On Sale/)
  assert.match(productForm, /Before Price/)
  assert.match(productForm, /Price After Sale/)
  assert.match(productForm, /% OFF/)

  const imgUp = fs.readFileSync(path.join(projectRoot, "src/components/common/ImageUpload.jsx"), "utf8")
  const galleryUp = fs.readFileSync(path.join(projectRoot, "src/components/common/ImageGalleryUpload.jsx"), "utf8")
  assert.match(imgUp, /compressImageBeforeUpload/)
  assert.match(galleryUp, /compressImageBeforeUpload/)

  const usersPage = fs.readFileSync(path.join(projectRoot, "src/components/pages/UsersPage.jsx"), "utf8")
  assert.match(usersPage, /isSoleActiveSuperAdmin/)
  assert.match(usersPage, /Block User/)
  assert.match(usersPage, /Set Inactive/)
  assert.match(usersPage, /Delete Entire User/)

  const assetsRoute = fs.readFileSync(path.join(projectRoot, "src/app/(dashboard)/assets/page.jsx"), "utf8")
  const siteAssetsPage = fs.readFileSync(path.join(projectRoot, "src/components/pages/SiteAssetsPage.jsx"), "utf8")
  const mediaGallery = fs.readFileSync(path.join(projectRoot, "src/components/common/MediaGalleryDialog.jsx"), "utf8")
  const uploadApi = fs.readFileSync(path.join(projectRoot, "src/api/uploadApi.js"), "utf8")
  const mediaDeleteDialog = fs.readFileSync(path.join(projectRoot, "src/components/common/MediaDeleteAlertDialog.jsx"), "utf8")
  assert.match(assetsRoute, /SiteAssetsPage/)
  assert.match(siteAssetsPage, /R2 Media Library/)
  assert.match(siteAssetsPage, /Storefront Placements/)
  assert.match(siteAssetsPage, /compressImageBeforeUpload/)
  assert.match(siteAssetsPage, /MediaDeleteAlertDialog/)
  assert.match(mediaDeleteDialog, /fetchMediaUsage/)
  assert.match(mediaDeleteDialog, /lookup\.error/)
  assert.match(mediaGallery, /useState\("all"\)/)
  assert.match(mediaGallery, /fetchMediaUsage/)
  assert.match(imgUp, /fetchMediaUsage/)
  assert.match(galleryUp, /fetchMediaUsage/)
  assert.match(uploadApi, /createApiClient\("\/upload"\)/)
  assert.match(uploadApi, /"\/usage"/)
})

test("Super Admin module assignment & product deletion impact confirmation contracts", () => {
  assert.ok(ADMIN_MODULES.some((m) => m.key === "products"))
  assert.ok(ADMIN_MODULES.some((m) => m.key === "orders"))
  assert.equal(getModuleForPathname("/products/new"), "products")
  assert.equal(getModuleForPathname("/brands"), "brands")
  assert.equal(getModuleForPathname("/orders/123"), "orders")
  assert.equal(getModuleForPathname("/features"), null)

  const restrictedAdmin = { role: "admin", assignedModules: ["products", "categories"] }
  assert.equal(hasModuleAccess(restrictedAdmin, "products"), true)
  assert.equal(hasModuleAccess(restrictedAdmin, "orders"), false)
  assert.equal(hasModuleAccess({ role: "admin", assignedModules: null }, "orders"), false)
  assert.equal(hasModuleAccess({ role: "superAdmin", assignedModules: [] }, "orders"), true)

  const usersSrc = fs.readFileSync(path.join(projectRoot, "src/components/pages/UsersPage.jsx"), "utf8")
  const productsSrc = fs.readFileSync(path.join(projectRoot, "src/components/pages/ProductsPage.jsx"), "utf8")
  const productApiSrc = fs.readFileSync(path.join(projectRoot, "src/api/productApi.js"), "utf8")
  assert.match(usersSrc, /AssignModulesModal/)
  assert.match(usersSrc, /Assign Modules/)
  assert.match(productsSrc, /getDeletionImpact/)
  assert.match(productApiSrc, /deletion-impact/)
  assert.match(productsSrc, /deleteUnusedImages/)
  assert.match(productsSrc, /Confirm Archive/)
  assert.match(productsSrc, /Confirm Permanent Delete/)
})

test("Decluttered directory tables wire detail modals and compact row menus", () => {
  const detailDialogSrc = fs.readFileSync(
    path.join(projectRoot, "src/components/common/RecordDetailDialog.jsx"),
    "utf8",
  )
  assert.match(detailDialogSrc, /isSafeInputUrl/)
  assert.match(detailDialogSrc, /DialogFooter/)

  for (const pageName of [
    "ProductsPage.jsx",
    "BrandsPage.jsx",
    "CategoriesPage.jsx",
    "CouponsPage.jsx",
    "OrdersPage.jsx",
    "ResourcePage.jsx",
  ]) {
    const src = fs.readFileSync(path.join(projectRoot, "src/components/pages", pageName), "utf8")
    assert.match(src, /RecordDetailDialog/, `${pageName} should wire RecordDetailDialog`)
    assert.match(src, /DropdownMenu/, `${pageName} should keep a 3-dot DropdownMenu`)
  }

  for (const pageName of ["UsersPage.jsx", "AccessRequestsPage.jsx"]) {
    const src = fs.readFileSync(path.join(projectRoot, "src/components/pages", pageName), "utf8")
    assert.match(src, /UserDetailModal/, `${pageName} should wire UserDetailModal`)
    assert.match(src, /DropdownMenu/, `${pageName} should keep a 3-dot DropdownMenu`)
  }

  const logsSrc = fs.readFileSync(path.join(projectRoot, "src/components/pages/LogsPage.jsx"), "utf8")
  assert.match(logsSrc, /Inspect log /)
  assert.match(logsSrc, /DropdownMenu/)
})

test("ProductFormPage enforces category-aware size options and SettingsPage defaults Rs. 350 shipping", () => {
  const productFormSrc = fs.readFileSync(
    path.join(projectRoot, "src/components/pages/ProductFormPage.jsx"),
    "utf8",
  )
  assert.match(productFormSrc, /FOOTWEAR_EU_OPTIONS/)
  assert.match(productFormSrc, /CLOTHING_SIZE_OPTIONS/)
  assert.match(productFormSrc, /validateSizeForDept/)
  assert.doesNotMatch(productFormSrc, /42 EU \/ 9 US/)

  const settingsSrc = fs.readFileSync(
    path.join(projectRoot, "src/components/pages/SettingsPage.jsx"),
    "utf8",
  )
  assert.match(settingsSrc, /defaultShippingFee:\s*350/)
  assert.match(settingsSrc, /Easypaisa Mobile Wallet/)
})
