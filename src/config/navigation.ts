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
    roles: ["owner", "admin", "employee", "accountant"],
  },
  {
    title: "Clients",
    href: "/clients",
    icon: Users,
    roles: ["owner", "admin", "employee"],
  },
  {
    title: "Services",
    href: "/services",
    icon: Briefcase,
    roles: ["owner", "admin"],
  },
  {
    title: "Proposals",
    href: "/proposals",
    icon: FileText,
    roles: ["owner", "admin", "employee"],
  },
  {
    title: "Invoices",
    href: "/invoices",
    icon: Receipt,
    roles: ["owner", "admin", "accountant"],
  },
  {
    title: "Payments",
    href: "/payments",
    icon: CreditCard,
    roles: ["owner", "accountant"],
  },
  {
    title: "Expenses",
    href: "/expenses",
    icon: Wallet,
    roles: ["owner", "accountant"],
  },
  {
    title: "Reports",
    href: "/reports",
    icon: BarChart3,
    roles: ["owner", "admin", "accountant"],
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["owner"],
  },
];
