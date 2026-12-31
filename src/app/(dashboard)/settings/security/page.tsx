import Link from "next/link";
import { Shield, KeyRound, Users, Clock, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils/dates";

const ACTION_LABELS: Record<string, string> = {
  INSERT: "Created",
  UPDATE: "Updated",
  DELETE: "Deleted",
};

const ENTITY_LABELS: Record<string, string> = {
  invoices: "invoice",
  proposals: "proposal",
  payments: "payment",
  clients: "client",
  expenses: "expense",
  recurring_invoices: "recurring invoice",
};

function describeLog(action: string, entityType: string): string {
  const verb = ACTION_LABELS[action] ?? action;
  const entity = ENTITY_LABELS[entityType] ?? entityType.replace(/_/g, " ");
  return `${verb} ${entity}`;
}

export default async function SecuritySettingsPage() {
  const profile = await requirePermission("settings:company");
  const supabase = await createClient();
  const admin = createAdminClient();

  const [teamMembersResult, activityResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, is_active, created_at")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: true }),
    admin
      .from("activity_logs")
      .select("id, action, entity_type, created_at, user:profiles!activity_logs_user_id_fkey(full_name)")
      .eq("company_id", profile.company_id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const members = teamMembersResult.data ?? [];
  type LogRow = {
    id: string;
    action: string;
    entity_type: string;
    created_at: string;
    user: { full_name: string }[] | { full_name: string } | null;
  };
  const activityLogs = (activityResult.data ?? []) as unknown as LogRow[];
  function logUserName(log: LogRow): string {
    if (!log.user) return "System";
    if (Array.isArray(log.user)) return log.user[0]?.full_name ?? "System";
    return log.user.full_name;
  }
  const activeCount = members.filter((m) => m.is_active).length;
  const inactiveCount = members.filter((m) => !m.is_active).length;

  const roleCounts = members.reduce(
    (acc, m) => {
      if (m.is_active) {
        acc[m.role] = (acc[m.role] || 0) + 1;
      }
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security</h1>
        <p className="text-sm text-muted-foreground">
          Account overview and security information.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent className="flex items-start gap-3 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Active Users</p>
              <p className="text-lg font-semibold">{activeCount}</p>
              {inactiveCount > 0 && (
                <p className="text-xs text-muted-foreground">
                  {inactiveCount} deactivated
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start gap-3 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Shield className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Roles in Use</p>
              <div className="mt-1 space-y-0.5">
                {Object.entries(roleCounts).map(([role, count]) => (
                  <p key={role} className="text-sm">
                    <span className="capitalize">{role}</span>:{" "}
                    <span className="font-medium">{count}</span>
                  </p>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start gap-3 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Your Account</p>
              <p className="text-sm font-medium">{profile.full_name}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {profile.role} · joined {formatDate(profile.created_at)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Security Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <KeyRound className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Change Password</p>
                <p className="text-xs text-muted-foreground">
                  Update your account password from your profile settings.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/settings/profile" />}
            >
              Go to Profile
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Manage Team</p>
                <p className="text-xs text-muted-foreground">
                  Invite or deactivate users and manage role assignments.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/settings/users" />}
            >
              Manage Users
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How Your Data Is Protected</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="flex gap-3">
            <span className="mt-0.5 text-base leading-none">🔒</span>
            <p>
              <span className="font-medium text-foreground">Your data stays private.</span>{" "}
              Only people in your team can see your company&apos;s records. No other business can access your invoices, clients, or proposals.
            </p>
          </div>
          <div className="flex gap-3">
            <span className="mt-0.5 text-base leading-none">👥</span>
            <p>
              <span className="font-medium text-foreground">Roles control what each person can do.</span>{" "}
              Owners approve proposals and manage billing. Admins handle day-to-day work. Employees can create and edit but not approve or delete.
            </p>
          </div>
          <div className="flex gap-3">
            <span className="mt-0.5 text-base leading-none">🧮</span>
            <p>
              <span className="font-medium text-foreground">Invoice amounts are always verified on our servers.</span>{" "}
              Totals are recalculated on every save — no one can manipulate a figure by editing the page.
            </p>
          </div>
          <div className="flex gap-3">
            <span className="mt-0.5 text-base leading-none">🔑</span>
            <p>
              <span className="font-medium text-foreground">Your credentials are stored securely.</span>{" "}
              Payment gateway keys and account secrets never leave our servers. They are never visible in your browser.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">Activity Log</CardTitle>
        </CardHeader>
        <CardContent>
          {activityLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {activityLogs.map((log) => (
                <div key={log.id} className="flex items-baseline justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium capitalize">
                      {describeLog(log.action, log.entity_type)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      by {logUserName(log)}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-muted-foreground">
                    {formatDate(log.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Showing the last {activityLogs.length} event{activityLogs.length !== 1 ? "s" : ""}.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
