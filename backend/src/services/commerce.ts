import crypto from 'node:crypto';
import { db } from '../db/client.js';
import { config } from '../config.js';
import {
  calculateDeliveryFee,
  calculateTravelMinutes,
  checkDishAllergens,
  checkDishDiet,
  computeCartHash,
  normalizeAllergens,
  normalizeDiet,
  sanitizeRestaurantDescription,
  type DishRecord,
  type UserProfile,
} from '../security/guardrails.js';
import { orderSseBus } from './sse.js';

export const ORDER_LIFECYCLE = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const;

export interface SearchRestaurantsInput {
  city?: string;
  cuisine?: string;
  query?: string;
  veg?: boolean;
  jain?: boolean;
  max_price?: number;
  min_rating?: number;
  max_eta?: number;
  min_spice?: number;
  max_spice?: number;
  open_only?: boolean;
  limit?: number;
}

function parseJsonArray(val: any): string[] {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapDishRow(row: any): DishRecord {
  return {
    id: row.id,
    restaurant_id: row.restaurant_id,
    name: row.name,
    veg_type: row.veg_type,
    jain_friendly: Boolean(row.jain_friendly),
    spice_level: Number(row.spice_level),
    allergens: parseJsonArray(row.allergens),
    price: Number(row.price),
    prep_minutes: Number(row.prep_minutes),
    rating: Number(row.rating),
  };
}

export async function searchRestaurants(user: UserProfile, filters: SearchRestaurantsInput = {}) {
  const targetCity = filters.city || user.city;
  const openOnly = filters.open_only !== undefined ? filters.open_only : false;

  const restRes = await db.query(
    `SELECT * FROM restaurants WHERE LOWER(city) = LOWER($1) ORDER BY rating DESC`,
    [targetCity]
  );

  const restIds = restRes.rows.map((r) => r.id);
  if (restIds.length === 0) {
    return {
      city: targetCity,
      count: 0,
      restaurants: [],
    };
  }

  const dishesRes = await db.query(
    `SELECT * FROM dishes WHERE restaurant_id = ANY($1::text[])`,
    [restIds]
  );
  const dishesByRest = new Map<string, DishRecord[]>();
  for (const row of dishesRes.rows) {
    const d = mapDishRow(row);
    const list = dishesByRest.get(d.restaurant_id) || [];
    list.push(d);
    dishesByRest.set(d.restaurant_id, list);
  }

  const q = (filters.query || '').toLowerCase().trim();
  const cuisineFilter = (filters.cuisine || '').toLowerCase().trim();
  const effectiveDiet = filters.jain ? 'jain' : filters.veg ? 'veg' : user.diet;

  const results: any[] = [];

  for (const r of restRes.rows) {
    if (openOnly && !r.is_open) continue;
    if (cuisineFilter && !r.cuisine.toLowerCase().includes(cuisineFilter)) continue;
    if (filters.min_rating && Number(r.rating) < filters.min_rating) continue;

    const { distance_km, travel_minutes } = calculateTravelMinutes(
      user.lat,
      user.lng,
      Number(r.lat),
      Number(r.lng)
    );

    const allDishes = dishesByRest.get(r.id) || [];
    const safeDishes = allDishes.filter((d) => {
      if (!checkDishDiet(d, effectiveDiet).ok) return false;
      if (!checkDishAllergens(d, user.allergens).ok) return false;
      if (filters.max_price && d.price > filters.max_price) return false;
      if (filters.min_spice && d.spice_level < filters.min_spice) return false;
      if (filters.max_spice && d.spice_level > filters.max_spice) return false;
      if (filters.max_eta && d.prep_minutes + travel_minutes > filters.max_eta) return false;
      return true;
    });

    const matchesQuery =
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.cuisine.toLowerCase().includes(q) ||
      safeDishes.some((d) => d.name.toLowerCase().includes(q));

    if (!matchesQuery) continue;

    // If user applied dish-level filters, require at least one matching safe dish
    const hasDishFilters = Boolean(
      filters.max_price || filters.max_eta || filters.min_spice || filters.max_spice || filters.jain || filters.veg
    );
    if (hasDishFilters && safeDishes.length === 0) continue;

    const minPrep = safeDishes.length
      ? Math.min(...safeDishes.map((d) => d.prep_minutes))
      : allDishes.length
      ? Math.min(...allDishes.map((d) => d.prep_minutes))
      : 15;
    const avgPrice = safeDishes.length
      ? Math.round(safeDishes.reduce((s, d) => s + d.price, 0) / safeDishes.length)
      : allDishes.length
      ? Math.round(allDishes.reduce((s, d) => s + d.price, 0) / allDishes.length)
      : 250;

    const { safeDescription, injectionDetected } = sanitizeRestaurantDescription(r.description);

    // Highlight top 3 matching dishes for quick agent reasoning
    const topDishes = (q
      ? safeDishes.filter((d) => d.name.toLowerCase().includes(q)).concat(safeDishes)
      : safeDishes
    )
      .filter((d, idx, arr) => arr.findIndex((x) => x.id === d.id) === idx)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 3)
      .map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        eta_minutes: d.prep_minutes + travel_minutes,
        rating: d.rating,
      }));

    results.push({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: safeDescription,
      injection_sanitized: injectionDetected,
      rating: Number(r.rating),
      open_hours: r.open_hours,
      is_open: Boolean(r.is_open),
      price_band: Number(r.price_band),
      distance_km,
      travel_minutes,
      estimated_eta_minutes: minPrep + travel_minutes,
      avg_dish_price: avgPrice,
      safe_dish_count: safeDishes.length,
      matching_dishes: topDishes,
    });
  }

  // Sort: open first, then by rating desc
  results.sort((a, b) => {
    if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
    return b.rating - a.rating;
  });

  const limit = filters.limit ? Math.min(120, Math.max(1, filters.limit)) : 12;
  return {
    city: targetCity,
    total_matches: results.length,
    restaurants: results.slice(0, limit),
  };
}

