"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import { Bell } from "lucide-react";
import Link from "next/link";
import {
  fetchNotifications,
  markNotificationRead,
  markAllRead,
  type Notification,
} from "@/app/actions/notifications";

const iconMap: Record<string, string> = {
  proposal_submitted: "📋",
  proposal_approved: "✅",
  proposal_rejected: "❌",
  proposal_sent: "📤",
  proposal_accepted: "🤝",
  proposal_changes_requested: "✏️",
  invoice_created: "🧾",
  invoice_paid: "💰",
  payment_recorded: "💵",
  expense_added: "🧾",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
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
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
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
          prev.map((x) =>
            x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x
          )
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

  return (
    <div ref={ref} className="relative">
      <button
        onClick={handleOpen}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Notifications"
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white leading-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-border bg-popover shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unread > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={pending}
                className="text-xs text-primary hover:underline disabled:opacity-50"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto divide-y divide-border">
            {!loaded ? (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No notifications yet</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex gap-3 px-4 py-3 transition-colors hover:bg-accent/50 cursor-pointer ${
                    !n.read_at ? "bg-primary/5" : ""
                  }`}
                  onClick={() => handleRead(n)}
                >
                  {n.link ? (
                    <Link href={n.link} className="flex gap-3 w-full" onClick={(e) => e.stopPropagation()}>
                      <NotificationRow n={n} />
                    </Link>
                  ) : (
                    <NotificationRow n={n} />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationRow({ n }: { n: Notification }) {
  return (
    <>
      <span className="mt-0.5 text-lg leading-none flex-shrink-0">
        {iconMap[n.type] ?? "🔔"}
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug ${!n.read_at ? "font-medium" : "text-muted-foreground"}`}>
          {n.title}
        </p>
        {n.body && (
          <p className="mt-0.5 text-xs text-muted-foreground truncate">{n.body}</p>
        )}
        <div className="mt-1 flex items-center gap-1.5">
          <p className="text-[11px] text-muted-foreground/60">{timeAgo(n.created_at)}</p>
          {n.source === "claude_ai" && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-950/40 px-1.5 py-0.5 text-[10px] font-medium text-violet-400">
              ✦ Claude AI
            </span>
          )}
        </div>
      </div>
      {!n.read_at && (
        <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-primary" />
      )}
    </>
  );
}
