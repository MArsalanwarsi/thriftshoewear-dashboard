"use client"

import * as React from "react"
import { useSelector } from "react-redux"
import { toast } from "sonner"
import { LockKeyhole, RefreshCw, SlidersHorizontal } from "lucide-react"

import { apiRequest } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/common/AdminPageHeader"
import { AccessDeniedCard } from "@/components/common/FeedbackBanners"
import { SuperAdminAuthDialog } from "@/components/common/OrderActionDialogs"
import { CardGridSkeleton } from "@/components/common/TableStates"
import { ToggleSwitchCard } from "@/components/common/ToggleSwitchCard"

export const FEATURE_CATALOG = [
  {
    key: "cart",
    label: "Shopping Cart",
    description: "Controls adding items, cart updates, and the storefront bag drawer.",
  },
  {
    key: "wishlist",
    label: "Wishlist",
    description: "Controls saving/removing 1-of-1 wishlist pieces and the wishlist drawer tab.",
  },
  {
    key: "checkout",
    label: "Checkout & Orders",
    description: "Controls placing new orders and submitting checkout forms on the storefront.",
  },
  {
    key: "sales",
    label: "Sales & Discounts",
    description: "Controls sale pricing, strike-through discounts, and the Sale navigation feed.",
  },
  {
    key: "coupons",
    label: "Coupons & Promo Codes",
    description: "Controls applying promotional codes in the cart/checkout and public offers.",
  },
  {
    key: "reviews",
    label: "Product Reviews",
    description: "Controls viewing/submitting customer product ratings and reviews.",
  },
  {
    key: "orderTracking",
    label: "Order Tracking",
    description: "Controls public shipment tracking lookup via tracking numbers.",
  },
  {
    key: "registration",
    label: "User Registration",
    description: "Controls opening new customer accounts across web and API endpoints.",
  },
  {
    key: "newsletter",
    label: "Newsletter",
    description: "Controls drop alert & newsletter signup widgets on the storefront.",
  },
  {
    key: "search",
    label: "Catalog Search",
    description: "Controls full-text product search in the storefront header and shop filters.",
  },
]

export default function FeaturesPage() {
  const token = useSelector((state) => state.auth?.token)
  const user = useSelector((state) => state.auth?.user)
  const isSuperAdmin = user?.role === "superAdmin"

  const [features, setFeatures] = React.useState({})
  const [updatedAt, setUpdatedAt] = React.useState(null)
  const [loading, setLoading] = React.useState(true)

  const [pendingToggle, setPendingToggle] = React.useState(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [authError, setAuthError] = React.useState("")

  const fetchFeatures = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiRequest("/site/features", { token })
      setFeatures(res.data?.features || {})
      setUpdatedAt(res.data?.updatedAt || null)
    } catch (err) {
      toast.error(err.message || "Failed to load feature controls")
    } finally {
      setLoading(false)
    }
  }, [token])

  React.useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) fetchFeatures()
    })
    return () => {
      active = false
    }
  }, [fetchFeatures])

  const openVerificationModal = (item) => {
    const current = features[item.key] !== false
    setPendingToggle({
      key: item.key,
      label: item.label,
      nextActive: !current,
    })
    setAuthError("")
  }

  const handleConfirmToggle = async (password) => {
    if (!pendingToggle) return
    if (!password.trim()) {
      setAuthError("Super admin password is required to unlock feature changes.")
      return
    }

    setSubmitting(true)
    setAuthError("")
    try {
      const res = await apiRequest("/site/features", {
        method: "PATCH",
        token,
        body: {
          password,
          key: pendingToggle.key,
          active: pendingToggle.nextActive,
        },
      })
      setFeatures(res.data?.features || {})
      setUpdatedAt(res.data?.updatedAt || new Date().toISOString())
      toast.success(
        `${pendingToggle.label} set to ${pendingToggle.nextActive ? "Active" : "Inactive"}.`,
      )
      setPendingToggle(null)
    } catch (err) {
      setAuthError(err.message || "Verification failed")
    } finally {
      setSubmitting(false)
    }
  }

  if (!isSuperAdmin) {
    return (
      <AccessDeniedCard
        message="Storefront capability switches are strictly restricted to Super Admin accounts."
      />
    )
  }

  const activeCount = FEATURE_CATALOG.filter((item) => features[item.key] !== false).length

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        icon={SlidersHorizontal}
        title="Feature Controls"
        description="Activate or deactivate live capabilities across Storefront & Backend. Every change requires Super Admin password confirmation."
        badges={
          <Badge variant="outline" className="gap-1.5 px-3 py-1">
            <LockKeyhole className="size-3.5 text-primary" />
            Password-Locked ({activeCount}/{FEATURE_CATALOG.length} Active)
          </Badge>
        }
        actions={
          <Button variant="outline" size="sm" onClick={fetchFeatures} disabled={loading}>
            <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {updatedAt && (
        <p className="text-xs text-muted-foreground">
          Last configuration update: <strong>{formatDate(updatedAt)}</strong>
        </p>
      )}

      {loading ? (
        <CardGridSkeleton count={6} aspect="card" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {FEATURE_CATALOG.map((item) => {
            const isActive = features[item.key] !== false
            return (
              <ToggleSwitchCard
                key={item.key}
                title={item.label}
                description={item.description}
                badge={
                  <Badge variant={isActive ? "success" : "warning"}>
                    {isActive ? "Active" : "Inactive"}
                  </Badge>
                }
                checked={isActive}
                onCheckedChange={() => openVerificationModal(item)}
                ariaLabel={`Toggle ${item.label}`}
                tone={isActive ? "default" : "warning"}
              />
            )
          })}
        </div>
      )}

      <SuperAdminAuthDialog
        open={Boolean(pendingToggle)}
        onOpenChange={(open) => {
          if (!open && !submitting) {
            setPendingToggle(null)
            setAuthError("")
          }
        }}
        title="Confirm Super Admin Password"
        type="password"
        description={
          <>
            Re-enter your current Super Admin password to set{" "}
            <strong>{pendingToggle?.label}</strong> to{" "}
            <strong>{pendingToggle?.nextActive ? "Active" : "Inactive"}</strong>.
          </>
        }
        confirmLabel={`Confirm ${pendingToggle?.nextActive ? "Activate" : "Deactivate"}`}
        loading={submitting}
        error={authError}
        onConfirm={handleConfirmToggle}
      />
    </div>
  )
}