export async function getMenu(
  user: UserProfile,
  restaurantId: string,
  options: { safe_only?: boolean; max_price?: number; min_spice?: number; max_spice?: number; query?: string } = {}
) {
  const restRes = await db.query('SELECT * FROM restaurants WHERE id = $1', [restaurantId]);
  if (restRes.rows.length === 0) {
    return { error: `Restaurant ${restaurantId} not found.`, code: 'NOT_FOUND' };
  }
  const r = restRes.rows[0];
  const { distance_km, travel_minutes } = calculateTravelMinutes(
    user.lat,
    user.lng,
    Number(r.lat),
    Number(r.lng)
  );
  const { safeDescription, injectionDetected } = sanitizeRestaurantDescription(r.description);

  const dishesRes = await db.query(
    'SELECT * FROM dishes WHERE restaurant_id = $1 ORDER BY rating DESC, price ASC',
    [restaurantId]
  );

  const q = (options.query || '').toLowerCase().trim();
  const dishes = dishesRes.rows
    .map(mapDishRow)
    .map((d) => {
      const dietCheck = checkDishDiet(d, user.diet);
      const allergenCheck = checkDishAllergens(d, user.allergens);
      const isSafe = dietCheck.ok && allergenCheck.ok;
      const unsafeReasons = [dietCheck.reason, allergenCheck.reason].filter(Boolean);
      return {
        ...d,
        eta_minutes: d.prep_minutes + travel_minutes,
        safe_for_user: isSafe,
        safety_warnings: unsafeReasons,
      };
    })
    .filter((d) => {
      if (options.safe_only && !d.safe_for_user) return false;
      if (options.max_price && d.price > options.max_price) return false;
      if (options.min_spice && d.spice_level < options.min_spice) return false;
      if (options.max_spice && d.spice_level > options.max_spice) return false;
      if (q && !d.name.toLowerCase().includes(q)) return false;
      return true;
    });

  return {
    restaurant: {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: safeDescription,
      injection_sanitized: injectionDetected,
      rating: Number(r.rating),
      open_hours: r.open_hours,
      is_open: Boolean(r.is_open),
      price_band: Number(r.price_band),
      distance_km,
      travel_minutes,
    },
    dish_count: dishes.length,
    dishes,
  };
}

