import {
  LayoutDashboard,
  Users,
  Briefcase,
  FileText,
  Receipt,
  CreditCard,
  Wallet,
  BarChart3,
  Settings,
  Trash2,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  roles: readonly string[];
  children?: NavItem[];
};

export const mainNavItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["super_admin", "owner", "admin", "employee", "accountant"],
  },
  {
    title: "Clients",
    href: "/clients",
    icon: Users,
    roles: ["super_admin", "owner", "admin", "employee"],
  },
  {
    title: "Services",
    href: "/services",
    icon: Briefcase,
    roles: ["super_admin", "owner", "admin"],
  },
  {
    title: "Proposals",
    href: "/proposals",
    icon: FileText,
    roles: ["super_admin", "owner", "admin", "employee"],
  },
  {
    title: "Invoices",
    href: "/invoices",
    icon: Receipt,
    roles: ["super_admin", "owner", "admin", "accountant"],
  },
  {
    title: "Recurring",
    href: "/recurring",
    icon: RefreshCw,
    roles: ["super_admin", "owner", "admin", "accountant"],
  },
  {
    title: "Payments",
    href: "/payments",
    icon: CreditCard,
    roles: ["super_admin", "owner", "accountant"],
  },
  {
    title: "Expenses",
    href: "/expenses",
    icon: Wallet,
    roles: ["super_admin", "owner", "accountant"],
  },
  {
    title: "Reports",
    href: "/reports",
    icon: BarChart3,
    roles: ["super_admin", "owner", "admin", "accountant"],
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["super_admin", "owner"],
  },
  {
    title: "Trash",
    href: "/trash",
    icon: Trash2,
    roles: ["super_admin", "owner"],
  },
];
