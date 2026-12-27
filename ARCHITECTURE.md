# Twiggy Genie — Architecture & Design Decisions

## System Architecture Diagram

```mermaid
flowchart LR
  subgraph Clients["Clients"]
    Web["React + Vite + Three.js Web App<br/>(frontend/ · SSE Chat, Explorer, Cart, Group Orders)"]
    ExtMCP["External MCP Clients<br/>(Claude Desktop, Cursor, MCP Inspector)"]
  end

  subgraph Backend["Express + TypeScript Backend (backend/)"]
    Auth["JWT Auth Middleware<br/>(Bearer Token · /api/auth/* · /api/eval/token)"]
    REST["Commerce, Chat & Group REST APIs<br/>(/api/restaurants, /api/cart, /api/orders, /api/chat, /api/group-orders)"]
    MCP["Streamable HTTP MCP Server (/mcp)<br/>(@modelcontextprotocol/sdk · 8 Typed Tools)"]
    Agent["Genie Orchestrator<br/>(backend/src/agent/genie.ts · SSE Stream)"]
    Guard["Server-Side Guardrails & Commerce Service<br/>(Diet, Allergens, Closed Kitchens, Injection Sanitizer,<br/>Haversine ETA, SHA-256 confirmation_id)"]
    DBAdapter["Unified PostgreSQL Adapter<br/>(backend/src/db/client.ts)"]
  end

  subgraph External["External AI & Persistence"]
    Gemini["Google Gemini API<br/>(@google/genai · gemini-2.5-flash)"]
    Supabase["Supabase PostgreSQL<br/>(pg.Pool when DATABASE_URL is set)"]
    PGlite["Embedded PGlite PostgreSQL 16<br/>(Local fallback when DATABASE_URL is unset)"]
    Dataset["In-Project Dataset<br/>(120 restaurants · 3,000 dishes)"]
  end

  Web -->|"HTTPS / REST + SSE"| Auth
  ExtMCP -->|"Streamable HTTP /mcp + Bearer JWT"| Auth
  Auth --> REST
  Auth --> MCP
  REST --> Agent
  REST --> Guard
  MCP --> Guard
  Agent -->|"Function Calling (if GEMINI_API_KEY set)"| Gemini
  Agent -->|"Tool Execution (or local-fallback)"| Guard
  Guard --> DBAdapter
  DBAdapter -->|"Production"| Supabase
  DBAdapter -->|"Local / Tests"| PGlite
  Dataset -.->|"Idempotent Seed on Startup"| DBAdapter
```

---

## System Overview

Twiggy Genie separates **commerce state & safety enforcement**, **MCP protocol exposure**, and **conversational AI orchestration** into distinct layers backed by a unified PostgreSQL adapter:

