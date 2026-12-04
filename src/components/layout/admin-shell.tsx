"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { RouteProgress } from "@/components/ui/route-progress";
import {
  LayoutDashboard,
  Building2,
  LogOut,
  Shield,
  ChevronLeft,
  Menu,
  X,
} from "lucide-react";
import type { Profile } from "@/types";

const adminNavItems = [
  {
    title: "Overview",
    href: "/admin",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    title: "Companies",
    href: "/admin/companies",
    icon: Building2,
    exact: false,
  },
];

interface AdminShellProps {
  children: React.ReactNode;
  profile: Profile;
}

export function AdminShell({ children, profile }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }, [router]);

  const isActive = (item: (typeof adminNavItems)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <>
      <RouteProgress />
      <div className="relative min-h-screen bg-background">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-zinc-950 lg:flex transition-all duration-200",
            collapsed ? "w-16" : "w-60"
          )}
        >
          {/* Logo area */}
          <div className="flex h-16 items-center border-b border-zinc-800 px-3">
            {!collapsed ? (
              <div className="flex items-center gap-2 px-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
                  <Shield className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Super Admin</p>
                  <p className="text-[10px] text-zinc-400">Papr Platform</p>
                </div>
              </div>
            ) : (
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-md bg-primary">
                <Shield className="h-4 w-4 text-primary-foreground" />
              </div>
            )}
          </div>

          {/* Nav */}
          <nav className="flex-1 space-y-1 px-2 py-3">
            {adminNavItems.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  title={collapsed ? item.title : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all duration-150",
                    active
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.title}</span>}
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="border-t border-zinc-800 p-2 space-y-1">
            {!collapsed && (
              <p className="truncate px-3 py-1 text-xs text-zinc-500">
                {profile.full_name}
              </p>
            )}
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Sign out</span>}
            </button>
            <button
              onClick={() => setCollapsed((p) => !p)}
              className="flex w-full items-center justify-center rounded-md p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <ChevronLeft
                className={cn(
                  "h-4 w-4 transition-transform",
                  collapsed && "rotate-180"
                )}
              />
            </button>
          </div>
        </aside>

        {/* Mobile header */}
        <header className="sticky top-0 z-20 flex h-14 items-center border-b border-border bg-zinc-950 px-4 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="mr-3 text-zinc-400 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-white">Super Admin</span>
          </div>
        </header>

        {/* Mobile nav overlay */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="absolute inset-y-0 left-0 w-60 bg-zinc-950 flex flex-col">
              <div className="flex h-14 items-center justify-between border-b border-zinc-800 px-4">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold text-white">Super Admin</span>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 px-2 py-3">
                {adminNavItems.map((item) => {
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all duration-150",
                        active
                          ? "bg-zinc-800 text-white"
                          : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      )}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>
          </div>
        )}

        {/* Main content */}
        <div
          className={cn(
            "flex min-h-screen flex-col",
            collapsed ? "lg:pl-16" : "lg:pl-60"
          )}
        >
          <main className="flex-1 p-4 lg:p-6">{children}</main>
        </div>
      </div>
    </>
  );
}
