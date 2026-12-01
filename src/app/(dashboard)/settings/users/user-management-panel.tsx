"use client";

import { useState } from "react";
import {
  inviteUser,
  updateUserRole,
  toggleUserActive,
} from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Profile, UserRole } from "@/types";

const roleBadgeVariant: Record<string, "default" | "secondary" | "outline"> = {
  owner: "default",
  admin: "secondary",
  employee: "outline",
  accountant: "outline",
};

export function UserManagementPanel({
  currentUser,
  members,
}: {
  currentUser: Profile;
  members: Profile[];
}) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const isOwner = currentUser.role === "owner";

  async function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setInviteLoading(true);
    setInviteError(null);
    setInviteSuccess(false);

    const result = await inviteUser(new FormData(e.currentTarget));
    setInviteLoading(false);

    if (result.success) {
      setInviteSuccess(true);
      setTimeout(() => {
        setInviteOpen(false);
        setInviteSuccess(false);
      }, 1500);
    } else {
      setInviteError(result.error ?? "Failed to invite user.");
    }
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    await updateUserRole(userId, newRole);
  }

  async function handleToggleActive(userId: string, isActive: boolean) {
    await toggleUserActive(userId, isActive);
  }

  return (
    <div className="space-y-4">
      {isOwner && (
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger render={<Button />}>
            Invite Team Member
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Team Member</DialogTitle>
            </DialogHeader>
            {inviteSuccess ? (
              <p className="py-4 text-center text-sm text-green-600 dark:text-green-400">
                User invited successfully! They can sign in with their email.
              </p>
            ) : (
              <form onSubmit={handleInvite} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input id="full_name" name="full_name" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite_email">Email</Label>
                  <Input
                    id="invite_email"
                    name="email"
                    type="email"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <select
                    id="role"
                    name="role"
                    defaultValue="employee"
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="admin">Admin</option>
                    <option value="employee">Employee</option>
                    <option value="accountant">Accountant</option>
                  </select>
                </div>

                {inviteError && (
                  <p className="text-sm text-destructive">{inviteError}</p>
                )}

                <Button type="submit" className="w-full" disabled={inviteLoading}>
                  {inviteLoading ? "Inviting..." : "Invite"}
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-lg font-medium">Team Members</h2>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                {isOwner && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">
                    {member.full_name}
                    {member.id === currentUser.id && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (You)
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{member.email}</TableCell>
                  <TableCell>
                    {isOwner && member.id !== currentUser.id && member.role !== "owner" ? (
                      <select
                        value={member.role}
                        onChange={(e) =>
                          handleRoleChange(
                            member.id,
                            e.target.value as UserRole
                          )
                        }
                        className="rounded border border-input bg-transparent px-2 py-1 text-sm"
                      >
                        <option value="admin">Admin</option>
                        <option value="employee">Employee</option>
                        <option value="accountant">Accountant</option>
                      </select>
                    ) : (
                      <Badge variant={roleBadgeVariant[member.role] ?? "outline"}>
                        {member.role}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.is_active ? "default" : "secondary"}>
                      {member.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  {isOwner && (
                    <TableCell className="text-right">
                      {member.id !== currentUser.id &&
                        member.role !== "owner" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              handleToggleActive(member.id, !member.is_active)
                            }
                          >
                            {member.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
