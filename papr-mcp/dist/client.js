"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
exports.getSupabase = getSupabase;
exports.formatINR = formatINR;
/* eslint-disable @typescript-eslint/no-explicit-any */
const supabase_js_1 = require("@supabase/supabase-js");
function getConfig() {
    const supabaseUrl = process.env.PAPR_SUPABASE_URL;
    const supabaseAnonKey = process.env.PAPR_SUPABASE_ANON_KEY;
    const email = process.env.PAPR_EMAIL;
    const password = process.env.PAPR_PASSWORD;
    if (!supabaseUrl || !supabaseAnonKey || !email || !password) {
        throw new Error("Missing env vars: PAPR_SUPABASE_URL, PAPR_SUPABASE_ANON_KEY, PAPR_EMAIL, PAPR_PASSWORD");
    }
    return { supabaseUrl, supabaseAnonKey, email, password };
}
let _session = null;
async function getSupabase() {
    if (_session)
        return _session;
    const config = getConfig();
    const supabase = (0, supabase_js_1.createClient)(config.supabaseUrl, config.supabaseAnonKey);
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
    _session = { supabase, companyId: profile.company_id };
    return _session;
}
function formatINR(paise) {
    return `₹${(paise / 100).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}
//# sourceMappingURL=client.js.map