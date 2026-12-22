import { z } from "zod";
export declare const invoiceTools: ({
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        status: z.ZodOptional<z.ZodEnum<["draft", "issued", "partially_paid", "paid", "overdue", "cancelled"]>>;
        client_id: z.ZodOptional<z.ZodString>;
        from_date: z.ZodOptional<z.ZodString>;
        to_date: z.ZodOptional<z.ZodString>;
        limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        limit: number;
        status?: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "cancelled" | undefined;
        client_id?: string | undefined;
        from_date?: string | undefined;
        to_date?: string | undefined;
    }, {
        limit?: number | undefined;
        status?: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "cancelled" | undefined;
        client_id?: string | undefined;
        from_date?: string | undefined;
        to_date?: string | undefined;
    }>;
    handler(input: {
        status?: string;
        client_id?: string;
        from_date?: string;
        to_date?: string;
        limit?: number;
    }): Promise<{
        id: any;
        number: any;
        date: any;
        due_date: any;
        status: any;
        client: any;
        total: string;
        paid: string;
        outstanding: string;
    }[]>;
} | {
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        invoice_id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        invoice_id: string;
    }, {
        invoice_id: string;
    }>;
    handler(input: {
        invoice_id: string;
    }): Promise<any>;
} | {
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        from_date: z.ZodOptional<z.ZodString>;
        to_date: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        from_date?: string | undefined;
        to_date?: string | undefined;
    }, {
        from_date?: string | undefined;
        to_date?: string | undefined;
    }>;
    handler(input: {
        from_date?: string;
        to_date?: string;
    }): Promise<{
        total_invoiced: string;
        total_collected: string;
        total_outstanding: string;
        count_by_status: Record<string, number>;
        total_invoices: number;
    }>;
})[];
//# sourceMappingURL=invoices.d.ts.map