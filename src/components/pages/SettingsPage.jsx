"use client"

import * as React from "react"
import { useSelector } from "react-redux"
import { toast } from "sonner"
import {
  AlertTriangle,
  Building2,
  Copy,
  CreditCard,
  ExternalLink,
  LayoutTemplate,
  Loader2,
  Megaphone,
  Plus,
  RotateCcw,
  Save,
  Share2,
  ShieldAlert,
  Store,
  Trash2,
  Truck,
} from "lucide-react"

import {
  useGetSettingsQuery,
  useUpdateSettingsMutation,
} from "@/redux/hooks"
import { siteApi } from "@/api/siteApi"
import { isSafeInputUrl, sanitizePlainText } from "@/lib/sanitize"
import { HeroHeaderSettingsCard } from "@/components/common/HeroHeaderSettingsCard"
import { SalePopupSettingsCard } from "@/components/common/SalePopupSettingsCard"
import { FeaturedBrandsSettingsCard } from "@/components/common/FeaturedBrandsSettingsCard"
import { EditorialBannerSettingsCard } from "@/components/common/EditorialBannerSettingsCard"
import { CommunityLookbookSettingsCard } from "@/components/common/CommunityLookbookSettingsCard"
import { ImageUpload } from "@/components/common/ImageUpload"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

const DEFAULT_PAYMENT_METHODS = [
  {
    method: "cod",
    label: "Cash on Delivery (COD)",
    instructions: "Pay with exact cash to the courier upon parcel delivery.",
    isEnabled: true,
  },
  {
    method: "bank_transfer",
    label: "Direct Bank Transfer",
    instructions: "Bank: Meezan Bank | Title: Thrift Shoe Wear | IBAN: PK36MEZN00019283746501 | Send receipt via WhatsApp.",
    isEnabled: true,
  },
  {
    method: "easypaisa",
    label: "Easypaisa Mobile Wallet",
    instructions: "Easypaisa Account: 0300-1234567 | Title: Thrift Shoe Wear | Attach transaction ID at checkout.",
    isEnabled: true,
  },
  {
    method: "jazzcash",
    label: "JazzCash Mobile Wallet",
    instructions: "JazzCash Account: 0300-7654321 | Title: Thrift Shoe Wear | Attach transaction ID at checkout.",
    isEnabled: true,
  },
  {
    method: "sadapay",
    label: "SadaPay / NayaPay",
    instructions: "SadaPay: 0300-1122334 | Please send screenshot to support@thriftshoewear.com.",
    isEnabled: false,
  },
  {
    method: "card",
    label: "Credit / Debit Card",
    instructions: "Pay securely online with Visa or Mastercard.",
    isEnabled: false,
  },
]

const SOCIAL_PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "twitter", label: "Twitter / X" },
  { value: "youtube", label: "YouTube" },
  { value: "pinterest", label: "Pinterest" },
  { value: "linkedin", label: "LinkedIn" },
]

const SUPPORTED_CURRENCIES = [
  { value: "PKR", label: "PKR (Pakistani Rupee)" },
  { value: "USD", label: "USD (US Dollar)" },
  { value: "EUR", label: "EUR (Euro)" },
  { value: "GBP", label: "GBP (British Pound)" },
  { value: "AED", label: "AED (UAE Dirham)" },
  { value: "SAR", label: "SAR (Saudi Riyal)" },
]

const SUPPORTED_TIMEZONES = [
  { value: "Asia/Karachi", label: "Asia/Karachi (GMT+5)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GMT+4)" },
  { value: "UTC", label: "UTC (GMT+0)" },
  { value: "Europe/London", label: "Europe/London (GMT+1)" },
  { value: "America/New_York", label: "America/New_York (GMT-5)" },
]

