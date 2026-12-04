"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useDispatch, useSelector } from "react-redux"
import { KeyRound } from "lucide-react"
import AuthFrame from "@/components/AuthFrame"
import { InlineAlertBanner } from "@/components/common/FeedbackBanners"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { clearAuthError, resetPassword } from "@/redux/slices/authSlice"
import { sanitizePlainText } from "@/lib/sanitize"

export default function ResetPasswordPage() {
  const { token } = useParams()
  const dispatch = useDispatch()
  const { status, error, message } = useSelector((state) => state.auth)
  const [password, setPassword] = useState("")

  const [localError, setLocalError] = useState("")

  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  const submit = (event) => {
    event.preventDefault()
    setLocalError("")
    const cleanToken = sanitizePlainText(token, { maxLength: 256 })
    if (!cleanToken) {
      setLocalError("Reset token is missing or invalid.")
      return
    }
    if (!password || password.length < 8) {
      setLocalError("Password must be at least 8 characters.")
      return
    }
    dispatch(resetPassword({ token: cleanToken, password }))
  }

  return (
    <AuthFrame title="Reset password" description="Create a new password for your dashboard account.">
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
          />
        </div>
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {(localError || error) && <InlineAlertBanner variant="error">{localError || error}</InlineAlertBanner>}
        <Button type="submit" className="w-full" disabled={status === "loading"}>
          <KeyRound className="size-4" />
          {status === "loading" ? "Saving..." : "Reset password"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          <Link className="font-medium text-foreground underline-offset-4 hover:underline" href="/login">
            Back to login
          </Link>
        </p>
      </form>
    </AuthFrame>
  )
}
