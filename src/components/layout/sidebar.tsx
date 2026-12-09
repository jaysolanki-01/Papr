"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { mainNavItems, type NavItem } from "@/config/navigation";
import { ChevronLeft } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { UserRole } from "@/types";

interface SidebarProps {
  userRole: UserRole;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ userRole, collapsed, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();

  const filteredItems = mainNavItems.filter((item) =>
    item.roles.includes(userRole)
  );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-30 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div className="flex h-20 items-center border-b border-sidebar-border px-3">
        {!collapsed ? (
          <Link href="/dashboard" className="flex items-center">
            <img
              src="/logo-full.png"
              alt="Papr"
              className="h-16 w-auto"
            />
          </Link>
        ) : (
          <Link href="/dashboard" className="mx-auto">
            <img
              src="/logo-icon.png"
              alt="Papr"
              className="h-9 w-9"
            />
          </Link>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {filteredItems.map((item) => (
          <SidebarItem
            key={item.href}
            item={item}
            isActive={pathname.startsWith(item.href)}
            collapsed={collapsed}
          />
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-2">
        <button
          onClick={onToggleCollapse}
          className="flex w-full items-center justify-center rounded-md p-2 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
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
  );
}

function SidebarItem({
  item,
  isActive,
  collapsed,
}: {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
}) {
  const content = (
    <Link
      href={item.href}
      prefetch={true}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-all duration-150",
        isActive
          ? "bg-sidebar-accent text-sidebar-primary shadow-sm ring-1 ring-sidebar-primary/20"
          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground active:scale-[0.97]"
      )}
    >
      <item.icon className={cn("h-4 w-4 shrink-0 transition-colors duration-150", isActive ? "text-sidebar-primary" : "text-sidebar-foreground/70")} />
      {!collapsed && <span>{item.title}</span>}
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="block" />}>{content}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {item.title}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
