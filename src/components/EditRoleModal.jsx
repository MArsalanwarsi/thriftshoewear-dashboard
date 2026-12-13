"use client";

import * as React from "react";
import { Shield } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ModuleSelectorGrid } from "@/components/AssignModulesModal";
import { InlineAlertBanner } from "@/components/common/FeedbackBanners";
import { StaffActionDialog } from "@/components/StaffActionDialog";

function EditRoleForm({ user, open, onOpenChange, onConfirm, loading, isSuperAdmin }) {
  const [role, setRole] = React.useState(user?.role || "customer");
  const [assignedModules, setAssignedModules] = React.useState(
    Array.isArray(user?.assignedModules) ? user.assignedModules : null,
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      role,
      assignedModules: role === "admin" ? assignedModules : null,
    });
  };

  return (
    <StaffActionDialog
      user={user}
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      title="Update Account Role"
      icon={Shield}
      iconClassName="text-primary"
      description="Assign system privileges and administrative permissions for this user account."
      summaryExtra={
        <div className="text-xs text-muted-foreground">
          Current Role: <span className="font-semibold uppercase">{user?.role}</span>
        </div>
      }
      isSuperAdmin={isSuperAdmin}
      superAdminNotice="Only Super Admins can alter account roles."
      loading={loading}
      confirmLabel="Save Role Changes"
    >
      <div className="space-y-2">
        <Label htmlFor="change-role">New Role *</Label>
        <Select value={role} onValueChange={setRole} disabled={loading || !isSuperAdmin}>
          <SelectTrigger id="change-role" className="w-full">
            <SelectValue placeholder="Select role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="customer">Customer (Storefront Shopper)</SelectItem>
            <SelectItem value="admin">Admin (Operational Dashboard Access)</SelectItem>
            <SelectItem value="superAdmin">
              Super Admin (Full System &amp; Access Control)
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

      {role === "superAdmin" && (
        <InlineAlertBanner variant="info">
          Super Admins hold root privileges, including reviewing access requests, modifying staff
          permissions, and managing sensitive store configs.
        </InlineAlertBanner>
      )}
    </StaffActionDialog>
  );
}

export function EditRoleModal(props) {
  if (!props.open || !props.user) return null;
  return <EditRoleForm key={props.user._id || props.user.email} {...props} />;
}
