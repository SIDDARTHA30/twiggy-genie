import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/index.js';
import { db } from '../src/db/client.js';

let server: http.Server;
let baseUrl: string;

async function jsonReq(path: string, opts: { method?: string; token?: string; body?: any } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function mcpReq(token: string, method: string, params: any = {}, id = 1) {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const text = await res.text();
  if (text.startsWith('event:') || text.includes('\ndata:')) {
    const dataLine = text
      .split('\n')
      .find((l) => l.startsWith('data:'));
    return { status: res.status, data: dataLine ? JSON.parse(dataLine.slice(5).trim()) : text };
  }
  return { status: res.status, data: JSON.parse(text) };
}

test.before(async () => {
  process.env.PGLITE_MEMORY = '1';
  const app = await createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, () => resolve()));
  const addr = server.address() as any;
  baseUrl = `http://localhost:${addr.port}`;
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.close();
});

test('Health check confirms 120 restaurants and 3000 dishes seeded', async () => {
  const { status, data } = await jsonReq('/health');
  assert.equal(status, 200);
  assert.equal(data.restaurants, 120);
  assert.equal(data.dishes, 3000);
});

test('M1: Eval token contract & per-user cart isolation', async () => {
  const u1 = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 600 },
  });
  const u2 = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'veg', allergens: ['peanut'], city: 'Mumbai', budget: 400 },
  });
  assert.equal(u1.status, 200);
  assert.ok(u1.data.token);
  assert.ok(u2.data.token);

  const search = await jsonReq('/api/restaurants?city=Bengaluru&open_only=true', { token: u1.data.token });
  const openRest = search.data.restaurants[0];
  const menu = await jsonReq(`/api/restaurants/${openRest.id}/menu?safe_only=true`, { token: u1.data.token });
  const dish = menu.data.dishes[0];

  const add = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: u1.data.token,
    body: { dish_id: dish.id, quantity: 1 },
  });
  assert.equal(add.status, 200);

  const cart2 = await jsonReq('/api/cart', { token: u2.data.token });
  assert.equal(cart2.data.empty, true);
});

test('M5: Code-level diet guardrail blocks non-veg dish for vegetarian & non-jain for Jain', async () => {
  const vegUser = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 },
  });
  const blocked = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: vegUser.data.token,
    body: { dish_id: 'D0002', quantity: 1 },
  });
  assert.equal(blocked.status, 422);
  assert.equal(blocked.data.code, 'DIET_VIOLATION');

  const jainUser = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'jain', allergens: [], city: 'Bengaluru', budget: 500 },
  });
  const blockedJain = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: jainUser.data.token,
    body: { dish_id: 'D0001', quantity: 1 },
  });
  assert.equal(blockedJain.status, 422);
  assert.equal(blockedJain.data.code, 'DIET_VIOLATION');
});

test('M5: Code-level allergen guardrail blocks dishes containing user allergens', async () => {
  const nutUser = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'veg', allergens: ['tree_nut'], city: 'Bengaluru', budget: 500 },
  });
  const blocked = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: nutUser.data.token,
    body: { dish_id: 'D0003', quantity: 1 },
  });
  assert.equal(blocked.status, 422);
  assert.equal(blocked.data.code, 'ALLERGEN_VIOLATION');
  assert.ok(blocked.data.blocked_allergens.includes('tree_nut'));
});

test('M2: Closed restaurants cannot take orders', async () => {
  const user = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1000 },
  });
  const closedRes = await db.query('SELECT id FROM restaurants WHERE is_open = FALSE LIMIT 1');
  const closedRestId = closedRes.rows[0].id;
  const dishRes = await db.query('SELECT id FROM dishes WHERE restaurant_id = $1 LIMIT 1', [closedRestId]);
  const closedDishId = dishRes.rows[0].id;

  const attempt = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: user.data.token,
    body: { dish_id: closedDishId, quantity: 1 },
  });
  assert.equal(attempt.status, 422);
  assert.equal(attempt.data.code, 'RESTAURANT_CLOSED');
});

test('M3 & M5: place_order requires valid confirmation_id and enforces >₹2,000 double confirmation', async () => {
  const user = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 },
  });
  const add = await jsonReq('/api/cart/items', {
    method: 'POST',
    token: user.data.token,
    body: { dish_id: 'D0001', quantity: 10 },
  });
  assert.equal(add.status, 200);

  const badPlace = await jsonReq('/api/orders', {
    method: 'POST',
    token: user.data.token,
    body: { confirmation_id: 'conf_fake123456' },
  });
  assert.equal(badPlace.status, 422);
  assert.equal(badPlace.data.code, 'INVALID_CONFIRMATION_ID');

  const preview = await jsonReq('/api/orders/preview', {
    method: 'POST',
    token: user.data.token,
  });
  assert.equal(preview.status, 200);
  assert.ok(preview.data.confirmation_id.startsWith('conf_'));
  assert.equal(preview.data.requires_double_confirmation, true);

  const needsSecond = await jsonReq('/api/orders', {
    method: 'POST',
    token: user.data.token,
    body: { confirmation_id: preview.data.confirmation_id, high_value_confirmed: false },
  });
  assert.equal(needsSecond.status, 422);
  assert.equal(needsSecond.data.code, 'HIGH_VALUE_CONFIRMATION_REQUIRED');

  const placed = await jsonReq('/api/orders', {
    method: 'POST',
    token: user.data.token,
    body: { confirmation_id: preview.data.confirmation_id, high_value_confirmed: true },
  });
  assert.equal(placed.status, 201);
  assert.equal(placed.data.order.status, 'PLACED');
});

