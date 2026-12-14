"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { UserPlus } from "lucide-react";
import AuthFrame from "@/components/AuthFrame";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { clearAuthError, registerDashboardUser } from "@/redux/slices/authSlice";
import TurnstileWidget, { TURNSTILE_SITE_KEY } from "@/components/common/TurnstileWidget";
import { isValidEmailInput, sanitizePlainText } from "@/lib/sanitize";

export default function RegisterPage() {
  const dispatch = useDispatch();
  const { status, error, message } = useSelector((state) => state.auth);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    primaryPhone: "",
    password: "",
    requestedRole: "admin",
  });

  const [localError, setLocalError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const submittingRef = useRef(false);

  useEffect(() => () => dispatch(clearAuthError()), [dispatch]);

  const submit = (event) => {
    event.preventDefault();
    if (submittingRef.current || status === "loading") return;
    setLocalError("");
    const cleanFirst = sanitizePlainText(form.firstName, { maxLength: 60 });
    const cleanLast = sanitizePlainText(form.lastName, { maxLength: 60 });
    const cleanEmail = sanitizePlainText(form.email, { maxLength: 254 }).toLowerCase();
    const cleanPhone = sanitizePlainText(form.primaryPhone, { maxLength: 30 });

    if (!cleanFirst) {
      setLocalError("Please enter your first name.");
      return;
    }
    if (!isValidEmailInput(cleanEmail)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (!form.password || form.password.length < 8) {
      setLocalError("Password must be at least 8 characters.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setLocalError("Please complete the security check before submitting.");
      return;
    }

    submittingRef.current = true;
    dispatch(
      registerDashboardUser({
        ...form,
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cleanEmail,
        primaryPhone: cleanPhone,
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
      title="Request dashboard access"
      description="A super admin must approve your account before you can login."
    >
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              value={form.firstName}
              onChange={(event) =>
                setForm((current) => ({ ...current, firstName: event.target.value }))
              }
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              value={form.lastName}
              onChange={(event) =>
                setForm((current) => ({ ...current, lastName: event.target.value }))
              }
            />
          </div>
        </div>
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
          <Label htmlFor="primaryPhone">Phone</Label>
          <Input
            id="primaryPhone"
            value={form.primaryPhone}
            onChange={(event) =>
              setForm((current) => ({ ...current, primaryPhone: event.target.value }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="requestedRole">Requested role</Label>
          <Select
            value={form.requestedRole}
            onValueChange={(value) => setForm((current) => ({ ...current, requestedRole: value }))}
          >
            <SelectTrigger id="requestedRole">
              <SelectValue placeholder="Requested role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="superAdmin">Super admin</SelectItem>
            </SelectContent>
          </Select>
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
            minLength={8}
          />
        </div>
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {(localError || error) && (
          <InlineAlertBanner variant="error">{localError || error}</InlineAlertBanner>
        )}
        {TURNSTILE_SITE_KEY && (
          <TurnstileWidget
            action="dashboard_signup"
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
          <UserPlus className="size-4" />
          {status === "loading" ? "Submitting..." : "Submit request"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already approved?{" "}
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            href="/login"
          >
            Login
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}
