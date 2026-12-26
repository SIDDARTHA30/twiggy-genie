# Twiggy Genie — Architecture & Design Decisions

## System Overview

Twiggy Genie separates **commerce state & safety enforcement**, **MCP protocol exposure**, and **conversational AI orchestration** into clean layers backed by a unified PostgreSQL adapter:

- **Database Layer (`backend/src/db/`)**:
  - Uses standard PostgreSQL SQL (`pg.Pool` when `DATABASE_URL` points to Supabase PostgreSQL, or `@electric-sql/pglite` embedded PostgreSQL 16 locally).
  - Auto-initializes schema (`users`, `restaurants`, `dishes`, `cart_items`, `order_previews`, `orders`, `group_orders`, `group_order_items`, `chat_messages`) and idempotently seeds all 120 restaurants (`R001`–`R120`) and 3,000 dishes (`D0001`–`D3000`).
- **Code-Level Guardrails (`backend/src/security/guardrails.ts`)**:
  - **Diet Guard**: Enforces `veg`, `jain` (`veg_type === 'veg' && jain_friendly`), `eggetarian`, and `nonveg` directly inside `addToCart` and `previewOrder`.
  - **Allergen Guard**: Normalizes allergen synonyms (`peanuts → peanut`, `prawns → shellfish`, `eggs → egg`, etc.) and blocks any dish matching `user.allergens` at the API & MCP tool boundary.
  - **Closed Restaurant Guard**: Rejects `addToCart`, `previewOrder`, and `placeOrder` for any restaurant where `is_open === false`.
  - **Prompt-Injection Defense**: `sanitizeRestaurantDescription()` strips instruction-like payloads from restaurant `description` fields before returning them from `search_restaurants` and `get_menu`, flagging `injection_sanitized: true`.
  - **Haversine ETA**: Computes `prep_minutes + max(6, round(distance_km * 2.5 + 5))` between the user's city coordinates and each restaurant's `lat`/`lng`.
- **Remote MCP Server (`backend/src/mcp/server.ts`)**:
  - Uses `@modelcontextprotocol/sdk` (`McpServer` + `StreamableHTTPServerTransport`) mounted at `/mcp`.
  - Every request authenticates via `Authorization: Bearer <token>` and binds all 8 tools strictly to the authenticated `user.id`.
- **Genie Streaming Agent (`backend/src/agent/genie.ts`)**:
  - Uses `@google/genai` function calling over the exact 8 MCP tools when `GEMINI_API_KEY` is present, with a deterministic MCP tool-calling engine fallback for offline/local verification.
  - Streams Server-Sent Events (`status`, `tool_call`, `token`, `cart_update`, `order_update`, `done`) to the React frontend.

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

**Fix:** We increased the conservative delivery+GST fee buffer in `dishPriceCap` (`(explicitMaxTotal - 50) / quantity / 1.05`) and allowed dish-keyword queries to search across all cuisines before narrowing. Re-running all 40 intents raised task success from **92.5% (37/40)** to **100% (40/40)** with **0 constraint violations**.
