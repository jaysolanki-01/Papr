"use client";

import { useState, useCallback } from "react";
import { ViewTransition } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { TrialBanner } from "./trial-banner";
import { RouteProgress } from "@/components/ui/route-progress";
import { TooltipProvider } from "@/components/ui/tooltip";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types";
import type { TrialStatus } from "@/app/actions/trial";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  children: React.ReactNode;
  profile: Profile;
  unreadCount?: number;
  trial?: TrialStatus;
}

export function DashboardShell({ children, profile, unreadCount = 0, trial }: DashboardShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const router = useRouter();

  const handleSignOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }, [router]);

  return (
    <TooltipProvider delay={0}>
      <RouteProgress />
      <div className="relative min-h-screen">
        <div className="hidden lg:block">
          <Sidebar
            userRole={profile.role}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          />
        </div>

        <MobileNav
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
          userRole={profile.role}
        />

        <div
          className={cn(
            "flex min-h-screen flex-col",
            sidebarCollapsed ? "lg:pl-16" : "lg:pl-60"
          )}
        >
          <Header
            profile={profile}
            onMenuClick={() => setMobileNavOpen(true)}
            onSignOut={handleSignOut}
            unreadCount={unreadCount}
          />
          {trial && <TrialBanner trial={trial} />}
          <main className="flex-1 p-4 lg:p-6">
            <ViewTransition>{children}</ViewTransition>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
