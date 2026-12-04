import { getAuthenticatedProfile } from "@/lib/auth/guard";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const profile = await getAuthenticatedProfile();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Your Profile</h1>
        <p className="text-sm text-muted-foreground">
          Update your personal information and password.
        </p>
      </div>
      <ProfileForm profile={profile} />
    </div>
  );
}
