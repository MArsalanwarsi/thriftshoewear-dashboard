"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { Spinner } from "@/components/ui/spinner";
import AuthFrame from "@/components/AuthFrame";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { Button } from "@/components/ui/button";
import { clearAuthError, verifyEmail } from "@/redux/slices/authSlice";

export default function VerifyEmailPage() {
  const { token } = useParams();
  const dispatch = useDispatch();
  const { status, error, message } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(verifyEmail(token));
    return () => dispatch(clearAuthError());
  }, [dispatch, token]);

  return (
    <AuthFrame title="Email verification" description="Confirming your dashboard email address.">
      <div className="space-y-4">
        {status === "loading" && (
          <div className="flex items-center text-sm text-muted-foreground">
            <Spinner className="mr-2 size-4" />
            Verifying email
          </div>
        )}
        {message && <InlineAlertBanner variant="success">{message}</InlineAlertBanner>}
        {error && <InlineAlertBanner variant="error">{error}</InlineAlertBanner>}
        <Button asChild className="w-full">
          <Link href="/login">Go to login</Link>
        </Button>
      </div>
    </AuthFrame>
  );
}
