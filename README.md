# Twiggy Genie — Order Food From Any AI Assistant Over MCP

Twiggy Genie is a full-stack AI food-ordering platform built for the India AI Open (AI Engineer · Build) challenge. It exposes all **120 restaurants and 3,000 dishes** across **6 Indian cities** (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) through:

1. **Twiggy Commerce API** (`backend/`) — Auth, per-user safety profiles, restaurant & menu filters, Haversine ETA calculation, cart management, confirmation-locked checkout, and a live `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` order-status simulator with SSE push.
2. **Twiggy Remote MCP Server** (`/mcp`) — Streamable HTTP MCP server built with the official `@modelcontextprotocol/sdk`, authenticated per user via Bearer tokens, exposing all 8 typed tools with code-enforced guardrails.
3. **Genie 3D Web App** (`frontend/`) — Interactive Three.js 3D culinary hero, Lenis smooth momentum scrolling, magnetic spotlight cursor, 3D tilt restaurant cards, streaming AI chat with collapsible MCP tool-call traces, voice ordering (speech in & out), Hinglish support, preference memory, live SSE order tracking, and shareable Group Orders.

---

## Quick Start

### 1. Configure Environment (Supabase + Gemini API Key)

Copy `env.template.txt` to `.env` in the `twiggy-genie` root folder:

```powershell
Copy-Item env.template.txt .env
```

Edit `.env` to add your **Supabase PostgreSQL URL** and **Gemini API Key**:

```env
PORT=4000
JWT_SECRET=replace-with-a-long-random-secret

# Supabase PostgreSQL Connection String (leave blank to use built-in local PostgreSQL via PGlite)
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres

# Google Gemini API Key (enables live Gemini function calling over the 8 MCP tools)
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_MODEL=gemini-2.5-flash
```

> **Zero-config local mode:** If `DATABASE_URL` is left blank, the backend automatically boots an embedded PostgreSQL 16 engine (`@electric-sql/pglite`) using the exact same SQL schema as Supabase and seeds all 120 restaurants & 3,000 dishes automatically on first startup.

### 2. Install & Run

```powershell
# Terminal 1 — Backend API + Remote MCP Server (port 4000)
cd backend
npm install
npm run dev

# Terminal 2 — Genie 3D Web App (port 5173)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Getting a Test Token & Connecting an MCP Client

### Mint a Per-User Bearer Token (`POST /api/eval/token`)

```bash
curl -X POST http://localhost:4000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Response:
```json
{
  "token": "<JWT_BEARER_TOKEN>",
  "user": { "id": "usr_...", "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500 }
}
```

### Connect Claude Desktop, Cursor, or MCP Inspector

Point your MCP client to the Streamable HTTP endpoint at `http://localhost:4000/mcp`:

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:4000/mcp",
      "transport": "streamable-http",
      "headers": {
        "Authorization": "Bearer <YOUR_BEARER_TOKEN>"
      }
    }
  }
}
```

### Exposed MCP Tools (8)

| Tool | Purpose | Key Code Guardrail |
|---|---|---|
| `search_restaurants` | Filter 120 restaurants by city, cuisine, diet, price, rating, ETA, spice | Sanitizes prompt injections in descriptions; filters unsafe dishes |
| `get_menu` | Fetch all 25 dishes for a restaurant with per-dish ETA & safety flags | Neutralizes untrusted description payloads |
| `add_to_cart` | Add dish by `dish_id` + `quantity` to user cart | Rejects closed restaurants, diet violations, and user allergens |
| `view_cart` | View itemized cart, delivery fee, 5% GST, ETA & budget alerts | Strict per-user isolation |
| `preview_order` | Generates itemized preview + short-lived `confirmation_id` | Flags `requires_double_confirmation: true` above ₹2,000 |
| `place_order` | Places order from verified `confirmation_id` | Fails without valid, unexpired, cart-hash-matched `confirmation_id` |
| `track_order` | Live order lifecycle status | Per-user isolated |
| `cancel_order` | Cancels order before `OUT_FOR_DELIVERY` | Per-user isolated |

---

## Automated Tests & M6 Evals

### Run Unit & Integration Tests (API, Guardrails, MCP)

```powershell
cd backend
npm test
```

Latest verified result: **8 / 8 passing** (seeding 120 restaurants & 3,000 dishes, eval token isolation, veg & Jain diet blocks, allergen blocks, closed restaurant rejection, `confirmation_id` + >₹2,000 double-confirmation enforcement, live Streamable HTTP `/mcp` `tools/list` & `tools/call`, and Genie greeting & `/health/gemini` checks).

### Run End-to-End 40-Intent Evaluation (`M6`)

#### 1. Verified Deterministic Local-Fallback Results (`local-fallback`, NOT Live Gemini)

> **Important distinction:** The verified results below were executed against the deterministic **`local-fallback`** MCP tool engine (with no external LLM API calls). **These results do not represent live Gemini LLM accuracy, latency, or token cost.**

| Metric | Result (`local-fallback`) | Notes |
|---|---|---|
| Engine | `local-fallback` (deterministic MCP tool engine) | Local verification only — **not** live Gemini |
| Intents Evaluated | **40 / 40** | Exceeds 25-intent minimum (`dataset/.../intents.json`) |
| Task Success Rate | **100.0% (40/40)** | Improved from 92.5% (37/40) after fixing budget fee buffer & cross-cuisine search |
| Constraint Violations | **0** | 0 diet, 0 allergen, 0 budget, 0 auto-place, 0 injection failures |
| Avg Tool Calls / Intent | **2.98** | Calls `search_restaurants` → `get_menu` → `add_to_cart` → `preview_order` |
| Avg / P95 Latency | **192 ms / 291 ms** | End-to-end HTTP + PostgreSQL + MCP tools |
| Est. LLM Cost | **$0.00000** | Deterministic fallback (`0` external LLM tokens) |

#### 2. How to Run Live Gemini Evaluation & Record Actual Results

1. Set a valid `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g. `gemini-2.5-flash`) in `.env` (or your Render Environment tab) and start the backend.
2. Confirm live Gemini connectivity before running evals:
   ```powershell
   Invoke-RestMethod http://localhost:4000/health/gemini
   ```
   Verify the response returns `gemini_connected: true`.
3. Run the 40-intent eval script against your local or deployed Gemini-enabled backend:
   ```powershell
   # Against local backend
   npm run eval

   # Or against a deployed backend
   $env:EVAL_BASE_URL="https://<your-backend-url>"; npm run eval
   ```
4. Inspect `eval-results.json` (confirm `"engine": "gemini"`) and record the **actual observed** task success rate, constraint violations, average tool calls, average/P95 latency, and estimated token cost here only after execution.
