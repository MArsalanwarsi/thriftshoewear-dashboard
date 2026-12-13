"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import AuthFrame from "@/components/AuthFrame";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearAuthError, resetPassword } from "@/redux/slices/authSlice";
import { sanitizePlainText } from "@/lib/sanitize";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const dispatch = useDispatch();
  const { status, error, message } = useSelector((state) => state.auth);
  const [password, setPassword] = useState("");

  const [localError, setLocalError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const submittingRef = useRef(false);
  const isSaving = submitting || status === "loading";

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  const submit = (event) => {
    event.preventDefault();
    if (submittingRef.current || status === "loading" || resetDone) return;
    setLocalError("");
    const cleanToken = sanitizePlainText(token, { maxLength: 256 });
    if (!cleanToken) {
      setLocalError("Reset token is missing or invalid.");
      return;
    }
    if (!password || password.length < 8) {
      setLocalError("Password must be at least 8 characters.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    dispatch(resetPassword({ token: cleanToken, password }))
      .unwrap()
      .then(() => {
        setPassword("");
        setResetDone(true);
      })
      .catch(() => {
        // Error banner state is managed in authReducer
      })
      .finally(() => {
        submittingRef.current = false;
        setSubmitting(false);
      });
  };

  if (resetDone) {
    return (
      <AuthFrame title="Password updated" description="Your dashboard password has been reset.">
        <div className="space-y-4">
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="font-medium">
                {message || "Password reset successfully. You can login now."}
              </p>
            </div>
          </div>
          <Button asChild className="w-full">
            <Link href="/login">Go to login</Link>
          </Button>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Reset password"
      description="Create a new password for your dashboard account."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isSaving}
            required
            minLength={8}
          />
        </div>
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {(localError || error) && (
          <InlineAlertBanner variant="error">{localError || error}</InlineAlertBanner>
        )}
        <Button type="submit" className="w-full" disabled={isSaving} aria-busy={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Saving...
            </>
          ) : (
            <>
              <KeyRound className="size-4" aria-hidden="true" />
              Reset password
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
