"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useDispatch, useSelector } from "react-redux"
import { Mail } from "lucide-react"
import AuthFrame from "@/components/AuthFrame"
import { InlineAlertBanner } from "@/components/common/FeedbackBanners"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { clearAuthError, forgotPassword } from "@/redux/slices/authSlice"
import { isValidEmailInput, sanitizePlainText } from "@/lib/sanitize"

export default function ForgotPasswordPage() {
  const dispatch = useDispatch()
  const { status, error, message } = useSelector((state) => state.auth)
  const [email, setEmail] = useState("")

  const [localError, setLocalError] = useState("")

  useEffect(() => () => dispatch(clearAuthError()), [dispatch])

  const submit = (event) => {
    event.preventDefault()
    setLocalError("")
    const cleanEmail = sanitizePlainText(email, { maxLength: 254 }).toLowerCase()
    if (!isValidEmailInput(cleanEmail)) {
      setLocalError("Please enter a valid email address.")
      return
    }
    dispatch(forgotPassword({ email: cleanEmail }))
  }

  return (
    <AuthFrame title="Forgot password" description="We will send a password reset link if the email exists.">
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {(localError || error) && <InlineAlertBanner variant="error">{localError || error}</InlineAlertBanner>}
        <Button type="submit" className="w-full" disabled={status === "loading"}>
          <Mail className="size-4" />
          {status === "loading" ? "Sending..." : "Send reset link"}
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
