import { Suspense } from "react";
import { redirect } from "next/navigation";
import { loginUrl } from "@/config/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "./setup-form";

// With cacheComponents, reading cookies or the database must happen inside <Suspense>,
// otherwise Next.js tries to prerender this page at build time and the build fails.
async function SetupGate() {
  // Block logged-in users
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) redirect("/dashboard");

  // Block access once a company already exists. Setup is one-time only.
  // The admin client is used on purpose: a logged-out visitor cannot see any company rows through RLS.
  const admin = createAdminClient();
  const { count } = await admin
    .from("companies")
    .select("*", { count: "exact", head: true });
  if (count && count > 0) redirect(loginUrl());

  return <SetupForm />;
}

export default function SetupPage() {
  return (
    <Suspense fallback={null}>
      <SetupGate />
    </Suspense>
  );
}
