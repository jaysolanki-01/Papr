"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import {
  Bell,
  FileText,
  CheckCircle2,
  XCircle,
  Send,
  Handshake,
  PenLine,
  Receipt,
  DollarSign,
  Banknote,
  ShoppingBag,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import {
  fetchNotifications,
  markNotificationRead,
  markAllRead,
  type Notification,
} from "@/app/actions/notifications";

type IconConfig = { icon: LucideIcon; bg: string; color: string };

const iconConfig: Record<string, IconConfig> = {
  proposal_submitted:         { icon: FileText,      bg: "bg-violet-100 dark:bg-violet-950", color: "text-violet-600 dark:text-violet-400" },
  proposal_approved:          { icon: CheckCircle2,  bg: "bg-green-100 dark:bg-green-950",   color: "text-green-600 dark:text-green-400" },
  proposal_rejected:          { icon: XCircle,       bg: "bg-red-100 dark:bg-red-950",       color: "text-red-600 dark:text-red-400" },
  proposal_sent:              { icon: Send,           bg: "bg-blue-100 dark:bg-blue-950",     color: "text-blue-600 dark:text-blue-400" },
  proposal_accepted:          { icon: Handshake,     bg: "bg-emerald-100 dark:bg-emerald-950", color: "text-emerald-600 dark:text-emerald-400" },
  proposal_changes_requested: { icon: PenLine,       bg: "bg-amber-100 dark:bg-amber-950",   color: "text-amber-600 dark:text-amber-400" },
  invoice_created:            { icon: Receipt,       bg: "bg-blue-100 dark:bg-blue-950",     color: "text-blue-600 dark:text-blue-400" },
  invoice_paid:               { icon: DollarSign,    bg: "bg-green-100 dark:bg-green-950",   color: "text-green-600 dark:text-green-400" },
  payment_recorded:           { icon: Banknote,      bg: "bg-green-100 dark:bg-green-950",   color: "text-green-600 dark:text-green-400" },
  expense_added:              { icon: ShoppingBag,   bg: "bg-orange-100 dark:bg-orange-950", color: "text-orange-600 dark:text-orange-400" },
};

const fallbackIcon: IconConfig = {
  icon: Bell,
  bg: "bg-muted",
  color: "text-muted-foreground",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function groupLabel(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "This week";
  return "Earlier";
}

interface NotificationBellProps {
  initialCount: number;
}

export function NotificationBell({ initialCount }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(initialCount);
  const [loaded, setLoaded] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  async function handleOpen() {
    setOpen((v) => !v);
    if (!loaded) {
      const data = await fetchNotifications();
      setNotifications(data);
      setUnread(data.filter((n) => !n.read_at).length);
      setLoaded(true);
    }
  }

  async function handleRead(n: Notification) {
    if (!n.read_at) {
      startTransition(async () => {
        await markNotificationRead(n.id);
        setNotifications((prev) =>
          prev.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)
        );
        setUnread((c) => Math.max(0, c - 1));
      });
    }
    setOpen(false);
  }

  async function handleMarkAll() {
    startTransition(async () => {
      await markAllRead();
      setNotifications((prev) =>
        prev.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() }))
      );
      setUnread(0);
    });
  }

  // Group notifications by day label
  const groups: { label: string; items: Notification[] }[] = [];
  for (const n of notifications) {
    const label = groupLabel(n.created_at);
    const existing = groups.find((g) => g.label === label);
    if (existing) existing.items.push(n);
    else groups.push({ label, items: [n] });
  }

  return (
    <div ref={ref} className="relative">
      {/* Bell button */}
      <button
        onClick={handleOpen}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Notifications"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-[360px] rounded-2xl border border-border bg-popover shadow-2xl z-50 overflow-hidden animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150">

          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold tracking-tight">Notifications</h3>
              {unread > 0 && (
                <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold leading-none">
                  {unread}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={pending}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="h-px bg-border mx-4" />

          {/* Body */}
          <div className="max-h-[420px] overflow-y-auto">
            {!loaded ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
                <p className="text-xs text-muted-foreground">Loading…</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                  <Bell className="h-5 w-5 text-muted-foreground/50" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium">All caught up</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">No notifications yet</p>
                </div>
              </div>
            ) : (
              <div className="py-2">
                {groups.map((group) => (
                  <div key={group.label}>
                    <p className="px-4 py-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/60">
                      {group.label}
                    </p>
                    {group.items.map((n) => (
                      <NotificationRow
                        key={n.id}
                        n={n}
                        onRead={handleRead}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <>
              <div className="h-px bg-border mx-4" />
              <div className="px-4 py-3">
                <Link
                  href="/notifications"
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  View all notifications
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function NotificationRow({
  n,
  onRead,
}: {
  n: Notification;
  onRead: (n: Notification) => void;
}) {
  const cfg = iconConfig[n.type] ?? fallbackIcon;
  const Icon = cfg.icon;
  const isUnread = !n.read_at;

  const inner = (
    <div className={`relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent/50 cursor-pointer ${isUnread ? "bg-primary/[0.03] dark:bg-primary/[0.06]" : ""}`}>
      {/* Unread accent bar */}
      {isUnread && (
        <span className="absolute left-0 top-3 bottom-3 w-0.5 rounded-r-full bg-primary" />
      )}

      {/* Icon */}
      <div className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl ${cfg.bg}`}>
        <Icon className={`h-4 w-4 ${cfg.color}`} strokeWidth={1.75} />
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0 pr-2">
        <p className={`text-sm leading-snug ${isUnread ? "font-medium text-foreground" : "text-muted-foreground"}`}>
          {n.title}
        </p>
        {n.body && (
          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">{n.body}</p>
        )}
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground/50">{timeAgo(n.created_at)}</span>
          {n.source === "claude_ai" && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-950/40 px-1.5 py-0.5 text-[10px] font-medium text-violet-400 leading-none">
              <Sparkles className="h-2.5 w-2.5" />
              AI
            </span>
          )}
        </div>
      </div>

      {/* Unread dot */}
      {isUnread && (
        <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary" />
      )}
    </div>
  );

  if (n.link) {
    return (
      <Link href={n.link} onClick={() => onRead(n)} className="block">
        {inner}
      </Link>
    );
  }

  return <div onClick={() => onRead(n)}>{inner}</div>;
}
