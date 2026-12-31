"use client";

import { useState } from "react";
import { updateProfile, updatePassword } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { Profile } from "@/types";

function StatusMessage({
  success,
  error,
}: {
  success: boolean;
  error: string | null;
}) {
  if (success) {
    return <p className="text-sm text-green-600 dark:text-green-400">Saved successfully.</p>;
  }
  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  return null;
}

export function ProfileForm({ profile }: { profile: Profile }) {
  return (
    <div className="space-y-6">
      <PersonalInfoCard profile={profile} />
      <ChangePasswordCard />
    </div>
  );
}

function PersonalInfoCard({ profile }: { profile: Profile }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    const result = await updateProfile(new FormData(e.currentTarget));
    setLoading(false);

    if (result.success) {
      setSuccess(true);
    } else {
      setError(result.error ?? "Failed to save.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Personal Information</h2>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="full_name">Full Name *</Label>
              <Input
                id="full_name"
                name="full_name"
                defaultValue={profile.full_name}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={profile.email} disabled />
              <p className="text-xs text-muted-foreground">
                Contact the owner to change your email.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                name="phone"
                defaultValue={profile.phone ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <div className="flex h-9 items-center">
                <Badge variant="secondary">{profile.role}</Badge>
              </div>
            </div>
          </div>

          <StatusMessage success={success} error={error} />

          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    const result = await updatePassword(new FormData(e.currentTarget));
    setLoading(false);

    if (result.success) {
      setSuccess(true);
      e.currentTarget.reset();
    } else {
      setError(result.error ?? "Failed to update password.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Change Password</h2>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new_password">New Password</Label>
              <Input
                id="new_password"
                name="new_password"
                type="password"
                minLength={10}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirm Password</Label>
              <Input
                id="confirm_password"
                name="confirm_password"
                type="password"
                minLength={10}
                required
              />
            </div>
          </div>

          <StatusMessage success={success} error={error} />

          <Button type="submit" disabled={loading}>
            {loading ? "Updating..." : "Update Password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
