"use server";

import { redirect } from "next/navigation";
import { loginUrl } from "@/config/auth";
import { createClient } from "@/lib/supabase/server";

/** Ends the session on the server (clearing the shared cookie) and returns to the website sign-in. */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(loginUrl());
}
