"use client";

import * as React from "react";
import { Calendar, Layers, Mail, MapPin, Phone, Shield, User } from "lucide-react";
import { formatModuleSummary } from "@/config/modules";
import { formatDate, userDisplayName, userInitials } from "@/lib/format";
import { isSafeInputUrl } from "@/lib/sanitize";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import StatusBadge from "@/components/StatusBadge";
import { AccessStatusBadge, RoleBadge, VerificationBadge } from "@/components/UserBadges";

export function UserDetailModal({ user, open, onOpenChange, actions = null }) {
  if (!user) return null;

  const displayName = userDisplayName(user);
  const initials = userInitials(user, "US");
  const avatarSrc = isSafeInputUrl(user.avatar?.url, { allowRelative: true })
    ? user.avatar.url
    : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-4">
            <Avatar className="size-14 border shadow-xs">
              <AvatarImage src={avatarSrc} alt={displayName} />
              <AvatarFallback className="text-base font-bold bg-primary/10 text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-bold leading-none">{displayName}</DialogTitle>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <RoleBadge role={user.role} />
                <StatusBadge value={user.status} />
                <VerificationBadge verified={Boolean(user.emailVerified)} />
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 pt-2 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border p-4 bg-muted/20">
            <div className="flex items-center gap-3">
              <Mail className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">Email Address</div>
                <div className="font-medium text-foreground">{user.email}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">Primary Phone</div>
                <div className="font-medium text-foreground">
                  {user.primaryPhone || "Not provided"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <User className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">Customer Segment</div>
                <div className="font-medium capitalize text-foreground">
                  {user.customerType || "retail"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Calendar className="size-4 text-muted-foreground" />
              <div>
                <div className="text-xs text-muted-foreground">Member Since</div>
                <div className="font-medium text-foreground">{formatDate(user.createdAt)}</div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Shield className="size-3.5" /> Dashboard Access State
            </h4>
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Access Request Status</span>
                <AccessStatusBadge status={user.dashboardAccess?.status} />
              </div>
              {user.dashboardAccess?.requestedRole && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Requested Role</span>
                  <span className="font-mono font-medium">
                    {user.dashboardAccess.requestedRole}
                  </span>
                </div>
              )}
              {user.dashboardAccess?.requestedAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Requested At</span>
                  <span>{formatDate(user.dashboardAccess.requestedAt)}</span>
                </div>
              )}
              {user.dashboardAccess?.approvedAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Approved At</span>
                  <span className="text-emerald-600 font-medium">
                    {formatDate(user.dashboardAccess.approvedAt)}
                  </span>
                </div>
              )}
              {user.dashboardAccess?.rejectedAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Rejected At</span>
                  <span className="text-destructive font-medium">
                    {formatDate(user.dashboardAccess.rejectedAt)}
                  </span>
                </div>
              )}
              {user.dashboardAccess?.reviewNotes && (
                <div className="pt-2 border-t text-xs">
                  <span className="text-muted-foreground block mb-1">Review Notes:</span>
                  <p className="bg-muted p-2 rounded text-foreground italic">
                    &quot;{user.dashboardAccess.reviewNotes}&quot;
                  </p>
                </div>
              )}
              <div className="pt-2 border-t space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Layers className="size-3.5" /> Assigned Modules
                  </span>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {formatModuleSummary(user)}
                  </Badge>
                </div>
                {user.role === "admin" && Array.isArray(user.assignedModules) && (
                  <div className="flex flex-wrap gap-1.5">
                    {user.assignedModules.length > 0 ? (
                      user.assignedModules.map((mod) => (
                        <Badge key={mod} variant="secondary" className="text-[11px] font-mono">
                          {mod}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">No modules assigned</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {user.addresses && user.addresses.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <MapPin className="size-3.5" /> Addresses ({user.addresses.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {user.addresses.map((addr, idx) => (
                  <div key={addr._id || idx} className="rounded-lg border p-3 text-xs space-y-1">
                    <div className="font-semibold">{addr.fullName}</div>
                    <div className="text-muted-foreground">{addr.addressLine1}</div>
                    {addr.addressLine2 && (
                      <div className="text-muted-foreground">{addr.addressLine2}</div>
                    )}
                    <div>
                      {addr.city}, {addr.province} {addr.postalCode}
                    </div>
                    <div className="text-muted-foreground">{addr.phone}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
