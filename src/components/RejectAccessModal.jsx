"use client";

import * as React from "react";
import { XCircle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { StaffActionDialog } from "@/components/StaffActionDialog";
import { sanitizePlainText } from "@/lib/sanitize";

function RejectAccessForm({ user, open, onOpenChange, onConfirm, loading, isSuperAdmin }) {
  const [reviewNotes, setReviewNotes] = React.useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({ reviewNotes: sanitizePlainText(reviewNotes, { multiline: true, maxLength: 500 }) });
  };

  return (
    <StaffActionDialog
      user={user}
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      title="Reject Dashboard Access"
      icon={XCircle}
      titleClassName="text-destructive"
      description="Decline administrative access for this user. Their account will remain restricted to a standard inactive customer profile."
      maxWidthClass="sm:max-w-md"
      isSuperAdmin={isSuperAdmin}
      superAdminNotice="Super Admin privileges are required to reject dashboard access requests."
      loading={loading}
      confirmLabel="Confirm Rejection"
      confirmVariant="destructive"
    >
      <div className="space-y-2">
        <Label htmlFor="reject-notes">Reason for Rejection (Included in notice email)</Label>
        <Textarea
          id="reject-notes"
          placeholder="e.g. Identity verification could not be confirmed."
          value={reviewNotes}
          onChange={(e) => setReviewNotes(e.target.value)}
          rows={3}
          disabled={loading || !isSuperAdmin}
        />
      </div>

      <InlineAlertBanner variant="warning">
        This action sets the applicant&apos;s role to <strong>customer</strong> and status to{" "}
        <strong>inactive</strong>.
      </InlineAlertBanner>
    </StaffActionDialog>
  );
}

export function RejectAccessModal(props) {
  if (!props.open || !props.user) return null;
  return <RejectAccessForm key={props.user._id || props.user.email} {...props} />;
}