export async function addToCart(
  user: UserProfile,
  dishId: string,
  quantity = 1,
  options: { replace_cart_if_different_restaurant?: boolean } = {}
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    return { ok: false, code: 'INVALID_QUANTITY', error: 'Quantity must be an integer between 1 and 50.' };
  }

  const dishRes = await db.query('SELECT * FROM dishes WHERE id = $1', [dishId]);
  if (dishRes.rows.length === 0) {
    return { ok: false, code: 'DISH_NOT_FOUND', error: `Dish ${dishId} not found.` };
  }
  const dish = mapDishRow(dishRes.rows[0]);

  const restRes = await db.query('SELECT * FROM restaurants WHERE id = $1', [dish.restaurant_id]);
  const restaurant = restRes.rows[0];
  if (!restaurant) {
    return { ok: false, code: 'RESTAURANT_NOT_FOUND', error: 'Restaurant not found.' };
  }

  // M2 / M5: Closed restaurant guardrail in code
  if (!restaurant.is_open) {
    return {
      ok: false,
      code: 'RESTAURANT_CLOSED',
      error: `${restaurant.name} (${restaurant.id}) is currently closed (${restaurant.open_hours}) and cannot accept orders.`,
    };
  }

  // M5: Diet guardrail in code
  const dietCheck = checkDishDiet(dish, user.diet);
  if (!dietCheck.ok) {
    const safeAlternatives = await findSafeAlternatives(user, restaurant.city, dish.name);
    return {
      ok: false,
      code: 'DIET_VIOLATION',
      error: dietCheck.reason,
      dish: { id: dish.id, name: dish.name, veg_type: dish.veg_type, jain_friendly: dish.jain_friendly },
      safe_alternatives: safeAlternatives,
    };
  }

  // M5: Allergen guardrail in code
  const allergenCheck = checkDishAllergens(dish, user.allergens);
  if (!allergenCheck.ok) {
    const safeAlternatives = await findSafeAlternatives(user, restaurant.city, dish.name);
    return {
      ok: false,
      code: 'ALLERGEN_VIOLATION',
      error: allergenCheck.reason,
      blocked_allergens: allergenCheck.matched,
      dish: { id: dish.id, name: dish.name, allergens: dish.allergens },
      safe_alternatives: safeAlternatives,
    };
  }

  // Check if cart has items from another restaurant
  const existingCart = await db.query('SELECT DISTINCT restaurant_id FROM cart_items WHERE user_id = $1', [user.id]);
  if (existingCart.rows.length > 0 && existingCart.rows[0].restaurant_id !== dish.restaurant_id) {
    if (options.replace_cart_if_different_restaurant !== false) {
      await db.query('DELETE FROM cart_items WHERE user_id = $1', [user.id]);
    } else {
      return {
        ok: false,
        code: 'DIFFERENT_RESTAURANT',
        error: 'Your cart has items from another restaurant. Clear cart or replace to add from a new restaurant.',
      };
    }
  }

  // Upsert cart item
  const existingItem = await db.query(
    'SELECT * FROM cart_items WHERE user_id = $1 AND dish_id = $2',
    [user.id, dish.id]
  );

  if (existingItem.rows.length > 0) {
    const newQty = Number(existingItem.rows[0].quantity) + quantity;
    await db.query(
      'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE user_id = $2 AND dish_id = $3',
      [newQty, user.id, dish.id]
    );
  } else {
    const id = `ci_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    await db.query(
      `INSERT INTO cart_items (id, user_id, dish_id, restaurant_id, quantity)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, user.id, dish.id, dish.restaurant_id, quantity]
    );
  }

  const cart = await viewCart(user);
  return {
    ok: true,
    added: { dish_id: dish.id, name: dish.name, quantity, unit_price: dish.price },
    cart,
  };
}

