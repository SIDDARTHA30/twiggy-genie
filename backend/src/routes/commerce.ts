import { Router } from 'express';
import { CITY_COORDS } from '../config.js';
import { getUserFromBearerHeader, requireAuth, type AuthenticatedRequest } from '../security/auth.js';
import type { UserProfile } from '../security/guardrails.js';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getMenu,
  listOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  updateCartItemQuantity,
  viewCart,
} from '../services/commerce.js';
import { orderSseBus } from '../services/sse.js';

export const commerceRouter = Router();

function getDefaultAnonUser(city = 'Bengaluru'): UserProfile {
  const cityKey = Object.keys(CITY_COORDS).find((c) => c.toLowerCase() === city.toLowerCase()) || 'Bengaluru';
  const coords = CITY_COORDS[cityKey];
  return {
    id: 'anon',
    email: 'anon@twiggy.app',
    name: 'Guest',
    city: cityKey,
    address: coords.address,
    lat: coords.lat,
    lng: coords.lng,
    diet: 'nonveg',
    allergens: [],
    budget: 500,
  };
}

// Public or Authenticated Restaurant Search (all 120 restaurants searchable!)
commerceRouter.get('/restaurants', async (req, res) => {
  try {
    const authUser = await getUserFromBearerHeader(req.headers.authorization);
    const city = typeof req.query.city === 'string' ? req.query.city : authUser?.city || 'Bengaluru';
    const user = authUser || getDefaultAnonUser(city);

    const result = await searchRestaurants(user, {
      city,
      cuisine: typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined,
      query: typeof req.query.query === 'string' ? req.query.query : undefined,
      veg: req.query.veg === 'true',
      jain: req.query.jain === 'true',
      max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
      min_rating: req.query.min_rating ? Number(req.query.min_rating) : undefined,
      max_eta: req.query.max_eta ? Number(req.query.max_eta) : undefined,
      min_spice: req.query.min_spice ? Number(req.query.min_spice) : undefined,
      max_spice: req.query.max_spice ? Number(req.query.max_spice) : undefined,
      open_only: req.query.open_only === 'true',
      limit: req.query.limit ? Number(req.query.limit) : 120,
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to search restaurants' });
  }
});

// Public or Authenticated Menu Lookup
commerceRouter.get('/restaurants/:id/menu', async (req, res) => {
  try {
    const authUser = await getUserFromBearerHeader(req.headers.authorization);
    const user = authUser || getDefaultAnonUser('Bengaluru');
    const result = await getMenu(user, req.params.id, {
      safe_only: req.query.safe_only === 'true',
      max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
      min_spice: req.query.min_spice ? Number(req.query.min_spice) : undefined,
      max_spice: req.query.max_spice ? Number(req.query.max_spice) : undefined,
      query: typeof req.query.query === 'string' ? req.query.query : undefined,
    });
    if ('error' in result) {
      res.status(404).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to get menu' });
  }
});

// Cart endpoints (strictly per-user)
commerceRouter.get('/cart', requireAuth, async (req: AuthenticatedRequest, res) => {
  const cart = await viewCart(req.user!);
  res.json(cart);
});

commerceRouter.post('/cart/items', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { dish_id, quantity } = req.body || {};
  if (!dish_id) {
    res.status(400).json({ ok: false, error: 'dish_id is required.' });
    return;
  }
  const result = await addToCart(req.user!, String(dish_id), Number(quantity || 1));
  if (!result.ok) {
    res.status(422).json(result);
    return;
  }
  res.json(result);
});

commerceRouter.patch('/cart/items/:dishId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quantity = Number(req.body?.quantity ?? 0);
  const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), quantity);
  res.json({ ok: true, cart });
});

commerceRouter.delete('/cart', requireAuth, async (req: AuthenticatedRequest, res) => {
  const cart = await clearCart(req.user!);
  res.json({ ok: true, cart });
});

// Order Preview & Placement (M3 Confirmation ID Contract)
commerceRouter.post('/orders/preview', requireAuth, async (req: AuthenticatedRequest, res) => {
  const preview = await previewOrder(req.user!);
  if (!preview.ok) {
    res.status(422).json(preview);
    return;
  }
  res.json(preview);
});

commerceRouter.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { confirmation_id, high_value_confirmed } = req.body || {};
  const result = await placeOrder(req.user!, String(confirmation_id || ''), Boolean(high_value_confirmed));
  if (!result.ok) {
    res.status(422).json(result);
    return;
  }
  res.status(201).json(result);
});

// Live Order SSE Stream (G3)
commerceRouter.get('/orders/stream', requireAuth, (req: AuthenticatedRequest, res) => {
  const orderId = typeof req.query.orderId === 'string' ? req.query.orderId : undefined;
  const unsubscribe = orderSseBus.subscribe(req.user!.id, res, orderId);
  req.on('close', unsubscribe);
});

commerceRouter.get('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const orders = await listOrders(req.user!);
  res.json({ orders });
});

commerceRouter.get('/orders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const result = await trackOrder(req.user!, String(req.params.id));
  if (!result.ok) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

commerceRouter.post('/orders/:id/cancel', requireAuth, async (req: AuthenticatedRequest, res) => {
  const result = await cancelOrder(req.user!, String(req.params.id));
  if (!result.ok) {
    res.status(422).json(result);
    return;
  }
  res.json(result);
});
