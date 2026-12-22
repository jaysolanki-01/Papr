import { z } from "zod";
export declare const proposalTools: ({
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        status: z.ZodOptional<z.ZodEnum<["draft", "pending_approval", "approved", "changes_requested", "sent", "accepted", "rejected", "expired", "cancelled"]>>;
        client_id: z.ZodOptional<z.ZodString>;
        limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        limit: number;
        status?: "draft" | "cancelled" | "pending_approval" | "approved" | "changes_requested" | "sent" | "accepted" | "rejected" | "expired" | undefined;
        client_id?: string | undefined;
    }, {
        limit?: number | undefined;
        status?: "draft" | "cancelled" | "pending_approval" | "approved" | "changes_requested" | "sent" | "accepted" | "rejected" | "expired" | undefined;
        client_id?: string | undefined;
    }>;
    handler(input: {
        status?: string;
        client_id?: string;
        limit?: number;
    }): Promise<{
        id: any;
        number: any;
        title: any;
        date: any;
        expiry: any;
        status: any;
        total: string;
        client: any;
        company: any;
    }[]>;
} | {
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        proposal_id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        proposal_id: string;
    }, {
        proposal_id: string;
    }>;
    handler(input: {
        proposal_id: string;
    }): Promise<any>;
})[];
//# sourceMappingURL=proposals.d.ts.map