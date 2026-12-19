"use client";

import * as React from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Laptop,
  Loader2,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";

import { userApi } from "@/api/userApi";
import { logout, logoutRemote } from "@/redux/slices/authSlice";
import { AdminPageHeader } from "@/components/common/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function DeviceIcon({ deviceType }) {
  if (deviceType === "mobile") return <Smartphone className="size-4 text-muted-foreground" />;
  if (deviceType === "tablet") return <Tablet className="size-4 text-muted-foreground" />;
  return <Laptop className="size-4 text-muted-foreground" />;
}

function formatSessionTimestamp(value) {
  if (!value) return "Recently";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function SessionsPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const [sessions, setSessions] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState("");
  const [revokingAll, setRevokingAll] = React.useState(false);

  const fetchSessions = React.useCallback(async () => {
    const res = await userApi.getSessions();
    const list = res?.data?.sessions || res?.sessions || [];
    return Array.isArray(list) ? list : [];
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      setSessions(await fetchSessions());
    } catch (err) {
      toast.error(err?.message || "Failed to load active sessions");
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    fetchSessions()
      .then((list) => {
        if (active) setSessions(list);
      })
      .catch((err) => {
        if (active) toast.error(err?.message || "Failed to load active sessions");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSessions]);

  const handleRevokeSession = async (session) => {
    const sid = session?.sessionId;
    if (!sid) return;
    setBusyId(sid);
    try {
      const res = await userApi.revokeSession(sid);
      const revokedCurrent = Boolean(res?.data?.revokedCurrent ?? session.isCurrent);
      if (revokedCurrent) {
        try {
          await dispatch(logoutRemote());
        } finally {
          dispatch(logout());
          if (typeof caches !== "undefined") {
            const keys = await caches.keys().catch(() => []);
            await Promise.all(
              keys.filter((k) => !k.startsWith("serwist-precache")).map((k) => caches.delete(k)),
            ).catch(() => {});
          }
        }
        router.replace("/login");
        return;
      }
      setSessions((prev) => prev.filter((item) => item.sessionId !== sid));
      toast.success(`Signed out ${session.deviceLabel || "device"}`);
    } catch (err) {
      toast.error(err?.message || "Could not sign out remote session");
    } finally {
      setBusyId("");
    }
  };

  const handleRevokeOthers = async () => {
    setRevokingAll(true);
    try {
      const res = await userApi.revokeOtherSessions();
      const count = Number(res?.data?.revokedCount || 0);
      setSessions((prev) => prev.filter((item) => item.isCurrent));
      toast.success(
        count > 0
          ? `Signed out of ${count} other active device${count === 1 ? "" : "s"}`
          : "No other active sessions found",
      );
    } catch (err) {
      toast.error(err?.message || "Failed to sign out other devices");
    } finally {
      setRevokingAll(false);
    }
  };

  const otherCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Where You're Logged In"
        description="Review browsers and devices currently signed in to your account and sign out any unrecognized session remotely."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
              <RefreshCw className={`mr-1.5 size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {otherCount > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRevokeOthers}
                disabled={revokingAll}
              >
                {revokingAll ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <LogOut className="mr-1.5 size-3.5" />
                )}
                Log Out All Other Devices ({otherCount})
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="size-4 text-primary" />
            <CardTitle>Active Devices ({sessions.length})</CardTitle>
          </div>
          <CardDescription>
            Each sign-in creates a tracked session across Storefront and Dashboard so you can log
            out remote devices anytime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading active sessions...
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No tracked sessions found for your current token. Sign out and back in to register
              this device.
            </div>
          ) : (
            <div className="divide-y">
              {sessions.map((session) => (
                <div
                  key={session.sessionId}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center border bg-muted/40">
                      <DeviceIcon deviceType={session.deviceType} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">
                          {session.deviceLabel || "Web Browser"}
                        </span>
                        {session.isCurrent && (
                          <Badge variant="default" className="gap-1">
                            <ShieldCheck className="size-3" /> This Device
                          </Badge>
                        )}
                        <Badge variant="outline" className="uppercase text-[10px]">
                          {session.appType === "dashboard" ? "Dashboard" : "Website"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {session.location ? `${session.location} • ` : ""}
                        IP: {session.ip || "Unknown"} • Last active{" "}
                        {formatSessionTimestamp(session.lastActiveAt)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Signed in: {formatSessionTimestamp(session.createdAt)}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant={session.isCurrent ? "outline" : "destructive"}
                    size="sm"
                    disabled={busyId === session.sessionId}
                    onClick={() => handleRevokeSession(session)}
                  >
                    {busyId === session.sessionId ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <LogOut className="mr-1.5 size-3.5" />
                    )}
                    {session.isCurrent ? "Log Out Here" : "Log Out Device"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
