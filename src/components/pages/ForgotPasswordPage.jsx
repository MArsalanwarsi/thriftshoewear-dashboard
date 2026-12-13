"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { ExternalLink, Loader2, Mail, MailCheck } from "lucide-react";
import AuthFrame from "@/components/AuthFrame";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearAuthError, forgotPassword } from "@/redux/slices/authSlice";
import TurnstileWidget, { TURNSTILE_SITE_KEY } from "@/components/common/TurnstileWidget";
import { isValidEmailInput, sanitizePlainText } from "@/lib/sanitize";

export default function ForgotPasswordPage() {
  const dispatch = useDispatch();
  const { status, error, message } = useSelector((state) => state.auth);
  const [email, setEmail] = useState("");

  const [localError, setLocalError] = useState("");
  const [sentEmail, setSentEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const isSending = submitting || status === "loading";

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  const submit = (event) => {
    event.preventDefault();
    if (submittingRef.current || status === "loading") return;
    setLocalError("");
    const cleanEmail = sanitizePlainText(email, { maxLength: 254 }).toLowerCase();
    if (!isValidEmailInput(cleanEmail)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setLocalError("Please complete the security check before submitting.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    dispatch(
      forgotPassword({
        email: cleanEmail,
        ...(turnstileToken ? { "cf-turnstile-response": turnstileToken } : {}),
      }),
    )
      .unwrap()
      .then(() => {
        setSentEmail(cleanEmail);
      })
      .catch(() => {
        // Error state is managed in authReducer
      })
      .finally(() => {
        submittingRef.current = false;
        setSubmitting(false);
        setTurnstileToken("");
        setTurnstileResetKey((n) => n + 1);
      });
  };

  const handleUseAnotherEmail = () => {
    setSentEmail("");
    setEmail("");
    setLocalError("");
    setTurnstileToken("");
    setTurnstileResetKey((n) => n + 1);
    dispatch(clearAuthError());
  };

  if (sentEmail) {
    return (
      <AuthFrame
        title="Check your email"
        description="A password reset link has been dispatched if the email is registered."
      >
        <div className="space-y-4">
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <div className="flex items-start gap-2.5">
              <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">Reset link is sent to your email</p>
                <p className="text-xs opacity-90">
                  {message || "If that email exists, a password reset link has been sent."}
                </p>
                <p className="text-xs font-mono break-all">{sentEmail}</p>
              </div>
            </div>
          </div>

          <Button asChild className="w-full">
            <a href="https://mail.google.com" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" aria-hidden="true" />
              Open Gmail
            </a>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleUseAnotherEmail}
          >
            Try another email
          </Button>

          <p className="text-center text-sm text-muted-foreground">
            <Link
              className="font-medium text-foreground underline-offset-4 hover:underline"
              href="/login"
            >
              Back to login
            </Link>
          </p>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Forgot password"
      description="We will send a password reset link if the email exists."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSending}
            required
          />
        </div>
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {(localError || error) && (
          <InlineAlertBanner variant="error">{localError || error}</InlineAlertBanner>
        )}
        {TURNSTILE_SITE_KEY && (
          <TurnstileWidget
            action="dashboard_forgot_password"
            resetSignal={turnstileResetKey}
            onTokenChange={setTurnstileToken}
            onLoadError={() =>
              setLocalError(
                "Security check could not load. Please disable script blockers and refresh.",
              )
            }
          />
        )}
        <Button type="submit" className="w-full" disabled={isSending} aria-busy={isSending}>
          {isSending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Sending...
            </>
          ) : (
            <>
              <Mail className="size-4" aria-hidden="true" />
              Send reset link
            </>
          )}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            href="/login"
          >
            Back to login
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}
