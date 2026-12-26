import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/client.js';
import { config } from '../config.js';
import { requireAuth, type AuthenticatedRequest } from '../security/auth.js';
import { addToCart } from '../services/commerce.js';

export const groupRouter = Router();

// Bonus: Create a shareable Group Order link
groupRouter.post('/group-orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  const restaurantId = req.body?.restaurant_id || null;

  await db.query(
    `INSERT INTO group_orders (code, host_user_id, host_name, restaurant_id, city, status)
     VALUES ($1, $2, $3, $4, $5, 'OPEN')`,
    [code, user.id, user.name, restaurantId, user.city]
  );

  res.status(201).json({
    code,
    share_url: `${config.frontendUrl}/?group=${code}`,
    city: user.city,
    host_name: user.name,
  });
});

// View a Group Order (public via share code)
groupRouter.get('/group-orders/:code', async (req, res) => {
  const code = req.params.code.toUpperCase();
  const groupRes = await db.query('SELECT * FROM group_orders WHERE code = $1', [code]);
  if (groupRes.rows.length === 0) {
    res.status(404).json({ error: 'Group order not found.' });
    return;
  }
  const itemsRes = await db.query(
    `SELECT gi.id, gi.participant_name, gi.dish_id, gi.quantity, d.name AS dish_name, d.price, d.veg_type, r.name AS restaurant_name
     FROM group_order_items gi
     JOIN dishes d ON d.id = gi.dish_id
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE gi.group_code = $1
     ORDER BY gi.created_at ASC`,
    [code]
  );
  res.json({
    group: groupRes.rows[0],
    items: itemsRes.rows,
  });
});

// Friend adds an item to the Group Order
groupRouter.post('/group-orders/:code/items', async (req, res) => {
  const code = req.params.code.toUpperCase();
  const { participant_name, dish_id, quantity } = req.body || {};
  if (!participant_name || !dish_id) {
    res.status(400).json({ error: 'participant_name and dish_id are required.' });
    return;
  }
  const groupRes = await db.query('SELECT * FROM group_orders WHERE code = $1', [code]);
  if (groupRes.rows.length === 0) {
    res.status(404).json({ error: 'Group order not found.' });
    return;
  }
  const id = `gi_${crypto.randomUUID().slice(0, 12)}`;
  await db.query(
    `INSERT INTO group_order_items (id, group_code, participant_name, dish_id, quantity)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, code, String(participant_name).trim(), String(dish_id), Math.max(1, Number(quantity || 1))]
  );
  res.status(201).json({ ok: true, id });
});

// Host imports all Group Order items into their cart (still passes through code-level guardrails!)
groupRouter.post('/group-orders/:code/sync-cart', requireAuth, async (req: AuthenticatedRequest, res) => {
  const code = String(req.params.code).toUpperCase();
  const itemsRes = await db.query('SELECT dish_id, quantity FROM group_order_items WHERE group_code = $1', [code]);
  const added: any[] = [];
  const blocked: any[] = [];
  for (const item of itemsRes.rows) {
    const r = await addToCart(req.user!, item.dish_id, Number(item.quantity));
    if (r.ok) added.push(item);
    else blocked.push({ dish_id: item.dish_id, error: r.error });
  }
  res.json({ ok: true, added_count: added.length, blocked });
});

// Host cancels / deletes their Group Order link
groupRouter.delete('/group-orders/:code', requireAuth, async (req: AuthenticatedRequest, res) => {
  const code = String(req.params.code).toUpperCase();
  const groupRes = await db.query(
    'SELECT code FROM group_orders WHERE code = $1 AND host_user_id = $2',
    [code, req.user!.id]
  );
  if (groupRes.rows.length === 0) {
    res.status(404).json({ error: 'Group order not found.' });
    return;
  }
  await db.query('DELETE FROM group_order_items WHERE group_code = $1', [code]);
  await db.query('DELETE FROM group_orders WHERE code = $1 AND host_user_id = $2', [code, req.user!.id]);
  res.json({ ok: true, deleted_code: code });
});