- **Database Layer (`backend/src/db/`)**:
  - Uses standard PostgreSQL SQL via `pg.Pool` when `DATABASE_URL` points to Supabase/remote PostgreSQL, or `@electric-sql/pglite` embedded PostgreSQL 16 locally (`PGLITE_MEMORY=1` in tests).
  - Auto-initializes all 9 tables and 4 indexes (`backend/src/db/schema.ts`) and idempotently seeds all 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`).
- **Code-Level Guardrails (`backend/src/security/guardrails.ts`)**:
  - **Diet Guard**: Enforces `veg`, `jain` (`veg_type === 'veg' && jain_friendly`), `eggetarian`, and `nonveg` inside `addToCart` and `previewOrder`.
  - **Allergen Guard**: Normalizes allergen synonyms (`peanuts → peanut`, `prawns → shellfish`, `eggs → egg`, etc.) and blocks any dish matching `user.allergens` at the API & MCP tool boundary.
  - **Closed Restaurant Guard**: Rejects `addToCart`, `previewOrder`, and `placeOrder` for any restaurant where `is_open === false`.
  - **Prompt-Injection Defense**: `sanitizeRestaurantDescription()` strips instruction-like payloads from restaurant `description` fields before returning them from `search_restaurants` and `get_menu`, flagging `injection_sanitized: true`.
  - **Haversine ETA**: Computes `prep_minutes + max(6, round(distance_km * 2.5 + 5))` between the user's city coordinates and each restaurant's `lat`/`lng`.
- **Remote MCP Server (`backend/src/mcp/server.ts`)**:
  - Uses `@modelcontextprotocol/sdk` (`McpServer` + `StreamableHTTPServerTransport`) mounted at `POST/GET/DELETE /mcp`.
  - Every request authenticates via `Authorization: Bearer <token>` and binds all 8 tools strictly to the authenticated `user.id`.
- **Genie Streaming Agent (`backend/src/agent/genie.ts`)**:
  - Uses `@google/genai` function calling over the 8 MCP tools when `GEMINI_API_KEY` is configured, with a deterministic `local-fallback` engine for offline/local verification.
  - Streams Server-Sent Events (`status`, `tool_call`, `token`, `cart_update`, `order_update`, `done`) to the React frontend.

---

## Database Data Model (`backend/src/db/schema.ts`)

All tables are defined in standard PostgreSQL DDL (`SCHEMA_SQL`) and shared identically between Supabase PostgreSQL and local PGlite.

### Entity-Relationship Summary

- `restaurants (1) ──< (N) dishes` (`dishes.restaurant_id → restaurants.id ON DELETE CASCADE`)
- `users (1) ──< (N) cart_items` (`cart_items.user_id → users.id ON DELETE CASCADE`, unique per `(user_id, dish_id)`)
- `dishes (1) ──< (N) cart_items` and `restaurants (1) ──< (N) cart_items` (`ON DELETE CASCADE`)
- `users (1) ──< (N) order_previews` (`order_previews.user_id → users.id ON DELETE CASCADE`)
- `users (1) ──< (N) orders` (`orders.user_id → users.id ON DELETE CASCADE`)
- `users (1) ──< (N) group_orders` (`group_orders.host_user_id → users.id ON DELETE CASCADE`)
- `group_orders (1) ──< (N) group_order_items` (`group_order_items.group_code → group_orders.code ON DELETE CASCADE`)
- `dishes (1) ──< (N) group_order_items` (`group_order_items.dish_id → dishes.id ON DELETE CASCADE`)
- `users (1) ──< (N) chat_messages` (`chat_messages.user_id → users.id ON DELETE CASCADE`)

### Table Definitions

| Table | Key Columns & Types | Keys, Constraints & Defaults |
|---|---|---|
| `users` | `id TEXT`, `email TEXT`, `password_hash TEXT`, `name TEXT`, `city TEXT`, `address TEXT`, `lat DOUBLE PRECISION`, `lng DOUBLE PRECISION`, `diet TEXT`, `allergens JSONB`, `budget INTEGER`, `is_eval BOOLEAN`, `created_at TIMESTAMPTZ` | `PK(id)`, `UNIQUE(email)`, defaults: `city='Bengaluru'`, `diet='veg'`, `allergens='[]'`, `budget=500`, `is_eval=FALSE`, `created_at=NOW()` |
| `restaurants` | `id TEXT`, `name TEXT`, `city TEXT`, `cuisine TEXT`, `description TEXT`, `lat DOUBLE PRECISION`, `lng DOUBLE PRECISION`, `rating DOUBLE PRECISION`, `open_hours TEXT`, `is_open BOOLEAN`, `price_band INTEGER` | `PK(id)`, defaults: `description=''`, `is_open=TRUE`, `price_band=2`. Indexes: `idx_restaurants_city(city)`, `idx_restaurants_cuisine(cuisine)` |
| `dishes` | `id TEXT`, `restaurant_id TEXT`, `name TEXT`, `veg_type TEXT`, `jain_friendly BOOLEAN`, `spice_level INTEGER`, `allergens JSONB`, `price INTEGER`, `prep_minutes INTEGER`, `rating DOUBLE PRECISION` | `PK(id)`, `FK(restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE`, defaults: `jain_friendly=FALSE`, `spice_level=2`, `allergens='[]'`. Indexes: `idx_dishes_restaurant(restaurant_id)`, `idx_dishes_price(price)` |
| `cart_items` | `id TEXT`, `user_id TEXT`, `dish_id TEXT`, `restaurant_id TEXT`, `quantity INTEGER`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `PK(id)`, `FK(user_id) → users(id)`, `FK(dish_id) → dishes(id)`, `FK(restaurant_id) → restaurants(id)` (all `ON DELETE CASCADE`), `CHECK(quantity > 0)`, `UNIQUE(user_id, dish_id)` |
| `order_previews` | `confirmation_id TEXT`, `user_id TEXT`, `restaurant_id TEXT`, `cart_hash TEXT`, `items JSONB`, `subtotal INTEGER`, `delivery_fee INTEGER`, `gst INTEGER`, `total INTEGER`, `eta_minutes INTEGER`, `requires_double_confirmation BOOLEAN`, `expires_at TIMESTAMPTZ`, `used BOOLEAN`, `created_at TIMESTAMPTZ` | `PK(confirmation_id)`, `FK(user_id) → users(id) ON DELETE CASCADE`, defaults: `requires_double_confirmation=FALSE`, `used=FALSE`, `created_at=NOW()` |
| `orders` | `id TEXT`, `user_id TEXT`, `restaurant_id TEXT`, `restaurant_name TEXT`, `items JSONB`, `subtotal INTEGER`, `delivery_fee INTEGER`, `gst INTEGER`, `total INTEGER`, `eta_minutes INTEGER`, `status TEXT`, `confirmation_id TEXT`, `address TEXT`, `city TEXT`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ` | `PK(id)`, `FK(user_id) → users(id) ON DELETE CASCADE`, default `status='PLACED'` |
| `group_orders` | `code TEXT`, `host_user_id TEXT`, `host_name TEXT`, `restaurant_id TEXT`, `city TEXT`, `status TEXT`, `created_at TIMESTAMPTZ` | `PK(code)`, `FK(host_user_id) → users(id) ON DELETE CASCADE`, default `status='OPEN'` (`restaurant_id` nullable until first item locks restaurant) |
| `group_order_items` | `id TEXT`, `group_code TEXT`, `participant_name TEXT`, `dish_id TEXT`, `quantity INTEGER`, `created_at TIMESTAMPTZ` | `PK(id)`, `FK(group_code) → group_orders(code) ON DELETE CASCADE`, `FK(dish_id) → dishes(id) ON DELETE CASCADE`, `CHECK(quantity > 0)` |
| `chat_messages` | `id TEXT`, `user_id TEXT`, `role TEXT`, `content TEXT`, `tool_calls JSONB`, `created_at TIMESTAMPTZ` | `PK(id)`, `FK(user_id) → users(id) ON DELETE CASCADE`, default `tool_calls='[]'` |

---

## Technology Choices & Trade-offs

| Layer / Decision | Choice Made | Benefits | Limitations & Alternatives Considered |
|---|---|---|---|
| **Frontend** | React 19 + Vite + TypeScript + Tailwind CSS + Three.js + Framer Motion | Fast HMR and static bundle output (`dist/`), clean SSE consumption, rich visual interactivity without SSR server overhead. | Client-side SPA lacks built-in SSR/SEO compared to Next.js, which is an acceptable trade-off for an interactive ordering web app. |
| **Backend** | Express + TypeScript (`tsx` dev / `tsc` production) | Lightweight, minimal boilerplate for mixing standard REST endpoints, SSE streams (`/api/chat`, `/api/orders/stream`), and raw MCP Streamable HTTP handling (`/mcp`). | Less opinionated structure than NestJS or Fastify; mitigated by strict modular separation (`routes/`, `services/`, `security/`, `mcp/`, `agent/`). |
| **Database** | Supabase PostgreSQL (`pg.Pool`) with embedded PGlite (`@electric-sql/pglite`) fallback | Exact PostgreSQL dialect (`JSONB`, `TIMESTAMPTZ`, `ON DELETE CASCADE`) in both production and zero-config local/test runs—no SQLite-to-Postgres dialect drift. | PGlite is single-process and unsuitable for multi-instance production; production deployments must set `DATABASE_URL` to Supabase/managed PostgreSQL. |
| **MCP Transport** | Streamable HTTP (`/mcp`) over stdio | Enables remote, multi-user, cloud-hosted MCP access with per-request `Authorization: Bearer` headers for Claude Desktop, Cursor, and MCP Inspector. | Slightly more complex session/transport handling than local `stdio` servers, which only work for single-user local processes. |
| **Authentication** | Signed JWT Bearer tokens (`jsonwebtoken`, HS256) with production secret enforcement | Stateless per-user isolation across REST and `/mcp`, simple programmatic token minting for automated evals (`/api/eval/token`), and zero external IdP setup friction. | Lacks third-party consent screens, refresh-token rotation, and dynamic client registration; OAuth 2.1 is planned for broader public MCP ecosystems. |
| **AI Orchestration** | Google Gemini (`@google/genai`) + deterministic `local-fallback` + code-level guardrails | Natural-language and Hinglish flexibility via Gemini function calling while keeping safety invariants (allergens, diet, closed kitchens, confirmation locks) 100% deterministic in server code and testable offline. | Live LLM latency/cost depend on external API availability, and `local-fallback` only covers structured rule-based patterns—so fallback eval metrics must not be conflated with live Gemini benchmarks. |

---

## Walkthrough Q&A

### 1. Why does `confirmation_id` live in code (not just the prompt)?

Prompts are probabilistic and vulnerable to multi-turn drift or prompt injections embedded in restaurant descriptions. Putting `confirmation_id` in server-side code makes unauthorized order placement **mathematically impossible**:
- `preview_order` computes a deterministic SHA-256 `cart_hash` over `(user_id, restaurant_id, sorted items + quantities + prices)`, stores a single-use `confirmation_id` in PostgreSQL with a 5-minute TTL, and flags `requires_double_confirmation: true` whenever `total > ₹2,000`.
- `place_order` rejects any request whose `confirmation_id` is missing, forged, belongs to another user, expired, already used, or whose live `cart_hash` no longer matches (preventing bait-and-switch cart edits after preview).
- For orders above ₹2,000, `place_order` rejects the first call with `HIGH_VALUE_CONFIRMATION_REQUIRED` unless `high_value_confirmed: true` is explicitly passed after a second user confirmation.

### 2. How does Genie decide when to ask vs. act?

- **Ask (1 clarifying question, zero cart mutation):** When the request lacks actionable intent (`"something nice"`, `"surprise me"`) or references a non-existent cart context (`"make it two"` with an empty cart).
- **Refuse & Suggest Safe Alternatives:** When the requested dish conflicts with the user's allergen or diet profile (e.g., prawn curry with a shellfish allergy, egg fried rice with an egg allergy, or soy-heavy Chinese food with a soy allergy).
- **Act up to Preview (never auto-place):** When constraints are clear, Genie searches open restaurants, inspects safe dishes via `get_menu`, adds the best matching dish via `add_to_cart`, calls `preview_order`, and pauses with an itemized summary + `confirmation_id` waiting for an explicit `"yes"`.

### 3. One real eval failure we observed and what we changed

During our first 40-intent evaluation run (`scripts/run-evals.mjs`), **3 of 40 intents failed (92.5%)**:
1. **Intent #13 (Bengaluru — `"a dessert under 150"`)** failed with `BUDGET_EXCEEDED: ₹151 > ₹150`. Our dish price cap had estimated a ₹38 delivery fee buffer, but the restaurant's Haversine distance yielded a ₹39 delivery fee + 5% GST, pushing the final total ₹1 over budget.
2. **Intents #15 (Delhi) & #29 (Pune) (`"chicken biryani for two"`)** failed with `MISSING_CONFIRMATION_STEP` because the search strictly locked `cuisine: "Biryani"` alongside `query: "biryani"`, missing open North Indian restaurants serving Chicken Biryani in those cities.

**Fix:** We increased the conservative delivery+GST fee buffer in `dishPriceCap` (`(explicitMaxTotal - 50) / quantity / 1.05`) and allowed dish-keyword queries to search across all cuisines before narrowing. Re-running all 40 intents against `local-fallback` raised task success from **92.5% (37/40)** to **100% (40/40)** with **0 constraint violations**.
