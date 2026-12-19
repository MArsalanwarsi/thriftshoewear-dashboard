"use client";

import * as React from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ModuleSelectorGrid } from "@/components/AssignModulesModal";
import { StaffActionDialog } from "@/components/StaffActionDialog";
import { sanitizePlainText } from "@/lib/sanitize";

function ApproveAccessForm({ user, open, onOpenChange, onConfirm, loading, isSuperAdmin }) {
  const [role, setRole] = React.useState(
    user?.dashboardAccess?.requestedRole === "superAdmin" ? "superAdmin" : "admin",
  );
  const [reviewNotes, setReviewNotes] = React.useState("");
  const [assignedModules, setAssignedModules] = React.useState([
    "products",
    "categories",
    "orders",
  ]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      role,
      reviewNotes: sanitizePlainText(reviewNotes, { multiline: true, maxLength: 500 }),
      assignedModules: role === "admin" ? assignedModules : null,
    });
  };

  return (
    <StaffActionDialog
      user={user}
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      title="Approve Dashboard Access"
      icon={CheckCircle2}
      iconClassName="text-emerald-600"
      description="Grant administrative access to this applicant. An automated onboarding confirmation will be dispatched to their registered email address."
      summaryExtra={
        <div className="text-xs text-muted-foreground">
          Requested Role:{" "}
          <span className="font-mono font-medium text-foreground">
            {user?.dashboardAccess?.requestedRole || "admin"}
          </span>
        </div>
      }
      isSuperAdmin={isSuperAdmin}
      superAdminNotice="Super Admin privileges are required to approve dashboard access requests."
      loading={loading}
      confirmLabel="Confirm Approval"
      confirmClassName="bg-emerald-600 hover:bg-emerald-700 text-white"
    >
      <div className="space-y-2">
        <Label htmlFor="approve-role">Assigned Staff Role *</Label>
        <Select value={role} onValueChange={setRole} disabled={loading || !isSuperAdmin}>
          <SelectTrigger id="approve-role" className="w-full">
            <SelectValue placeholder="Select role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-blue-600" />
                <span>Admin (Standard Operational Privileges)</span>
              </div>
            </SelectItem>
            <SelectItem value="superAdmin">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-purple-600" />
                <span>Super Admin (Full Administrative Authority)</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {role === "admin" && (
        <div className="space-y-2">
          <Label>Assigned Dashboard Modules</Label>
          <ModuleSelectorGrid
            value={assignedModules}
            onChange={setAssignedModules}
            disabled={loading || !isSuperAdmin}
            compact
          />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="approve-notes">Review Notes / Remarks (Optional)</Label>
        <Textarea
          id="approve-notes"
          placeholder="e.g. Authorized for order fulfillment and inventory intake."
          value={reviewNotes}
          onChange={(e) => setReviewNotes(e.target.value)}
          rows={3}
          disabled={loading || !isSuperAdmin}
        />
      </div>
    </StaffActionDialog>
  );
}

export function ApproveAccessModal(props) {
  if (!props.open || !props.user) return null;
  return <ApproveAccessForm key={props.user._id || props.user.email} {...props} />;
}
