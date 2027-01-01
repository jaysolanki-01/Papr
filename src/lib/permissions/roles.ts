import type { UserRole } from "@/types";

type Permission =
  | "dashboard:view"
  | "dashboard:view_financial"
  | "clients:create"
  | "clients:edit"
  | "clients:archive"
  | "clients:delete"
  | "clients:view_all"
  | "services:manage"
  | "services:view"
  | "proposals:create"
  | "proposals:edit_draft"
  | "proposals:submit"
  | "proposals:approve"
  | "proposals:mark_sent"
  | "proposals:view_all"
  | "invoices:create"
  | "invoices:edit_draft"
  | "invoices:issue"
  | "invoices:cancel"
  | "invoices:view"
  | "payments:record"
  | "payments:view"
  | "expenses:manage"
  | "expenses:view"
  | "reports:full"
  | "settings:company"
  | "settings:documents"
  | "settings:users"
  | "legal:manage"
  | "billing:manage";

const ALL_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "dashboard:view_financial",
  "clients:create",
  "clients:edit",
  "clients:archive",
  "clients:delete",
  "clients:view_all",
  "services:manage",
  "services:view",
  "proposals:create",
  "proposals:edit_draft",
  "proposals:submit",
  "proposals:approve",
  "proposals:mark_sent",
  "proposals:view_all",
  "invoices:create",
  "invoices:edit_draft",
  "invoices:issue",
  "invoices:cancel",
  "invoices:view",
  "payments:record",
  "payments:view",
  "expenses:manage",
  "expenses:view",
  "reports:full",
  "settings:company",
  "settings:documents",
  "settings:users",
  "legal:manage",
  "billing:manage",
];

const rolePermissions: Record<UserRole, readonly Permission[]> = {
  super_admin: ALL_PERMISSIONS,
  owner: [
    "dashboard:view",
    "dashboard:view_financial",
    "clients:create",
    "clients:edit",
    "clients:archive",
    "clients:delete",
    "clients:view_all",
    "services:manage",
    "services:view",
    "proposals:create",
    "proposals:edit_draft",
    "proposals:submit",
    "proposals:approve",
    "proposals:mark_sent",
    "proposals:view_all",
    "invoices:create",
    "invoices:edit_draft",
    "invoices:issue",
    "invoices:cancel",
    "invoices:view",
    "payments:record",
    "payments:view",
    "expenses:manage",
    "expenses:view",
    "reports:full",
    "settings:company",
    "settings:documents",
    "settings:users",
    "legal:manage",
    "billing:manage",
  ],
  admin: [
    "dashboard:view",
    "dashboard:view_financial",
    "clients:create",
    "clients:edit",
    "clients:archive",
    "clients:view_all",
    "services:manage",
    "services:view",
    "proposals:create",
    "proposals:edit_draft",
    "proposals:submit",
    "proposals:mark_sent",
    "proposals:view_all",
    "invoices:create",
    "invoices:edit_draft",
    "invoices:issue",
    "invoices:view",
    "expenses:view",
    "reports:full",
    "legal:manage",
    "billing:manage",
  ],
  employee: [
    "dashboard:view",
    "clients:create",
    "clients:edit",
    "services:view",
    "proposals:create",
    "proposals:edit_draft",
    "proposals:submit",
  ],
  accountant: [
    "dashboard:view",
    "dashboard:view_financial",
    "services:view",
    "invoices:create",
    "invoices:edit_draft",
    "invoices:issue",
    "invoices:view",
    "payments:record",
    "payments:view",
    "expenses:manage",
    "expenses:view",
    "reports:full",
  ],
} as const;

export function hasPermission(
  role: UserRole,
  permission: Permission
): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function getPermissions(role: UserRole): readonly Permission[] {
  return rolePermissions[role] ?? [];
}