const initialFormState = {
  // General & Identity
  siteName: "Thrift Shoe Wear",
  tagline: "Curated thrift shoes, bags and jewelry",
  logoUrl: "",
  logoAltText: "",
  darkLogoUrl: "",
  darkLogoAltText: "",
  faviconUrl: "",
  faviconAltText: "",
  contactEmail: "",
  contactPhone: "",
  contactWhatsapp: "",
  contactAddress: "",

  // Store & Regional
  currency: "PKR",
  timezone: "Asia/Karachi",
  lowStockThreshold: 2,
  allowGuestCheckout: false,

  // Shipping
  freeShippingThreshold: 5000,
  defaultShippingFee: 250,
  returnPolicy: "",

  // Payment Methods
  paymentMethods: DEFAULT_PAYMENT_METHODS,

  // Social Links
  socialLinks: [],

  // Announcements
  announcementEnabled: false,
  announcementMessage: "",
  announcementUrl: "",

  // Maintenance
  maintenanceEnabled: false,
  maintenanceMessage: "",

  // Storefront Hero Header
  heroMediaType: "image",
  heroMediaUrl: "",
  heroMediaPublicId: "",
  heroMobileMediaType: "image",
  heroMobileMediaUrl: "",
  heroMobileMediaPublicId: "",
  heroPosterUrl: "",
  heroPosterPublicId: "",
  heroMobilePosterUrl: "",
  heroMobilePosterPublicId: "",
  heroCtaText: "Shop Now",
  heroCtaUrl: "/shop?sort=newest",
  heroCtaBgColor: "#111111",
  heroCtaTextColor: "#ffffff",
  heroCaptionText: "Step Into Effortless\nStyle With Curated Archive Pieces",
  heroCaptionColor: "#faf9f6",

  // Storefront Sale Popup (Replaces Newsletter Popup)
  salePopupEnabled: false,
  salePopupImageUrl: "",
  salePopupImagePublicId: "",
  salePopupTitle: "Archive Sale",
  salePopupSubtitle: "Limited-time 1-of-1 markdowns now live.",
  salePopupCtaText: "Shop Sale",
  salePopupCtaUrl: "/shop",

  // Storefront Brands Marquee, Editorial Banner & Community Lookbook
  featuredBrands: [],
  communityLookbook: [],
  editorialBannerEnabled: true,
  editorialBannerHeadline: "Curated 1-of-1 footwear & vintage, authenticated by hand.",
  editorialBannerCtaText: "Shop now",
  editorialBannerCtaUrl: "/shop",
  editorialBannerImageUrl: "",
  editorialBannerImagePublicId: "",
}

function mapSettingsToForm(settings) {
  if (!settings) return initialFormState

  const paymentMethods =
    settings.paymentMethods && settings.paymentMethods.length > 0
      ? settings.paymentMethods.map((pm) => ({
          _id: pm._id,
          method: pm.method,
          label: pm.label || "",
          instructions: pm.instructions || "",
          isEnabled: Boolean(pm.isEnabled),
        }))
      : DEFAULT_PAYMENT_METHODS

  const socialLinks = Array.isArray(settings.socialLinks)
    ? settings.socialLinks.map((sl) => ({
        _id: sl._id,
        platform: sl.platform || "instagram",
        url: sl.url || "",
        isActive: sl.isActive !== false,
      }))
    : []

  return {
    siteName: settings.siteName || "",
    tagline: settings.tagline || "",
    logoUrl: settings.logo?.url || "",
    logoAltText: settings.logo?.altText || "",
    darkLogoUrl: settings.darkLogo?.url || "",
    darkLogoAltText: settings.darkLogo?.altText || "",
    faviconUrl: settings.favicon?.url || "",
    faviconAltText: settings.favicon?.altText || "",
    contactEmail: settings.contact?.email || "",
    contactPhone: settings.contact?.phone || "",
    contactWhatsapp: settings.contact?.whatsapp || "",
    contactAddress: settings.contact?.address || "",
    currency: settings.store?.currency || "PKR",
    timezone: settings.store?.timezone || "Asia/Karachi",
    lowStockThreshold: settings.store?.lowStockThreshold ?? 2,
    allowGuestCheckout: Boolean(settings.store?.allowGuestCheckout),
    freeShippingThreshold: settings.shipping?.freeShippingThreshold ?? 0,
    defaultShippingFee: settings.shipping?.defaultShippingFee ?? 0,
    returnPolicy: settings.shipping?.returnPolicy || "",
    paymentMethods,
    socialLinks,
    announcementEnabled: Boolean(settings.announcement?.isEnabled),
    announcementMessage: settings.announcement?.message || "",
    announcementUrl: settings.announcement?.url || "",
    maintenanceEnabled: Boolean(settings.maintenanceMode?.isEnabled),
    maintenanceMessage: settings.maintenanceMode?.message || "",
    heroMediaType: settings.heroHeader?.mediaType === "video" ? "video" : "image",
    heroMediaUrl: settings.heroHeader?.mediaUrl ?? "",
    heroMediaPublicId: settings.heroHeader?.mediaPublicId || "",
    heroMobileMediaType: settings.heroHeader?.mobileMediaType === "video" ? "video" : "image",
    heroMobileMediaUrl: settings.heroHeader?.mobileMediaUrl || "",
    heroMobileMediaPublicId: settings.heroHeader?.mobileMediaPublicId || "",
    heroPosterUrl: settings.heroHeader?.posterUrl || "",
    heroPosterPublicId: settings.heroHeader?.posterPublicId || "",
    heroMobilePosterUrl: settings.heroHeader?.mobilePosterUrl || "",
    heroMobilePosterPublicId: settings.heroHeader?.mobilePosterPublicId || "",
    heroCtaText: settings.heroHeader?.ctaText || "Shop Now",
    heroCtaUrl: settings.heroHeader?.ctaUrl || "/shop?sort=newest",
    heroCtaBgColor: settings.heroHeader?.ctaBgColor || "#111111",
    heroCtaTextColor: settings.heroHeader?.ctaTextColor || "#ffffff",
    heroCaptionText:
      settings.heroHeader?.captionText ?? "Step Into Effortless\nStyle With Curated Archive Pieces",
    heroCaptionColor: settings.heroHeader?.captionColor || "#faf9f6",
    salePopupEnabled: Boolean(settings.salePopup?.isEnabled),
    salePopupImageUrl: settings.salePopup?.image?.url || "",
    salePopupImagePublicId: settings.salePopup?.image?.publicId || "",
    salePopupTitle: settings.salePopup?.title ?? "Archive Sale",
    salePopupSubtitle:
      settings.salePopup?.subtitle ?? "Limited-time 1-of-1 markdowns now live.",
    salePopupCtaText: settings.salePopup?.ctaText || "Shop Sale",
    salePopupCtaUrl: settings.salePopup?.ctaUrl || "/shop",
    featuredBrands: Array.isArray(settings.featuredBrands)
      ? [...settings.featuredBrands]
          .sort((a, b) => (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0))
          .map((brand, idx) => ({
            _id: brand._id || `brand_${idx}`,
            name: brand.name || "",
            logoUrl: brand.logoUrl || "",
            logoPublicId: brand.logoPublicId || "",
            href: brand.href || "",
            isActive: brand.isActive !== false,
            sortOrder: brand.sortOrder ?? idx,
          }))
      : [],
    communityLookbook: Array.isArray(settings.communityLookbook)
      ? [...settings.communityLookbook]
          .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
          .map((item, idx) => ({
            _id: item._id || `lookbook_${idx}`,
            image: item.image || "",
            publicId: item.publicId || "",
            alt: item.alt || "",
            postUrl: item.postUrl || "",
            isActive: item.isActive !== false,
            order: item.order ?? idx,
          }))
      : [],
    editorialBannerEnabled: settings.editorialBanner?.isEnabled !== false,
    editorialBannerHeadline:
      settings.editorialBanner?.headline ??
      "Curated 1-of-1 footwear & vintage, authenticated by hand.",
    editorialBannerCtaText: settings.editorialBanner?.ctaText || "Shop now",
    editorialBannerCtaUrl: settings.editorialBanner?.ctaUrl || "/shop",
    editorialBannerImageUrl:
      settings.editorialBanner?.image?.url ?? "",
    editorialBannerImagePublicId: settings.editorialBanner?.image?.publicId || "",
  }
}

