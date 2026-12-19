"use client";

import {
  ChevronsUpDown,
  LogOut,
  MonitorSmartphone,
  Settings,
  UserCheck,
  Users,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { RoleBadge } from "@/components/UserBadges";
import { hasModuleAccess } from "@/config/modules";
import { userDisplayName, userInitials } from "@/lib/format";
import { logout, logoutRemote } from "@/redux/slices/authSlice";

async function purgeAdminRuntimeCaches() {
  if (typeof caches === "undefined") return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => !k.startsWith("serwist-precache"))
        .map((k) => caches.delete(k).catch(() => false)),
    );
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

export function NavUser({ user: propUser }) {
  const { isMobile } = useSidebar();
  const dispatch = useDispatch();
  const router = useRouter();

  const reduxUser = useSelector((state) => state.auth?.user);
  const user = propUser || reduxUser;

  const displayName = userDisplayName(user, "Staff Member");
  const email = user?.email || "Authenticated Staff";
  const role = user?.role || "admin";
  const avatarUrl =
    typeof user?.avatar === "string" ? user.avatar : user?.avatar?.url || user?.profile_pic || "";

  const initials = userInitials(user, "AD");

  const handleLogout = async () => {
    try {
      await dispatch(logoutRemote());
    } catch {
      // Remote revoke best effort before clearing local auth & CSRF token
    } finally {
      try {
        dispatch(logout());
      } catch {
        // Ignore
      }
      await purgeAdminRuntimeCaches();
    }
    router.push("/login");
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={avatarUrl} alt={displayName} />
                <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{email}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={avatarUrl} alt={displayName} />
                  <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{displayName}</span>
                    <RoleBadge role={role} />
                  </div>
                  <span className="truncate text-xs text-muted-foreground">{email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href="/sessions" className="flex items-center gap-2 cursor-pointer">
                  <MonitorSmartphone className="size-4" />
                  <span>Active Sessions</span>
                </Link>
              </DropdownMenuItem>
              {hasModuleAccess(user, "settings") && (
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="flex items-center gap-2 cursor-pointer">
                    <Settings className="size-4" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
              )}
              {hasModuleAccess(user, "users") && (
                <DropdownMenuItem asChild>
                  <Link href="/users" className="flex items-center gap-2 cursor-pointer">
                    <Users className="size-4" />
                    <span>Staff Directory</span>
                  </Link>
                </DropdownMenuItem>
              )}
              {user?.role === "superAdmin" && (
                <DropdownMenuItem asChild>
                  <Link
                    href="/users/access-requests"
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <UserCheck className="size-4" />
                    <span>Access Requests</span>
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleLogout}
              className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <LogOut className="size-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export default NavUser;
