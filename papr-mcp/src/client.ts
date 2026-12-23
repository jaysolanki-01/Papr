/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";

const PAPR_SUPABASE_URL = "https://pkeglbufrjtnzqguayqs.supabase.co";
const PAPR_SUPABASE_ANON_KEY = "sb_publishable_0bhBjD3_pRYHBgjixAXPtg_uegq-QiU";

export interface PaprConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  email: string;
  password: string;
}

export function getConfig(): PaprConfig {
  const email = process.env.PAPR_EMAIL;
  const password = process.env.PAPR_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "Missing env vars: PAPR_EMAIL, PAPR_PASSWORD"
    );
  }

  return {
    supabaseUrl: process.env.PAPR_SUPABASE_URL ?? PAPR_SUPABASE_URL,
    supabaseAnonKey: process.env.PAPR_SUPABASE_ANON_KEY ?? PAPR_SUPABASE_ANON_KEY,
    email,
    password,
  };
}

interface PaprSession {
  supabase: SupabaseClient<any>;
  companyId: string;
}

let _session: PaprSession | null = null;

export async function getSupabase(): Promise<PaprSession> {
  if (_session) return _session;

  const config = getConfig();
  const supabase: SupabaseClient<any> = createSupabaseClient(
    config.supabaseUrl,
    config.supabaseAnonKey
  );

  const { data, error } = await supabase.auth.signInWithPassword({
    email: config.email,
    password: config.password,
  });

  if (error || !data.user) {
    throw new Error(`Auth failed: ${error?.message ?? "Unknown"}`);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", data.user.id)
    .single();

  if (profileError || !profile) {
    throw new Error(`Profile load failed: ${profileError?.message ?? "Not found"}`);
  }

  _session = { supabase, companyId: profile.company_id as string };
  return _session;
}

export function formatINR(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