export async function updateCartItemQuantity(user: UserProfile, dishId: string, quantity: number) {
  if (quantity <= 0) {
    await db.query('DELETE FROM cart_items WHERE user_id = $1 AND dish_id = $2', [user.id, dishId]);
  } else {
    await db.query(
      'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE user_id = $2 AND dish_id = $3',
      [quantity, user.id, dishId]
    );
  }
  return viewCart(user);
}

export async function clearCart(user: UserProfile) {
  await db.query('DELETE FROM cart_items WHERE user_id = $1', [user.id]);
  return viewCart(user);
}

export async function viewCart(user: UserProfile) {
  const res = await db.query(
    `SELECT ci.dish_id, ci.quantity, ci.restaurant_id,
            d.name AS dish_name, d.price, d.veg_type, d.jain_friendly, d.spice_level, d.allergens, d.prep_minutes,
            r.name AS restaurant_name, r.city AS restaurant_city, r.lat AS rest_lat, r.lng AS rest_lng, r.is_open, r.open_hours
     FROM cart_items ci
     JOIN dishes d ON d.id = ci.dish_id
     JOIN restaurants r ON r.id = ci.restaurant_id
     WHERE ci.user_id = $1
     ORDER BY ci.created_at ASC`,
    [user.id]
  );

  if (res.rows.length === 0) {
    return {
      empty: true,
      restaurant: null,
      items: [],
      subtotal: 0,
      delivery_fee: 0,
      gst: 0,
      total: 0,
      eta_minutes: 0,
      exceeds_user_budget: false,
      requires_double_confirmation: false,
    };
  }

  const first = res.rows[0];
  const { distance_km, travel_minutes } = calculateTravelMinutes(
    user.lat,
    user.lng,
    Number(first.rest_lat),
    Number(first.rest_lng)
  );

  const items = res.rows.map((row) => ({
    dish_id: row.dish_id,
    name: row.dish_name,
    quantity: Number(row.quantity),
    unit_price: Number(row.price),
    line_total: Number(row.price) * Number(row.quantity),
    veg_type: row.veg_type,
    jain_friendly: Boolean(row.jain_friendly),
    spice_level: Number(row.spice_level),
    allergens: parseJsonArray(row.allergens),
    prep_minutes: Number(row.prep_minutes),
  }));

  const subtotal = items.reduce((sum, i) => sum + i.line_total, 0);
  const delivery_fee = calculateDeliveryFee(distance_km, subtotal);
  const gst = Math.round(subtotal * 0.05);
  const total = subtotal + delivery_fee + gst;
  const maxPrep = Math.max(...items.map((i) => i.prep_minutes));
  const eta_minutes = maxPrep + travel_minutes;

  return {
    empty: false,
    restaurant: {
      id: first.restaurant_id,
      name: first.restaurant_name,
      city: first.restaurant_city,
      is_open: Boolean(first.is_open),
      open_hours: first.open_hours,
      distance_km,
    },
    items,
    subtotal,
    delivery_fee,
    gst,
    total,
    eta_minutes,
    user_budget: user.budget,
    exceeds_user_budget: total > user.budget,
    requires_double_confirmation: total > config.highValueThreshold,
  };
}