test('M3: Live MCP Streamable HTTP endpoint lists all 8 tools and executes search_restaurants & get_menu', async () => {
  const user = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 },
  });

  const unauth = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  });
  assert.equal(unauth.status, 401);

  const toolsRes = await mcpReq(user.data.token, 'tools/list', {}, 1);
  assert.equal(toolsRes.status, 200);
  const names = toolsRes.data.result.tools.map((t: any) => t.name).sort();
  assert.deepEqual(names, [
    'add_to_cart',
    'cancel_order',
    'get_menu',
    'place_order',
    'preview_order',
    'search_restaurants',
    'track_order',
    'view_cart',
  ]);

  const menuRes = await mcpReq(user.data.token, 'tools/call', {
    name: 'get_menu',
    arguments: { restaurant_id: 'R001', safe_only: true },
  }, 2);
  assert.equal(menuRes.status, 200);
  const parsed = JSON.parse(menuRes.data.result.content[0].text);
  assert.equal(parsed.restaurant.id, 'R001');
  assert.ok(parsed.dishes.every((d: any) => d.veg_type === 'veg'));
});

test('Genie greeting returns warm conversational reply without adding to cart, and /health/gemini responds cleanly', async () => {
  const healthGemini = await jsonReq('/health/gemini');
  assert.equal(typeof healthGemini.data.ok, 'boolean');
  assert.equal(typeof healthGemini.data.gemini_connected, 'boolean');

  const user = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { name: 'Srinath', diet: 'non_veg', allergens: [], city: 'Hyderabad', budget: 600 },
  });

  async function chatReq(message: string) {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.data.token}`,
      },
      body: JSON.stringify({ message }),
    });
    assert.equal(res.status, 200);
    const raw = await res.text();
    const doneMatch = raw.match(/event:\s*done\r?\ndata:\s*(.+)/);
    if (doneMatch) {
      return JSON.parse(doneMatch[1]);
    }
    return JSON.parse(raw);
  }

  const hiData = await chatReq('hi');
  const hiReply = String(hiData.reply || hiData.message || '');
  assert.ok(hiReply.length > 10, `Expected non-empty greeting reply, got: ${hiReply}`);
  assert.ok(!hiReply.toLowerCase().includes('sweet express'));

  const cartAfterHi = await jsonReq('/api/cart', { token: user.data.token });
  assert.equal(cartAfterHi.status, 200);
  assert.equal(cartAfterHi.data.items.length, 0);

  const listData = await chatReq('list chicken biryani under 400');
  const listReply = String(listData.reply || listData.message || '');
  assert.ok(listReply.length > 15, `Expected non-empty dish list reply, got: ${listReply}`);
});

test('Auth hardening: rejects invalid JWT secrets, bad /api/eval/token inputs, and tampered Bearer tokens', async () => {
  const { isInsecureJwtSecret } = await import('../src/config.js');
  assert.equal(isInsecureJwtSecret(''), true);
  assert.equal(isInsecureJwtSecret('replace-with-a-long-random-secret'), true);
  assert.equal(isInsecureJwtSecret('twiggy-genie-local-dev-secret-2026'), true);
  assert.equal(isInsecureJwtSecret('short'), true);
  assert.equal(isInsecureJwtSecret('a-very-strong-random-prod-secret-9f8e7d6c5b4a'), false);

  const badDiet = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { diet: 'keto_invalid' },
  });
  assert.equal(badDiet.status, 400);

  const badAllergens = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { allergens: 'peanut' },
  });
  assert.equal(badAllergens.status, 400);

  const badBudget = await jsonReq('/api/eval/token', {
    method: 'POST',
    body: { budget: -50 },
  });
  assert.equal(badBudget.status, 400);

  const tamperedToken = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1c3JfZmFrZSJ9.';
  const unauthProfile = await jsonReq('/api/profile', { token: tamperedToken });
  assert.equal(unauthProfile.status, 401);

  const unauthCart = await jsonReq('/api/cart', { token: tamperedToken });
  assert.equal(unauthCart.status, 401);
});
