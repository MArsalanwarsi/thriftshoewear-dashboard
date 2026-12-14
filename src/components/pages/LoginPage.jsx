"use client";

import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import AuthFrame from "@/components/AuthFrame";
import { clearAuthError, loginUser } from "@/redux/slices/authSlice";
import TurnstileWidget, { TURNSTILE_SITE_KEY } from "@/components/common/TurnstileWidget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidEmailInput, sanitizePlainText } from "@/lib/sanitize";

export default function LoginPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { token, user, hydrated, status, error } = useSelector((state) => state.auth);
  const [form, setForm] = useState({ email: "", password: "" });

  const [localError, setLocalError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const submittingRef = useRef(false);

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  useEffect(() => {
    if (hydrated && token && (user?.role === "admin" || user?.role === "superAdmin")) {
      router.replace("/");
    }
  }, [hydrated, token, user, router]);

  const submit = (event) => {
    event.preventDefault();
    if (submittingRef.current || status === "loading") return;
    setLocalError("");
    const cleanEmail = sanitizePlainText(form.email, { maxLength: 254 }).toLowerCase();
    if (!isValidEmailInput(cleanEmail)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (!form.password) {
      setLocalError("Please enter your password.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setLocalError("Please complete the security check before signing in.");
      return;
    }
    submittingRef.current = true;
    dispatch(
      loginUser({
        email: cleanEmail,
        password: form.password,
        ...(turnstileToken ? { "cf-turnstile-response": turnstileToken } : {}),
      }),
    ).finally(() => {
      submittingRef.current = false;
      setTurnstileToken("");
      setTurnstileResetKey((n) => n + 1);
    });
  };

  return (
    <AuthFrame
      title="Admin login"
      description="Use an approved admin or super admin backend account."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({ ...current, password: event.target.value }))
            }
            required
          />
        </div>
        {(localError || error) && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {localError || error}
          </div>
        )}
        {TURNSTILE_SITE_KEY && (
          <TurnstileWidget
            action="dashboard_login"
            resetSignal={turnstileResetKey}
            onTokenChange={setTurnstileToken}
            onLoadError={() =>
              setLocalError(
                "Security check could not load. Please disable script blockers and refresh.",
              )
            }
          />
        )}
        <Button type="submit" className="w-full" disabled={status === "loading"}>
          <LockKeyhole className="size-4" />
          {status === "loading" ? "Signing in..." : "Sign in"}
        </Button>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <Link className="underline-offset-4 hover:underline" href="/forgot-password">
            Forgot password?
          </Link>
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            href="/register"
          >
            Request access
          </Link>
        </div>
      </form>
    </AuthFrame>
  );
}
