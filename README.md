# Twiggy Genie — Order Food From Any AI Assistant Over MCP

Twiggy Genie is a full-stack AI food-ordering platform built for the India AI Open (AI Engineer · Build) challenge. It exposes **120 restaurants and 3,000 dishes** across **6 Indian cities** (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) through:

1. **Twiggy Commerce API** (`backend/`) — Auth, per-user safety profiles, restaurant & menu filters, Haversine ETA calculation, cart management, confirmation-locked checkout, shareable group orders, and a live `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` order-status simulator with SSE push.
2. **Twiggy Remote MCP Server** (`/mcp`) — Streamable HTTP MCP server built with `@modelcontextprotocol/sdk`, authenticated per user via JWT Bearer tokens, exposing 8 typed tools with server-side guardrails.
3. **Genie 3D Web App** (`frontend/`) — Interactive Three.js 3D culinary hero with rotating food showcases, Lenis smooth scrolling, 3D tilt restaurant cards, streaming AI chat with collapsible MCP tool-call traces, browser voice ordering (speech in & out), Hinglish support, preference memory, live SSE order tracking, and Group Orders.

---

## Quick Start

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the `twiggy-genie` root folder:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with your local or production values.

#### Backend Environment Variables (`backend/src/config.ts`, `backend/src/db/client.ts`)

| Variable | Scope | Required | Default | Purpose |
|---|---|---|---|---|
| `PORT` | Backend | Optional | `4000` | HTTP server port for Express API & `/mcp` |
| `NODE_ENV` | Backend | Optional | `development` | Runtime mode; in `production`, startup fails if `JWT_SECRET` is missing or weak |
| `JWT_SECRET` | Backend | **Required in production** | Local dev fallback | Signing secret for Bearer JWTs (must be a random string of at least 16 characters in production) |
| `DATABASE_URL` | Backend | Optional | *(empty → PGlite)* | Supabase / PostgreSQL connection string (`postgresql://...`). Leave blank to use embedded local PostgreSQL 16 via `@electric-sql/pglite` |
| `GEMINI_API_KEY` | Backend | Optional | *(empty → fallback)* | Google Gemini API key enabling live `@google/genai` function calling over the 8 MCP tools |
| `GEMINI_MODEL` | Backend | Optional | `gemini-2.5-flash` | Gemini model ID used by the Genie agent |
| `FRONTEND_URL` | Backend | Optional | `http://localhost:5173` | Allowed frontend origin for CORS |
| `DATASET_DIR` | Backend | Optional | Auto-resolved in-project `dataset/...` | Override path to `restaurants.json` and `dishes.json` |
| `PGLITE_MEMORY` | Backend | Optional | `0` (file-backed) | Set to `1` to run PGlite in-memory (used by automated tests) |

#### Frontend & Evaluation Environment Variables (`frontend/src/lib/api.ts`, `scripts/run-evals.mjs`)

| Variable | Scope | Required | Default | Purpose |
|---|---|---|---|---|
| `VITE_API_URL` | Frontend | Optional (required when deployed separately) | *(empty → relative `/api` proxy)* | Base URL of the deployed backend API (e.g., `https://your-backend.onrender.com`) |
| `EVAL_BASE_URL` | Eval script | Optional | `http://localhost:4000` | Target backend base URL when running `npm run eval` |

> **Zero-config local mode:** If `DATABASE_URL` is left blank, the backend boots an embedded PostgreSQL 16 engine (`@electric-sql/pglite`) using the same SQL schema as Supabase and idempotently seeds all 120 restaurants and 3,000 dishes on first startup.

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

## Authentication, Demo Login & Connecting an MCP Client

No hardcoded or pre-seeded email/password credentials are stored in the database. Use any of the three supported authentication flows implemented in `backend/src/routes/auth.ts`:

### 1. Instant Demo Guest Session (`POST /api/auth/demo`)

In the web app, click **Continue as Guest / Demo** (or call `POST /api/auth/demo`). The backend dynamically creates a guest profile (`Foodie Explorer`, defaulting to `Bengaluru`, `veg`, `budget: 500`, no allergens) and returns a signed JWT Bearer token:

```bash
curl -X POST http://localhost:4000/api/auth/demo \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":[],"budget":500}'
```

### 2. Create Your Own Account (`POST /api/auth/signup` & `POST /api/auth/login`)

Register any new user via the UI **Sign Up** modal or `POST /api/auth/signup` (requires `name`, valid `email`, and `password` of at least 6 characters; optional `city`, `address`, `diet`, `allergens`, `budget >= 50`), then sign in via `POST /api/auth/login` with that `email` and `password`.

### 3. Mint a Per-User Eval / MCP Bearer Token (`POST /api/eval/token`)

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
| `search_restaurants` | Filter 120 restaurants by city, cuisine, diet, price, rating, ETA, spice | Sanitizes prompt injections in descriptions; respects user safety profile |
| `get_menu` | Fetch dishes for a restaurant with per-dish ETA & safety flags | Neutralizes untrusted description payloads |
| `add_to_cart` | Add dish by `dish_id` + `quantity` to user cart | Rejects closed restaurants, diet violations, and user allergens |
| `view_cart` | View itemized cart, delivery fee, 5% GST, ETA & budget alerts | Strict per-user isolation |
| `preview_order` | Generates itemized preview + short-lived `confirmation_id` | Flags `requires_double_confirmation: true` above ₹2,000 |
| `place_order` | Places order from verified `confirmation_id` | Fails without valid, unexpired, cart-hash-matched `confirmation_id` |
| `track_order` | Live order lifecycle status | Per-user isolated |
| `cancel_order` | Cancels order before `OUT_FOR_DELIVERY` | Per-user isolated |

