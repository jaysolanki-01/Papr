import { z } from "zod";
export declare const paymentTools: {
    name: string;
    description: string;
    inputSchema: z.ZodObject<{
        client_id: z.ZodOptional<z.ZodString>;
        from_date: z.ZodOptional<z.ZodString>;
        to_date: z.ZodOptional<z.ZodString>;
        limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        limit: number;
        client_id?: string | undefined;
        from_date?: string | undefined;
        to_date?: string | undefined;
    }, {
        limit?: number | undefined;
        client_id?: string | undefined;
        from_date?: string | undefined;
        to_date?: string | undefined;
    }>;
    handler(input: {
        client_id?: string;
        from_date?: string;
        to_date?: string;
        limit?: number;
    }): Promise<{
        id: any;
        date: any;
        amount: string;
        method: any;
        transaction_id: any;
        client: any;
        invoice: any;
        notes: any;
    }[]>;
}[];
//# sourceMappingURL=payments.d.ts.map