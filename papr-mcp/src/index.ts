#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z, ZodError } from "zod";

import { clientTools } from "./tools/clients.js";
import { invoiceTools } from "./tools/invoices.js";
import { proposalTools } from "./tools/proposals.js";
import { expenseTools } from "./tools/expenses.js";
import { paymentTools } from "./tools/payments.js";

const ALL_TOOLS = [
  ...clientTools,
  ...invoiceTools,
  ...proposalTools,
  ...expenseTools,
  ...paymentTools,
];

const server = new Server(
  { name: "papr-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// List all available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: ALL_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: {
      type: "object" as const,
      properties: Object.fromEntries(
        Object.entries(tool.inputSchema.shape).map(([key, schema]) => {
          const s = schema as z.ZodTypeAny;
          const description = (s as any)._def?.description ?? undefined;
          const type = getZodType(s);
          return [key, { type, description }];
        })
      ),
      required: Object.entries(tool.inputSchema.shape)
        .filter(([, schema]) => !(schema instanceof z.ZodOptional) && !(schema instanceof z.ZodDefault))
        .map(([key]) => key),
    },
  })),
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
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
    const result = await tool.handler(parsed as any);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (err) {
    const message =
      err instanceof ZodError
        ? `Invalid input: ${err.issues.map((e: { path: (string|number)[]; message: string }) => `${e.path.join(".")}: ${e.message}`).join(", ")}`
        : err instanceof Error
        ? err.message
        : String(err);

    return {
      content: [{ type: "text", text: `Error: ${message}` }],
      isError: true,
    };
  }
});

function getZodType(schema: z.ZodTypeAny): string {
  if (schema instanceof z.ZodString) return "string";
  if (schema instanceof z.ZodNumber) return "number";
  if (schema instanceof z.ZodBoolean) return "boolean";
  if (schema instanceof z.ZodOptional) return getZodType(schema.unwrap() as z.ZodTypeAny);
  if (schema instanceof z.ZodDefault) return getZodType(schema._def.innerType as z.ZodTypeAny);
  if (schema instanceof z.ZodEnum) return "string";
  return "string";
}

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Papr MCP server running (stdio)");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