function buildPayload(form) {
  return {
    siteName: sanitizePlainText(form.siteName, { maxLength: 80 }),
    tagline: sanitizePlainText(form.tagline, { maxLength: 160 }),
    logo: {
      url: form.logoUrl.trim() || null,
      altText: form.logoAltText.trim() || null,
    },
    darkLogo: {
      url: form.darkLogoUrl.trim() || null,
      altText: form.darkLogoAltText.trim() || null,
    },
    favicon: {
      url: form.faviconUrl.trim() || null,
      altText: form.faviconAltText.trim() || null,
    },
    contact: {
      email: form.contactEmail.trim() || null,
      phone: form.contactPhone.trim() || null,
      whatsapp: form.contactWhatsapp.trim() || null,
      address: form.contactAddress.trim() || null,
    },
    store: {
      currency: form.currency,
      timezone: form.timezone,
      lowStockThreshold: Math.max(0, Number(form.lowStockThreshold || 0)),
      allowGuestCheckout: Boolean(form.allowGuestCheckout),
    },
    shipping: {
      freeShippingThreshold: Math.max(0, Number(form.freeShippingThreshold || 0)),
      defaultShippingFee: Math.max(0, Number(form.defaultShippingFee || 0)),
      returnPolicy: form.returnPolicy.trim() || null,
    },
    paymentMethods: form.paymentMethods.map((pm) => ({
      method: pm.method,
      label: pm.label.trim(),
      instructions: pm.instructions?.trim() || null,
      isEnabled: Boolean(pm.isEnabled),
    })),
    socialLinks: form.socialLinks
      .filter((sl) => sl.url.trim().length > 0)
      .map((sl) => ({
        platform: sl.platform,
        url: sl.url.trim(),
        isActive: Boolean(sl.isActive),
      })),
    announcement: {
      isEnabled: Boolean(form.announcementEnabled),
      message: sanitizePlainText(form.announcementMessage, { maxLength: 180 }) || null,
      url: form.announcementUrl.trim() || null,
    },
    maintenanceMode: {
      isEnabled: Boolean(form.maintenanceEnabled),
      message: sanitizePlainText(form.maintenanceMessage, { multiline: true, maxLength: 300 }) || null,
    },
    heroHeader: {
      mediaType: form.heroMediaType === "video" ? "video" : "image",
      mediaUrl: form.heroMediaUrl.trim() || null,
      mediaPublicId: form.heroMediaPublicId.trim() || null,
      mobileMediaType: form.heroMobileMediaType === "video" ? "video" : "image",
      mobileMediaUrl: form.heroMobileMediaUrl.trim() || null,
      mobileMediaPublicId: form.heroMobileMediaPublicId.trim() || null,
      posterUrl: form.heroPosterUrl.trim() || null,
      posterPublicId: form.heroPosterPublicId.trim() || null,
      mobilePosterUrl: form.heroMobilePosterUrl.trim() || null,
      mobilePosterPublicId: form.heroMobilePosterPublicId.trim() || null,
      ctaText: form.heroCtaText.trim() || "Shop Now",
      ctaUrl: form.heroCtaUrl.trim() || "/shop?sort=newest",
      ctaBgColor: form.heroCtaBgColor.trim() || "#111111",
      ctaTextColor: form.heroCtaTextColor.trim() || "#ffffff",
      captionText: form.heroCaptionText.trim(),
      captionColor: form.heroCaptionColor.trim() || "#faf9f6",
    },
    salePopup: {
      isEnabled: Boolean(form.salePopupEnabled),
      image: {
        url: form.salePopupImageUrl.trim() || null,
        publicId: form.salePopupImagePublicId.trim() || null,
      },
      title: form.salePopupTitle.trim(),
      subtitle: form.salePopupSubtitle.trim(),
      ctaText: form.salePopupCtaText.trim() || "Shop Sale",
      ctaUrl: form.salePopupCtaUrl.trim() || "/shop",
    },
    featuredBrands: (Array.isArray(form.featuredBrands) ? form.featuredBrands : [])
      .filter((brand) => String(brand?.name || "").trim().length > 0)
      .map((brand, idx) => ({
        name: sanitizePlainText(brand.name, { maxLength: 60 }),
        logoUrl: String(brand.logoUrl || "").trim() || null,
        logoPublicId: String(brand.logoPublicId || "").trim() || null,
        href: String(brand.href || "").trim() || null,
        isActive: brand.isActive !== false,
        sortOrder: idx,
      })),
    communityLookbook: (Array.isArray(form.communityLookbook) ? form.communityLookbook : [])
      .filter((item) => String(item?.image || "").trim().length > 0)
      .slice(0, 6)
      .map((item, idx) => ({
        image: String(item.image || "").trim(),
        publicId: String(item.publicId || "").trim() || null,
        alt: sanitizePlainText(item.alt, { maxLength: 160 }),
        postUrl: String(item.postUrl || "").trim() || null,
        isActive: item.isActive !== false,
        order: idx,
      })),
    editorialBanner: {
      isEnabled: form.editorialBannerEnabled !== false,
      headline:
        String(form.editorialBannerHeadline || "").trim() ||
        "Curated 1-of-1 footwear & vintage, authenticated by hand.",
      ctaText: String(form.editorialBannerCtaText || "").trim() || "Shop now",
      ctaUrl: String(form.editorialBannerCtaUrl || "").trim() || "/shop",
      image: {
        url: String(form.editorialBannerImageUrl || "").trim() || null,
        publicId: String(form.editorialBannerImagePublicId || "").trim() || null,
      },
    },
  }
}