---

## Feature Status

### Complete
- **Dataset & Seeding**: 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`) across 6 Indian cities, idempotently seeded into Supabase PostgreSQL or local PGlite.
- **Commerce REST API**: Restaurant search & filters, menus, single-restaurant cart management, Haversine ETA calculation, confirmation-locked order preview/placement, order history/cancellation, and SSE order-status streaming.
- **Remote Streamable HTTP MCP Server (`/mcp`)**: All 8 typed MCP tools via `@modelcontextprotocol/sdk` with per-user Bearer JWT authentication.
- **Server-Side Safety Guardrails**: Code-enforced diet (`veg`, `jain`, `eggetarian`, `nonveg`), normalized allergen blocking, closed-restaurant rejection, prompt-injection sanitization in restaurant descriptions, SHA-256 cart-hash `confirmation_id` verification (5-minute TTL), and `> ₹2,000` double-confirmation lock.
- **Genie Web App**: 3D hero with 10 rotating food rounds, restaurant/menu explorer with per-kitchen & per-dish photography and fallbacks, streaming SSE chat with collapsible tool traces, voice input/output with stop controls, preference memory, and shareable Group Orders (create, join, add items, sync to host cart, cancel/delete).
- **Automated Integration Tests & Local-Fallback Eval Suite**: 9/9 backend unit/integration tests and 40/40 deterministic `local-fallback` intent evaluations.

### Partial
- **Live Gemini Evaluation (`M6`)**: Live `@google/genai` function calling is implemented and wired to `/health/gemini` and `POST /api/chat`, but the recorded 40/40 evaluation metrics below were run against `local-fallback` rather than live Gemini API traffic.
- **Order Lifecycle Tracking**: Real-time `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` transitions are driven by a server-side simulator over SSE rather than an external courier webhook.

### Planned
- **Live Gemini Benchmark Run**: Execute `npm run eval` against a live Gemini API key and record observed LLM accuracy, latency, and token cost.
- **OAuth 2.1 for External MCP Clients**: Add OAuth 2.1 discovery/authorization alongside JWT Bearer tokens for third-party MCP hosts.
- **Payment Gateway & Courier Integration**: Replace simulated checkout and delivery status transitions with real payment and delivery partner webhooks.

---

## AI Usage Log

This log documents how AI is used inside the Twiggy Genie runtime architecture (distinct from deterministic code logic):

- **Gemini Conversational & Tool-Calling Agent (`backend/src/agent/genie.ts`)**: When `GEMINI_API_KEY` is configured, Twiggy Genie uses `@google/genai` (default `gemini-2.5-flash`) with function declarations mirroring the 8 MCP tools to interpret natural-language and Hinglish food requests, ask clarifying questions for ambiguous prompts, call search/menu/cart/preview tools, and synthesize a grounded final reply.
- **Role of MCP Tools (`backend/src/mcp/server.ts`)**: All catalog reads and cart/order mutations pass through the 8 typed MCP tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`), allowing both the built-in Genie UI and external MCP clients (Claude Desktop, Cursor, MCP Inspector) to operate on the exact same contracts.
- **Deterministic Logic, Validation & Server-Side Guardrails (`backend/src/security/guardrails.ts`, `backend/src/services/commerce.ts`)**: Safety-critical rules are **never delegated solely to the LLM prompt**. Diet checks, allergen normalization and blocking, closed-restaurant rejection, Haversine ETA and GST/fee math, restaurant description prompt-injection sanitization, single-use cart-hash-bound `confirmation_id` tokens, and `> ₹2,000` double-confirmation are enforced deterministically in TypeScript + PostgreSQL. When `GEMINI_API_KEY` is absent, a deterministic `local-fallback` parser executes the same MCP tool pipeline for offline testing.
- **Implemented vs. Future AI Scope**: Currently implemented are Gemini multi-turn function calling, streaming SSE tool traces, preference-memory injection from past orders, and browser speech-to-text/text-to-speech. Planned future work includes live Gemini evaluation benchmarking and personalized taste-embedding rankings.

---

## Automated Tests & M6 Evals

### Run Unit & Integration Tests (API, Guardrails, MCP, Auth)

```powershell
cd backend
npm test
```

Latest verified result: **9 / 9 passing** (`tsx --test tests/api-and-guardrails.test.ts` — seeding 120 restaurants & 3,000 dishes, eval token isolation, veg & Jain diet blocks, allergen blocks, closed-restaurant rejection, `confirmation_id` + `> ₹2,000` double-confirmation enforcement, live Streamable HTTP `/mcp` `tools/list` & `tools/call`, Genie greeting & `/health/gemini` checks, and auth/JWT hardening).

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

1. Set a valid `GEMINI_API_KEY` and `GEMINI_MODEL` (e.g., `gemini-2.5-flash`) in `.env` (or your hosting environment variables) and start the backend.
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
