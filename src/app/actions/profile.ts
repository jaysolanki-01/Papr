"use server";

import { passwordSchema } from "@/lib/validations/auth";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPasswordChangedEmail } from "@/lib/mail/lifecycle-sender";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedProfile } from "@/lib/auth/guard";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function updateProfile(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  const supabase = await createClient();

  const fullName = formData.get("full_name") as string;
  const phone = formData.get("phone") as string | null;

  if (!fullName) {
    return { success: false, error: "Full name is required." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      phone: phone || null,
    })
    .eq("id", profile.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/settings/profile");
  revalidatePath("/", "layout");
  updateTag(`profile:${profile.id}`);
  return { success: true };
}

export async function updatePassword(formData: FormData): Promise<ActionResult> {
  const me = await getAuthenticatedProfile();
  const supabase = await createClient();

  const newPassword = formData.get("new_password") as string;
  const confirmPassword = formData.get("confirm_password") as string;

  const policy = passwordSchema.safeParse(newPassword ?? "");
  if (!policy.success) {
    return {
      success: false,
      error: "Password must be at least 10 characters and include a lowercase letter, an uppercase letter and a number.",
    };
  }

  if (newPassword !== confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });

  if (error) {
    return { success: false, error: error.message };
  }

  // Security notice. Runs after the response, never blocks or fails the password change.
  after(async () => {
    try {
      await sendPasswordChangedEmail(createAdminClient(), { userId: me.id, email: me.email, fullName: me.full_name, companyId: me.company_id });
    } catch {
      console.error("[mail] password-changed email failed");
    }
  });

  return { success: true };
}