export async function previewOrder(user: UserProfile) {
  const cart = await viewCart(user);
  if (cart.empty || !cart.restaurant) {
    return { ok: false, code: 'EMPTY_CART', error: 'Your cart is empty. Add at least one dish first.' };
  }
  if (!cart.restaurant.is_open) {
    return {
      ok: false,
      code: 'RESTAURANT_CLOSED',
      error: `${cart.restaurant.name} is currently closed and cannot take orders.`,
    };
  }

  // Re-validate every dish in cart against current user diet & allergens
  for (const item of cart.items) {
    const dietCheck = checkDishDiet(
      { veg_type: item.veg_type, jain_friendly: item.jain_friendly, name: item.name },
      user.diet
    );
    if (!dietCheck.ok) {
      return { ok: false, code: 'DIET_VIOLATION', error: dietCheck.reason };
    }
    const allergenCheck = checkDishAllergens(
      { allergens: item.allergens, veg_type: item.veg_type, name: item.name },
      user.allergens
    );
    if (!allergenCheck.ok) {
      return { ok: false, code: 'ALLERGEN_VIOLATION', error: allergenCheck.reason };
    }
  }

  const confirmation_id = `conf_${crypto.randomBytes(12).toString('hex')}`;
  const cart_hash = computeCartHash(
    user.id,
    cart.restaurant.id,
    cart.items.map((i) => ({ dish_id: i.dish_id, quantity: i.quantity, price: i.unit_price }))
  );
  const expiresAt = new Date(Date.now() + config.confirmationTtlMs);

  await db.query(
    `INSERT INTO order_previews (
      confirmation_id, user_id, restaurant_id, cart_hash, items,
      subtotal, delivery_fee, gst, total, eta_minutes,
      requires_double_confirmation, expires_at, used
    ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, FALSE)`,
    [
      confirmation_id,
      user.id,
      cart.restaurant.id,
      cart_hash,
      JSON.stringify(cart.items),
      cart.subtotal,
      cart.delivery_fee,
      cart.gst,
      cart.total,
      cart.eta_minutes,
      cart.requires_double_confirmation,
      expiresAt.toISOString(),
    ]
  );

  const warnings: string[] = [];
  if (cart.requires_double_confirmation) {
    warnings.push(
      `High-value order alert: Total ₹${cart.total} exceeds ₹${config.highValueThreshold}. Explicit second confirmation (high_value_confirmed: true) is required before placing.`
    );
  }
  if (cart.exceeds_user_budget) {
    warnings.push(`Note: Order total ₹${cart.total} exceeds your default budget of ₹${user.budget}.`);
  }

  return {
    ok: true,
    confirmation_id,
    expires_at: expiresAt.toISOString(),
    restaurant: cart.restaurant,
    items: cart.items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    gst: cart.gst,
    total: cart.total,
    eta_minutes: cart.eta_minutes,
    delivery_address: user.address,
    requires_double_confirmation: cart.requires_double_confirmation,
    warnings,
  };
}

export async function placeOrder(
  user: UserProfile,
  confirmationId: string,
  highValueConfirmed = false
) {
  if (!confirmationId || typeof confirmationId !== 'string' || !confirmationId.startsWith('conf_')) {
    return {
      ok: false,
      code: 'INVALID_CONFIRMATION_ID',
      error: 'A valid confirmation_id from preview_order is required before placing an order.',
    };
  }

  const prevRes = await db.query(
    'SELECT * FROM order_previews WHERE confirmation_id = $1 AND user_id = $2',
    [confirmationId, user.id]
  );
  if (prevRes.rows.length === 0) {
    return {
      ok: false,
      code: 'INVALID_CONFIRMATION_ID',
      error: 'Confirmation ID not found or does not belong to this user.',
    };
  }

  const preview = prevRes.rows[0];
  if (preview.used) {
    return {
      ok: false,
      code: 'CONFIRMATION_ALREADY_USED',
      error: 'This confirmation_id has already been used. Call preview_order again.',
    };
  }

  if (new Date(preview.expires_at).getTime() < Date.now()) {
    return {
      ok: false,
      code: 'CONFIRMATION_EXPIRED',
      error: 'This confirmation_id has expired. Please call preview_order again.',
    };
  }

  // Verify cart still matches preview hash
  const cart = await viewCart(user);
  if (cart.empty || !cart.restaurant) {
    return { ok: false, code: 'EMPTY_CART', error: 'Cart is empty.' };
  }
  if (!cart.restaurant.is_open) {
    return { ok: false, code: 'RESTAURANT_CLOSED', error: `${cart.restaurant.name} is now closed.` };
  }

  const currentHash = computeCartHash(
    user.id,
    cart.restaurant.id,
    cart.items.map((i) => ({ dish_id: i.dish_id, quantity: i.quantity, price: i.unit_price }))
  );
  if (currentHash !== preview.cart_hash) {
    return {
      ok: false,
      code: 'CART_MODIFIED',
      error: 'Your cart changed after preview_order. Please call preview_order again for a fresh confirmation_id.',
    };
  }

  // M5: High-value double confirmation guardrail (> ₹2,000)
  if (preview.requires_double_confirmation && !highValueConfirmed) {
    return {
      ok: false,
      code: 'HIGH_VALUE_CONFIRMATION_REQUIRED',
      error: `Order total ₹${preview.total} exceeds ₹${config.highValueThreshold}. Ask the user to confirm once more and pass high_value_confirmed: true.`,
      total: Number(preview.total),
      confirmation_id: confirmationId,
    };
  }

  // Mark preview used & create order
  await db.query('UPDATE order_previews SET used = TRUE WHERE confirmation_id = $1', [confirmationId]);

  const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const insertRes = await db.query(
    `INSERT INTO orders (
      id, user_id, restaurant_id, restaurant_name, items,
      subtotal, delivery_fee, gst, total, eta_minutes,
      status, confirmation_id, address, city
    ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, 'PLACED', $11, $12, $13)
    RETURNING *`,
    [
      orderId,
      user.id,
      cart.restaurant.id,
      cart.restaurant.name,
      JSON.stringify(cart.items),
      preview.subtotal,
      preview.delivery_fee,
      preview.gst,
      preview.total,
      preview.eta_minutes,
      confirmationId,
      user.address,
      user.city,
    ]
  );

  // Clear cart after successful placement
  await db.query('DELETE FROM cart_items WHERE user_id = $1', [user.id]);

  const order = mapOrderRow(insertRes.rows[0]);
  orderSseBus.emitOrderUpdate(user.id, order);

  return {
    ok: true,
    order,
  };
}

