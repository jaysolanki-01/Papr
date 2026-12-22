import { SupabaseClient } from "@supabase/supabase-js";
export interface PaprConfig {
    supabaseUrl: string;
    supabaseAnonKey: string;
    email: string;
    password: string;
}
export declare function getConfig(): PaprConfig;
interface PaprSession {
    supabase: SupabaseClient<any>;
    companyId: string;
}
export declare function getSupabase(): Promise<PaprSession>;
export declare function formatINR(paise: number): string;
export {};
//# sourceMappingURL=client.d.ts.map