export default function SettingsPage() {
  const token = useSelector((state) => state.auth?.token)
  const { data: settingsRes, isLoading, isFetching } = useGetSettingsQuery(undefined, {
    skip: !token,
  })
  const [updateSettingsMutation] = useUpdateSettingsMutation()
  const settingsData = settingsRes?.data?.settings || null
  const status = isLoading || isFetching ? "loading" : "succeeded"
  const originalForm = React.useMemo(
    () => (settingsData ? mapSettingsToForm(settingsData) : initialFormState),
    [settingsData]
  )
  const [draftForm, setDraftForm] = React.useState(null)
  const form = draftForm ?? originalForm
  const setForm = React.useCallback(
    (updater) => {
      setDraftForm((prev) => {
        const base = prev ?? originalForm
        return typeof updater === "function" ? updater(base) : updater
      })
    },
    [originalForm]
  )
  const [isSaving, setIsSaving] = React.useState(false)
  const [previewBusy, setPreviewBusy] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState("general")

  const storefrontUrl = (
    process.env.NEXT_PUBLIC_STOREFRONT_URL || "https://www.thriftshoewear.com"
  ).replace(/\/+$/, "")

  const handleDeveloperPreview = async (copyOnly = false) => {
    setPreviewBusy(true)
    try {
      const res = await siteApi.mintPreviewToken(token)
      const previewToken = res?.data?.token || res?.token
      if (!previewToken) throw new Error("Unable to generate preview token")
      const previewHref = `${storefrontUrl}/api/preview?token=${encodeURIComponent(previewToken)}`
      if (copyOnly && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(previewHref)
        toast.success("Developer preview link copied (valid for 12 hours)")
      } else if (typeof window !== "undefined") {
        window.open(previewHref, "_blank", "noopener,noreferrer")
      }
    } catch (err) {
      toast.error(err?.message || "Failed to generate developer preview link")
    } finally {
      setPreviewBusy(false)
    }
  }

  const hasUnsavedChanges = React.useMemo(() => {
    return draftForm !== null && JSON.stringify(draftForm) !== JSON.stringify(originalForm)
  }, [draftForm, originalForm])

  const handleInputChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleReset = () => {
    setDraftForm(null)
    toast.info("Unsaved modifications reverted to server state")
  }

  const handleSave = async (e) => {
    if (e) e.preventDefault()

    const urlChecks = [
      ["Announcement link URL", form.announcementUrl, true],
      ["Hero destination URL", form.heroCtaUrl, true],
      ["Hero media URL", form.heroMediaUrl, true],
      ["Hero mobile media URL", form.heroMobileMediaUrl, true],
      ["Sale popup CTA URL", form.salePopupCtaUrl, true],
      ["Sale popup image URL", form.salePopupImageUrl, true],
      ["Editorial banner CTA URL", form.editorialBannerCtaUrl, true],
      ["Editorial banner image URL", form.editorialBannerImageUrl, true],
      ...(form.socialLinks || []).map((sl, i) => [`Social link #${i + 1}`, sl.url, false]),
      ...(form.featuredBrands || []).map((b, i) => [`Brand #${i + 1} link URL`, b.href, true]),
      ...(form.communityLookbook || []).map((l, i) => [`Lookbook tile #${i + 1} link URL`, l.postUrl, true]),
    ]
    for (const [label, candidate, allowRelative] of urlChecks) {
      if (String(candidate || "").trim() && !isSafeInputUrl(candidate, { allowRelative })) {
        toast.error(`${label} must use http://, https://, or a safe relative /path`)
        return
      }
    }

    setIsSaving(true)

    try {
      const payload = buildPayload(form)
      const res = await updateSettingsMutation(payload).unwrap()
      setDraftForm(null)
      toast.success(res?.message || "Store settings updated successfully!")
    } catch (err) {
      toast.error(err.message || "Failed to save settings. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

  // Payment Methods Handlers
  const handleTogglePaymentMethod = (index, isEnabled) => {
    setForm((prev) => {
      const updated = [...prev.paymentMethods]
      updated[index] = { ...updated[index], isEnabled }
      return { ...prev, paymentMethods: updated }
    })
  }

  const handleUpdatePaymentMethod = (index, field, value) => {
    setForm((prev) => {
      const updated = [...prev.paymentMethods]
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, paymentMethods: updated }
    })
  }

  // Social Links Handlers
  const handleAddSocialLink = () => {
    setForm((prev) => ({
      ...prev,
      socialLinks: [
        ...prev.socialLinks,
        {
          _id: `temp_${Date.now()}`,
          platform: "instagram",
          url: "",
          isActive: true,
        },
      ],
    }))
  }

  const handleRemoveSocialLink = (index) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== index),
    }))
  }

  const handleUpdateSocialLink = (index, field, value) => {
    setForm((prev) => {
      const updated = [...prev.socialLinks]
      updated[index] = { ...updated[index], [field]: value }
      return { ...prev, socialLinks: updated }
    })
  }

  if (status === "loading" && !settingsData) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading store settings...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Fast Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
            {hasUnsavedChanges && (
              <Badge variant="warning" className="gap-1">
                <AlertTriangle className="size-3" />
                Unsaved changes
              </Badge>
            )}
            {form.maintenanceEnabled && (
              <Badge variant="destructive" className="gap-1 animate-pulse">
                <ShieldAlert className="size-3" />
                Maintenance Mode Active
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Configure global store parameters, payment gateways, fulfillment policies, and storefront appearance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={isSaving}
            >
              <RotateCcw className="mr-1.5 size-4" />
              Discard
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isSaving || !hasUnsavedChanges}
          >
            {isSaving ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <Save className="mr-1.5 size-4" />
            )}
            Save Changes
          </Button>
        </div>
      </div>

      {/* Main Tabs Container */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 md:grid-cols-4">
          <TabsTrigger value="general" className="gap-2">
            <Building2 className="size-4" />
            <span>Branding</span>
          </TabsTrigger>
          <TabsTrigger value="hero" className="gap-2">
            <LayoutTemplate className="size-4" />
            <span>Home & Hero</span>
          </TabsTrigger>
          <TabsTrigger value="store" className="gap-2">
            <Store className="size-4" />
            <span>Store</span>
          </TabsTrigger>
          <TabsTrigger value="shipping" className="gap-2">
            <Truck className="size-4" />
            <span>Shipping</span>
          </TabsTrigger>
          <TabsTrigger value="payments" className="gap-2">
            <CreditCard className="size-4" />
            <span>Payments</span>
          </TabsTrigger>
          <TabsTrigger value="social" className="gap-2">
            <Share2 className="size-4" />
            <span>Social</span>
          </TabsTrigger>
          <TabsTrigger value="announcements" className="gap-2">
            <Megaphone className="size-4" />
            <span>Alerts</span>
          </TabsTrigger>
        </TabsList>

        {/* ============================================================== */}
        {/* TAB 1: BRANDING & GENERAL IDENTITY */}
        {/* ============================================================== */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Store Identity & Logos</CardTitle>
              <CardDescription>
                Manage your store name, tagline, and brand visual assets.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="siteName">Store Name</Label>
                  <Input
                    id="siteName"
                    value={form.siteName}
                    onChange={(e) => handleInputChange("siteName", e.target.value)}
                    placeholder="e.g. Thrift Shoe Wear"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tagline">Tagline / Slogan</Label>
                  <Input
                    id="tagline"
                    value={form.tagline}
                    onChange={(e) => handleInputChange("tagline", e.target.value)}
                    placeholder="e.g. Curated thrift shoes, bags and jewelry"
                  />
                </div>
              </div>

              <Separator />

              <div className="grid gap-6 md:grid-cols-3">
                {/* Logo Light */}
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold">Light Mode Logo</Label>
                    <Badge variant="outline">Default</Badge>
                  </div>
                  <ImageUpload
                    value={form.logoUrl}
                    onChange={(url) => handleInputChange("logoUrl", url)}
                    folder="site"
                    aspectRatio="contain"
                    helperText="Horizontal vector or high-res PNG"
                  />
                  <Input
                    value={form.logoAltText}
                    onChange={(e) => handleInputChange("logoAltText", e.target.value)}
                    placeholder="Alt text (e.g. Brand logo)"
                  />
                </div>

                {/* Logo Dark */}
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold">Dark Mode Logo</Label>
                    <Badge variant="outline">Dark theme</Badge>
                  </div>
                  <ImageUpload
                    value={form.darkLogoUrl}
                    onChange={(url) => handleInputChange("darkLogoUrl", url)}
                    folder="site"
                    aspectRatio="contain"
                    helperText="Light-colored logo for dark backgrounds"
                  />
                  <Input
                    value={form.darkLogoAltText}
                    onChange={(e) => handleInputChange("darkLogoAltText", e.target.value)}
                    placeholder="Alt text (e.g. Dark brand logo)"
                  />
                </div>

                {/* Favicon */}
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold">Browser Favicon</Label>
                    <Badge variant="outline">32x32 px</Badge>
                  </div>
                  <ImageUpload
                    value={form.faviconUrl}
                    onChange={(url) => handleInputChange("faviconUrl", url)}
                    folder="site"
                    aspectRatio="square"
                    helperText="Square 32x32 or 64x64 icon"
                  />
                  <Input
                    value={form.faviconAltText}
                    onChange={(e) => handleInputChange("faviconAltText", e.target.value)}
                    placeholder="Alt text (e.g. Store Icon)"
                  />
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold mb-3">Customer Support & Contact Info</h3>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="contactEmail">Support Email</Label>
                    <Input
                      id="contactEmail"
                      type="email"
                      value={form.contactEmail}
                      onChange={(e) => handleInputChange("contactEmail", e.target.value)}
                      placeholder="info@thriftshoewear.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contactPhone">Support Phone</Label>
                    <Input
                      id="contactPhone"
                      value={form.contactPhone}
                      onChange={(e) => handleInputChange("contactPhone", e.target.value)}
                      placeholder="+92 300 1234567"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contactWhatsapp">WhatsApp Order Helpline</Label>
                    <Input
                      id="contactWhatsapp"
                      value={form.contactWhatsapp}
                      onChange={(e) => handleInputChange("contactWhatsapp", e.target.value)}
                      placeholder="+92 300 7654321"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-3">
                    <Label htmlFor="contactAddress">Physical Warehouse & Return Address</Label>
                    <Textarea
                      id="contactAddress"
                      rows={2}
                      value={form.contactAddress}
                      onChange={(e) => handleInputChange("contactAddress", e.target.value)}
                      placeholder="Shop #12, Vintage Arcade, Clifton Block 5, Karachi, Pakistan"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB 2: STORE & REGIONAL PREFERENCES */}
        {/* ============================================================== */}
        <TabsContent value="store" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Regional & Inventory Preferences</CardTitle>
              <CardDescription>
                Define your operational currency, timezone, inventory thresholds, and customer authentication rules.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="currency">Store Display Currency</Label>
                  <Select
                    value={form.currency}
                    onValueChange={(val) => handleInputChange("currency", val)}
                  >
                    <SelectTrigger id="currency">
                      <SelectValue placeholder="Select currency" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_CURRENCIES.map((cur) => (
                        <SelectItem key={cur.value} value={cur.value}>
                          {cur.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    All product prices, orders, and payment totals are calculated in this currency.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timezone">Store Timezone</Label>
                  <Select
                    value={form.timezone}
                    onValueChange={(val) => handleInputChange("timezone", val)}
                  >
                    <SelectTrigger id="timezone">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Used for order timestamps, analytics reporting, and scheduled flash drops.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lowStockThreshold">Low Stock Alert Threshold</Label>
                  <Input
                    id="lowStockThreshold"
                    type="number"
                    min={0}
                    value={form.lowStockThreshold}
                    onChange={(e) => handleInputChange("lowStockThreshold", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Variants with quantity at or below this value will display a "Low Stock" warning badge.
                  </p>
                </div>

                <div className="flex flex-col justify-between rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="allowGuestCheckout" className="font-semibold">
                        Allow Guest Checkout
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Permit customers to place orders without creating an account.
                      </p>
                    </div>
                    <Switch
                      id="allowGuestCheckout"
                      checked={form.allowGuestCheckout}
                      onCheckedChange={(checked) =>
                        handleInputChange("allowGuestCheckout", checked)
                      }
                    />
                  </div>
                  <Badge variant={form.allowGuestCheckout ? "success" : "muted"} className="w-fit">
                    {form.allowGuestCheckout ? "Guest Checkout Enabled" : "Registration Required"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB 3: SHIPPING & POLICIES */}
        {/* ============================================================== */}
        <TabsContent value="shipping" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Shipping & Delivery Rates</CardTitle>
              <CardDescription>
                Configure nationwide standard shipping fees, free shipping incentives, and return policies.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="defaultShippingFee">Standard Flat Shipping Fee ({form.currency})</Label>
                  <Input
                    id="defaultShippingFee"
                    type="number"
                    min={0}
                    value={form.defaultShippingFee}
                    onChange={(e) => handleInputChange("defaultShippingFee", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Default delivery charge applied to orders nationwide across Pakistan.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="freeShippingThreshold">Free Shipping Minimum Subtotal ({form.currency})</Label>
                  <Input
                    id="freeShippingThreshold"
                    type="number"
                    min={0}
                    value={form.freeShippingThreshold}
                    onChange={(e) => handleInputChange("freeShippingThreshold", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Orders with total equal to or exceeding this amount receive free shipping. Enter 0 to disable.
                  </p>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="returnPolicy">Return, Exchange & Refund Policy</Label>
                  <Textarea
                    id="returnPolicy"
                    rows={6}
                    value={form.returnPolicy}
                    onChange={(e) => handleInputChange("returnPolicy", e.target.value)}
                    placeholder="Enter store return policy details (e.g. Thrift condition disclosures, 7-day parcel inspection window, exchange criteria)..."
                  />
                  <p className="text-xs text-muted-foreground">
                    Displayed to buyers during checkout and linked across product condition grading badges.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB 4: PAYMENT METHODS CONFIGURATION */}
        {/* ============================================================== */}
        <TabsContent value="payments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment Gateways & Customer Instructions</CardTitle>
              <CardDescription>
                Enable or disable payment options and provide exact bank account / wallet instructions for manual verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {form.paymentMethods.map((pm, index) => (
                <div
                  key={pm.method || index}
                  className="rounded-lg border p-4 space-y-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CreditCard className="size-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{pm.label || pm.method}</span>
                          <Badge variant="outline" className="uppercase text-[10px]">
                            {pm.method}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {pm.isEnabled ? "Active at checkout" : "Disabled"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Label htmlFor={`payment-toggle-${index}`} className="text-xs">
                        {pm.isEnabled ? "Enabled" : "Disabled"}
                      </Label>
                      <Switch
                        id={`payment-toggle-${index}`}
                        checked={pm.isEnabled}
                        onCheckedChange={(checked) =>
                          handleTogglePaymentMethod(index, checked)
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 pt-2 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Display Title at Checkout</Label>
                      <Input
                        value={pm.label}
                        onChange={(e) =>
                          handleUpdatePaymentMethod(index, "label", e.target.value)
                        }
                        placeholder="e.g. Cash on Delivery"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Customer Deposit / Verification Instructions</Label>
                      <Input
                        value={pm.instructions || ""}
                        onChange={(e) =>
                          handleUpdatePaymentMethod(index, "instructions", e.target.value)
                        }
                        placeholder="e.g. Account Title, Bank IBAN, WhatsApp verification instructions"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB 5: SOCIAL LINKS */}
        {/* ============================================================== */}
        <TabsContent value="social" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Social Media Channels</CardTitle>
                <CardDescription>
                  Connect your store's Instagram, TikTok, Facebook, and WhatsApp channels for footer and header links.
                </CardDescription>
              </div>
              <Button type="button" size="sm" onClick={handleAddSocialLink}>
                <Plus className="mr-1.5 size-4" /> Add Social Channel
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {form.socialLinks.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-8 text-center text-muted-foreground">
                  <Share2 className="size-8 mb-2 opacity-50" />
                  <p className="text-sm font-medium">No social links configured yet.</p>
                  <p className="text-xs mb-3">Add links to your Instagram catalog and WhatsApp business line.</p>
                  <Button type="button" variant="outline" size="sm" onClick={handleAddSocialLink}>
                    <Plus className="mr-1 size-3" /> Add Link
                  </Button>
                </div>
              ) : (
                form.socialLinks.map((sl, index) => (
                  <div
                    key={sl._id || index}
                    className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
                  >
                    <div className="w-full sm:w-48">
                      <Select
                        value={sl.platform}
                        onValueChange={(val) =>
                          handleUpdateSocialLink(index, "platform", val)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Platform" />
                        </SelectTrigger>
                        <SelectContent>
                          {SOCIAL_PLATFORMS.map((p) => (
                            <SelectItem key={p.value} value={p.value}>
                              {p.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex-1">
                      <Input
                        value={sl.url}
                        onChange={(e) =>
                          handleUpdateSocialLink(index, "url", e.target.value)
                        }
                        placeholder="https://instagram.com/thriftshoewear"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="flex items-center gap-1.5">
                        <Label htmlFor={`social-toggle-${index}`} className="text-xs">
                          Active
                        </Label>
                        <Switch
                          id={`social-toggle-${index}`}
                          checked={sl.isActive}
                          onCheckedChange={(checked) =>
                            handleUpdateSocialLink(index, "isActive", checked)
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleRemoveSocialLink(index)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB 6: ANNOUNCEMENTS & MAINTENANCE */}
        {/* ============================================================== */}
        <TabsContent value="announcements" className="space-y-6">
          {/* Top Header Announcement Ticker */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Top Storefront Announcement</CardTitle>
                <CardDescription>
                  Display a dynamic promotion or alert ticker banner across the top of the customer storefront.
                </CardDescription>
              </div>
              <Switch
                checked={form.announcementEnabled}
                onCheckedChange={(checked) =>
                  handleInputChange("announcementEnabled", checked)
                }
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="announcementMessage">Announcement Text</Label>
                  <span className="text-xs text-muted-foreground">
                    {form.announcementMessage.length} / 180 characters
                  </span>
                </div>
                <Input
                  id="announcementMessage"
                  maxLength={180}
                  value={form.announcementMessage}
                  onChange={(e) =>
                    handleInputChange("announcementMessage", e.target.value)
                  }
                  placeholder="e.g. Free delivery across Karachi on all sneaker drops above PKR 5,000!"
                  disabled={!form.announcementEnabled}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="announcementUrl">Optional Call-to-Action Link</Label>
                <Input
                  id="announcementUrl"
                  value={form.announcementUrl}
                  onChange={(e) =>
                    handleInputChange("announcementUrl", e.target.value)
                  }
                  placeholder="/shop or /collections/vintage-sneakers"
                  disabled={!form.announcementEnabled}
                />
              </div>

              {form.announcementEnabled && form.announcementMessage && (
                <div className="flex items-center gap-2 rounded-md bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                  <Megaphone className="size-4 shrink-0" />
                  <span>Preview: {form.announcementMessage}</span>
                  {form.announcementUrl && (
                    <ExternalLink className="size-3 ml-auto opacity-70" />
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Emergency Maintenance Mode */}
          <Card className={form.maintenanceEnabled ? "border-destructive/60 bg-destructive/5" : ""}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className={form.maintenanceEnabled ? "text-destructive" : ""}>
                    Maintenance Mode
                  </CardTitle>
                  {form.maintenanceEnabled && (
                    <Badge variant="destructive">Live Lockout Active</Badge>
                  )}
                </div>
                <CardDescription>
                  When enabled, storefront visitors are redirected to a maintenance notice screen. Admin dashboard remains accessible.
                </CardDescription>
              </div>
              <Switch
                checked={form.maintenanceEnabled}
                onCheckedChange={(checked) =>
                  handleInputChange("maintenanceEnabled", checked)
                }
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="maintenanceMessage">Public Maintenance Outage Message</Label>
                <Textarea
                  id="maintenanceMessage"
                  rows={3}
                  value={form.maintenanceMessage}
                  onChange={(e) =>
                    handleInputChange("maintenanceMessage", e.target.value)
                  }
                  placeholder="We are currently upgrading our thrift inventory servers. We will be back online shortly!"
                  disabled={!form.maintenanceEnabled}
                />
              </div>

              <Separator />

              <div className="flex flex-col gap-3 rounded-lg border border-border bg-background/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-semibold">Developer Preview Access</p>
                  <p className="text-xs text-muted-foreground">
                    Unlock the live storefront on this browser with a signed 12-hour HttpOnly bypass cookie while Maintenance Mode stays active for the public.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={previewBusy}
                    onClick={() => handleDeveloperPreview(true)}
                  >
                    <Copy className="mr-1.5 size-3.5" /> Copy Preview Link
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={previewBusy}
                    onClick={() => handleDeveloperPreview(false)}
                  >
                    {previewBusy ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="mr-1.5 size-3.5" />
                    )}
                    Open Live Preview
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============================================================== */}
        {/* TAB: STOREFRONT HERO HEADER */}
        {/* ============================================================== */}
        <TabsContent value="hero" className="space-y-6">
          <HeroHeaderSettingsCard form={form} onChange={handleInputChange} />
          <FeaturedBrandsSettingsCard
            brands={form.featuredBrands}
            onChange={(nextBrands) => handleInputChange("featuredBrands", nextBrands)}
          />
          <EditorialBannerSettingsCard form={form} onChange={handleInputChange} />
          <CommunityLookbookSettingsCard
            items={form.communityLookbook}
            onChange={(nextItems) => handleInputChange("communityLookbook", nextItems)}
          />
          <SalePopupSettingsCard form={form} onChange={handleInputChange} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