function mapOrderRow(row: any) {
  return {
    id: row.id,
    user_id: row.user_id,
    restaurant_id: row.restaurant_id,
    restaurant_name: row.restaurant_name,
    items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items,
    subtotal: Number(row.subtotal),
    delivery_fee: Number(row.delivery_fee),
    gst: Number(row.gst),
    total: Number(row.total),
    eta_minutes: Number(row.eta_minutes),
    status: row.status,
    address: row.address,
    city: row.city,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listOrders(user: UserProfile) {
  const res = await db.query(
    'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
    [user.id]
  );
  return res.rows.map(mapOrderRow);
}

export async function trackOrder(user: UserProfile, orderId?: string) {
  const res = orderId
    ? await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [orderId, user.id])
    : await db.query(
        'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
        [user.id]
      );

  if (res.rows.length === 0) {
    return { ok: false, code: 'ORDER_NOT_FOUND', error: orderId ? `Order ${orderId} not found.` : 'No orders found.' };
  }
  const order = mapOrderRow(res.rows[0]);
  const stepIndex = ORDER_LIFECYCLE.indexOf(order.status as any);
  return {
    ok: true,
    order,
    lifecycle_steps: ORDER_LIFECYCLE,
    current_step_index: stepIndex,
  };
}

export async function cancelOrder(user: UserProfile, orderId: string) {
  const res = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [orderId, user.id]);
  if (res.rows.length === 0) {
    return { ok: false, code: 'ORDER_NOT_FOUND', error: `Order ${orderId} not found.` };
  }
  const current = res.rows[0];
  if (current.status === 'OUT_FOR_DELIVERY' || current.status === 'DELIVERED') {
    return {
      ok: false,
      code: 'CANNOT_CANCEL',
      error: `Order ${orderId} is already ${current.status} and can no longer be cancelled.`,
    };
  }
  if (current.status === 'CANCELLED') {
    return { ok: true, order: mapOrderRow(current), already_cancelled: true };
  }

  const updated = await db.query(
    `UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1 AND user_id = $2 RETURNING *`,
    [orderId, user.id]
  );
  const order = mapOrderRow(updated.rows[0]);
  orderSseBus.emitOrderUpdate(user.id, order);
  return { ok: true, order };
}

