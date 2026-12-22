import { z } from "zod";
export declare const clientTools: ({
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        search: z.ZodOptional<z.ZodString>;
        include_archived: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
        limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        include_archived: boolean;
        limit: number;
        search?: string | undefined;
    }, {
        search?: string | undefined;
        include_archived?: boolean | undefined;
        limit?: number | undefined;
    }>;
    handler(input: {
        search?: string;
        include_archived?: boolean;
        limit?: number;
    }): Promise<{
        id: any;
        name: any;
        company: any;
        email: any;
        phone: any;
        location: string | null;
        gstin: any;
        archived: any;
        created_at: any;
    }[]>;
} | {
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        client_id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        client_id: string;
    }, {
        client_id: string;
    }>;
    handler(input: {
        client_id: string;
    }): Promise<any>;
})[];
//# sourceMappingURL=clients.d.ts.map