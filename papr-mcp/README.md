# Papr MCP Server

Connect your [Papr](https://papr.sarvopaya.com) account to Claude — query invoices, proposals, clients, expenses and payments in natural language.

## Tools

| Tool | What it does |
|---|---|
| `list_clients` | List all clients, search by name |
| `get_client` | Full details of one client |
| `list_invoices` | List invoices, filter by status/client/date |
| `get_invoice` | Full invoice with line items |
| `get_invoice_summary` | Total invoiced, collected, outstanding |
| `list_proposals` | List proposals by status/client |
| `get_proposal` | Full proposal with line items and content |
| `list_expenses` | List expenses, filter by category/date |
| `get_expense_summary` | Totals grouped by category |
| `list_payments` | List payments by client/date |

## Setup

### 1. Install (once published)

```bash
<<<<<<< HEAD
npm install -g @papr/mcp
=======
npm install -g papr-mcp
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
```

Or run directly with npx (no install needed):

```bash
<<<<<<< HEAD
npx @papr/mcp
=======
npx papr-mcp
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
```

### 2. Configure Claude Desktop

Add this to your `claude_desktop_config.json`:

**Mac:** `~/Library/Application Support/Claude/claude_desktop_config.json`  
**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "papr": {
      "command": "npx",
<<<<<<< HEAD
      "args": ["@papr/mcp"],
=======
      "args": ["papr-mcp"],
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
      "env": {
        "PAPR_SUPABASE_URL": "https://your-project.supabase.co",
        "PAPR_SUPABASE_ANON_KEY": "your-anon-key",
        "PAPR_EMAIL": "your@email.com",
        "PAPR_PASSWORD": "your-password"
      }
    }
  }
}
```

### 3. Configure Claude Code

```bash
claude mcp add papr \
  -e PAPR_SUPABASE_URL=https://your-project.supabase.co \
  -e PAPR_SUPABASE_ANON_KEY=your-anon-key \
  -e PAPR_EMAIL=your@email.com \
  -e PAPR_PASSWORD=your-password \
<<<<<<< HEAD
  -- npx @papr/mcp
=======
  -- npx papr-mcp
>>>>>>> f89d89cdb3b8d6e8a7d2d34e54fc99cbc2810602
```

### Environment Variables

| Variable | Description |
|---|---|
| `PAPR_SUPABASE_URL` | Your Supabase project URL |
| `PAPR_SUPABASE_ANON_KEY` | Your Supabase anon (public) key |
| `PAPR_EMAIL` | Your Papr login email |
| `PAPR_PASSWORD` | Your Papr login password |

## Example Prompts

Once connected, you can ask Claude:

- *"Show me all overdue invoices"*
- *"What's my total revenue this month?"*
- *"List all proposals sent to Acme Corp"*
- *"How much did I spend on software this quarter?"*
- *"Show me all payments received in December"*
- *"Which clients have outstanding balances?"*

## Development

```bash
git clone https://github.com/jaysolanki-01/papr-mcp
cd papr-mcp
npm install
npm run build
```

Test locally:

```bash
PAPR_SUPABASE_URL=... PAPR_SUPABASE_ANON_KEY=... PAPR_EMAIL=... PAPR_PASSWORD=... node dist/index.js
```
