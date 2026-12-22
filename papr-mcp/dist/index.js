#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const zod_1 = require("zod");
const clients_js_1 = require("./tools/clients.js");
const invoices_js_1 = require("./tools/invoices.js");
const proposals_js_1 = require("./tools/proposals.js");
const expenses_js_1 = require("./tools/expenses.js");
const payments_js_1 = require("./tools/payments.js");
const ALL_TOOLS = [
    ...clients_js_1.clientTools,
    ...invoices_js_1.invoiceTools,
    ...proposals_js_1.proposalTools,
    ...expenses_js_1.expenseTools,
    ...payments_js_1.paymentTools,
];
const server = new index_js_1.Server({ name: "papr-mcp", version: "1.0.0" }, { capabilities: { tools: {} } });
// List all available tools
server.setRequestHandler(types_js_1.ListToolsRequestSchema, async () => ({
    tools: ALL_TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: {
            type: "object",
            properties: Object.fromEntries(Object.entries(tool.inputSchema.shape).map(([key, schema]) => {
                const s = schema;
                const description = s._def?.description ?? undefined;
                const type = getZodType(s);
                return [key, { type, description }];
            })),
            required: Object.entries(tool.inputSchema.shape)
                .filter(([, schema]) => !(schema instanceof zod_1.z.ZodOptional) && !(schema instanceof zod_1.z.ZodDefault))
                .map(([key]) => key),
        },
    })),
}));
// Handle tool calls
server.setRequestHandler(types_js_1.CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = ALL_TOOLS.find((t) => t.name === name);
    if (!tool) {
        return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
        };
    }
    try {
        const parsed = tool.inputSchema.parse(args ?? {});
        const result = await tool.handler(parsed);
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    }
    catch (err) {
        const message = err instanceof zod_1.ZodError
            ? `Invalid input: ${err.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`
            : err instanceof Error
                ? err.message
                : String(err);
        return {
            content: [{ type: "text", text: `Error: ${message}` }],
            isError: true,
        };
    }
});
function getZodType(schema) {
    if (schema instanceof zod_1.z.ZodString)
        return "string";
    if (schema instanceof zod_1.z.ZodNumber)
        return "number";
    if (schema instanceof zod_1.z.ZodBoolean)
        return "boolean";
    if (schema instanceof zod_1.z.ZodOptional)
        return getZodType(schema.unwrap());
    if (schema instanceof zod_1.z.ZodDefault)
        return getZodType(schema._def.innerType);
    if (schema instanceof zod_1.z.ZodEnum)
        return "string";
    return "string";
}
async function main() {
    const transport = new stdio_js_1.StdioServerTransport();
    await server.connect(transport);
    console.error("Papr MCP server running (stdio)");
}
main().catch((err) => {
    console.error("Fatal:", err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map