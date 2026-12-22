import { z } from "zod";
export declare const expenseTools: ({
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        category: z.ZodOptional<z.ZodString>;
        from_date: z.ZodOptional<z.ZodString>;
        to_date: z.ZodOptional<z.ZodString>;
        limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        limit: number;
        from_date?: string | undefined;
        to_date?: string | undefined;
        category?: string | undefined;
    }, {
        limit?: number | undefined;
        from_date?: string | undefined;
        to_date?: string | undefined;
        category?: string | undefined;
    }>;
    handler(input: {
        category?: string;
        from_date?: string;
        to_date?: string;
        limit?: number;
    }): Promise<{
        id: any;
        name: any;
        category: any;
        vendor: any;
        date: any;
        amount: string;
        gst: string;
        total: string;
        payment_method: any;
        notes: any;
    }[]>;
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
        total: string;
        count: number;
        by_category: {
            [k: string]: string;
        };
    }>;
})[];
//# sourceMappingURL=expenses.d.ts.map