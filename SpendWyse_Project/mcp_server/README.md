# SpendWyse MCP server

Exposes a slice of SpendWyse's platform capabilities as [Model Context
Protocol](https://modelcontextprotocol.io) tools, so LLM agents (Claude
Desktop, Claude Code, any MCP client) and developers drive the **same service
layer** the REST API does — the tools call the existing models, Plaid client,
`sync_service`, and Stripe client directly, inside a Flask app context.

This is a first cut covering two integrations: **Plaid** (bank linking) and
**Stripe** (billing).

## Tools

| Tool | What it does | Side effects |
| --- | --- | --- |
| `plaid_list_items` | List the user's linked banks | read-only |
| `plaid_list_accounts` | List accounts across active banks | read-only (calls Plaid) |
| `plaid_create_link_token` | Create a Plaid Link token to start linking | none (calls Plaid) |
| `plaid_sync_transactions` | Pull + auto-tag latest transactions | **writes** DB |
| `stripe_get_subscription` | Current tier, trial, subscription | read-only |
| `stripe_create_checkout_session` | Checkout URL for a paid plan | none (calls Stripe) |
| `stripe_create_portal_session` | Customer-portal URL | none (calls Stripe) |
| `stripe_cancel_subscription` | Cancel at period end | **writes** Stripe + DB |

## Which user a tool acts on

Every tool acts on a single SpendWyse user:

1. the `user_email` argument, if the call passes one; otherwise
2. the account named by the `SPENDWYSE_MCP_USER_EMAIL` environment variable.

If neither is set, the tool returns a clear error instead of guessing.

## Prerequisites

The server imports the Flask app, so it needs the same environment the API
does — a populated `.env` (Postgres reachable, Plaid/Stripe keys set). Install
deps into the project venv:

```bash
./venv/bin/pip install -r requirements.txt
```

## Run it

From the `SpendWyse_Project` directory (so `.env` is picked up):

```bash
SPENDWYSE_MCP_USER_EMAIL=you@example.com ./venv/bin/python -m mcp_server.server
```

The server speaks MCP over **stdio**, so it is normally launched by an MCP
client rather than run by hand. The command above is useful mainly to confirm
it starts.

## Connect it to Claude Code

```bash
claude mcp add spendwyse -- \
  /absolute/path/to/SpendWyse_Project/venv/bin/python -m mcp_server.server
```

Set `SPENDWYSE_MCP_USER_EMAIL` in your `.env`, or pass `user_email` on each
tool call.

## Connect it to Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "spendwyse": {
      "command": "/absolute/path/to/SpendWyse_Project/venv/bin/python",
      "args": ["-m", "mcp_server.server"],
      "cwd": "/absolute/path/to/SpendWyse_Project",
      "env": { "SPENDWYSE_MCP_USER_EMAIL": "you@example.com" }
    }
  }
}
```

## Design note / next steps

The tools currently re-use the Plaid and Stripe **clients and models** but
inline the small amount of orchestration the REST routes also inline (e.g. the
per-bank loop in `plaid_list_accounts`). To make "one platform layer" literal,
the next step is to extract that orchestration into `app/plaid/` and
`app/subscriptions/` service functions that both the routes and these tools
call. Candidates to add next: `plaid_exchange_public_token`,
`plaid_remove_item`, and read tools for transactions/reports/spend-caps.
