import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { hasPermission } from "@/lib/permissions/roles";
import type { UserRole } from "@/types";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Building2, Users, FileText, Shield, User, Plug, Bot, Scale } from "lucide-react";
const settingsLinks = [
  {
    title: "Company",
    description: "Company information, address, GSTIN, and PAN",
    href: "/settings/company",
    icon: Building2,
    permission: "settings:company" as const,
  },
  {
    title: "Users",
    description: "Invite team members and manage roles",
    href: "/settings/users",
    icon: Users,
    permission: "settings:users" as const,
  },
  {
    title: "Documents",
    description: "Invoice and proposal prefixes, terms, and notes",
    href: "/settings/documents",
    icon: FileText,
    permission: "settings:documents" as const,
  },
  {
    title: "Integrations",
    description: "Connect your SMTP email server and WhatsApp Business number",
    href: "/settings/integrations",
    icon: Plug,
    permission: "settings:company" as const,
  },
  {
    title: "Profile",
    description: "Your personal information and password",
    href: "/settings/profile",
    icon: User,
    permission: null,
  },
  {
    title: "Security",
    description: "Activity logs and security settings",
    href: "/settings/security",
    icon: Shield,
    permission: "settings:company" as const,
  },
  {
    title: "Legal",
    description: "Legal notice defaults for overdue payment recovery (India)",
    href: "/settings/legal",
    icon: Scale,
    permission: "legal:manage" as const,
  },
  {
    title: "Claude AI",
    description: "Connect Papr to Claude with your personal MCP access token",
    href: "/settings/claude",
    icon: Bot,
    permission: null,
  },
];

export default async function SettingsPage() {
  const profile = await getAuthenticatedProfile();
  const role = profile.role as UserRole;

  const visibleLinks = settingsLinks.filter(
    (link) => link.permission === null || hasPermission(role, link.permission)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure your business settings.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleLinks.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardContent className="flex items-start gap-4 pt-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <link.icon className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-medium">{link.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {link.description}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