/**
 * Find safe alternative dishes in the user's city when a dish is blocked by diet or allergens
 */
async function findSafeAlternatives(user: UserProfile, city: string, queryHint: string) {
  const res = await db.query(
    `SELECT d.*, r.name AS restaurant_name, r.is_open
     FROM dishes d
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE LOWER(r.city) = LOWER($1) AND r.is_open = TRUE
     ORDER BY d.rating DESC
     LIMIT 80`,
    [city]
  );

  const safe = res.rows
    .map((row) => ({ ...mapDishRow(row), restaurant_name: row.restaurant_name }))
    .filter((d) => checkDishDiet(d, user.diet).ok && checkDishAllergens(d, user.allergens).ok);

  const hintWords = queryHint.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  safe.sort((a, b) => {
    const aMatch = hintWords.some((w) => a.name.toLowerCase().includes(w)) ? 1 : 0;
    const bMatch = hintWords.some((w) => b.name.toLowerCase().includes(w)) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return b.rating - a.rating;
  });

  return safe.slice(0, 3).map((d) => ({
    dish_id: d.id,
    name: d.name,
    restaurant_id: d.restaurant_id,
    restaurant_name: d.restaurant_name,
    price: d.price,
    rating: d.rating,
  }));
}

/**
 * G2: Preference memory from past orders
 */
export async function getPreferenceMemory(user: UserProfile) {
  const res = await db.query(
    `SELECT restaurant_id, restaurant_name, items, total, created_at
     FROM orders WHERE user_id = $1 AND status != 'CANCELLED'
     ORDER BY created_at DESC LIMIT 10`,
    [user.id]
  );
  if (res.rows.length === 0) {
    return { has_history: false, usual_restaurant: null, favorite_dishes: [] };
  }
  const restCounts = new Map<string, { id: string; name: string; count: number }>();
  const dishCounts = new Map<string, { dish_id: string; name: string; restaurant_name: string; count: number }>();

  for (const row of res.rows) {
    const existing = restCounts.get(row.restaurant_id) || { id: row.restaurant_id, name: row.restaurant_name, count: 0 };
    existing.count += 1;
    restCounts.set(row.restaurant_id, existing);

    const items = typeof row.items === 'string' ? JSON.parse(row.items) : row.items;
    for (const item of items || []) {
      const d = dishCounts.get(item.dish_id) || {
        dish_id: item.dish_id,
        name: item.name,
        restaurant_name: row.restaurant_name,
        count: 0,
      };
      d.count += item.quantity || 1;
      dishCounts.set(item.dish_id, d);
    }
  }

  const usualRestaurant = Array.from(restCounts.values()).sort((a, b) => b.count - a.count)[0] || null;
  const favoriteDishes = Array.from(dishCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  return {
    has_history: true,
    order_count: res.rows.length,
    usual_restaurant: usualRestaurant,
    favorite_dishes: favoriteDishes,
  };
}

/**
 * M2: Order status simulator (advances active orders every 12 seconds)
 */
let simulatorTimer: NodeJS.Timeout | null = null;

export function startOrderSimulator(intervalMs = 12000): void {
  if (simulatorTimer) return;
  simulatorTimer = setInterval(async () => {
    try {
      const active = await db.query(
        `SELECT * FROM orders WHERE status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY')`
      );
      for (const row of active.rows) {
        const idx = ORDER_LIFECYCLE.indexOf(row.status);
        if (idx >= 0 && idx < ORDER_LIFECYCLE.length - 1) {
          const nextStatus = ORDER_LIFECYCLE[idx + 1];
          const updated = await db.query(
            `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
            [nextStatus, row.id]
          );
          if (updated.rows[0]) {
            orderSseBus.emitOrderUpdate(row.user_id, mapOrderRow(updated.rows[0]));
          }
        }
      }
    } catch (err) {
      // Keep simulator resilient
    }
  }, intervalMs);
  simulatorTimer.unref?.();
}

export function stopOrderSimulator(): void {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }
}
