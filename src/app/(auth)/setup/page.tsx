import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "./setup-form";

export default async function SetupPage() {
  // Block logged-in users
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) redirect("/dashboard");

  // Block access once a company already exists — setup is one-time only
  const admin = createAdminClient();
  const { count } = await admin
    .from("companies")
    .select("*", { count: "exact", head: true });
  if (count && count > 0) redirect("/login");

  return <SetupForm />;
}
