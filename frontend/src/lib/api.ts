import type { Cart, Order, OrderPreview, Restaurant, ToolTrace, UserProfile } from '../types';

const TOKEN_KEY = 'twiggy_genie_token';
export const API_BASE = ((import.meta as any).env?.VITE_API_URL || '').replace(/\/$/, '');

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export const api = {
  health: () => apiFetch('/health'),

  demoLogin: (profile?: Partial<UserProfile>) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify(profile || {}),
    }),

  signup: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    address?: string;
    diet: string;
    allergens: string[];
    budget: number;
  }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  createEvalToken: (profile: { diet: string; allergens: string[]; city: string; budget: number }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/eval/token', {
      method: 'POST',
      body: JSON.stringify(profile),
    }),

  getProfile: () => apiFetch<{ user: UserProfile; memory: any }>('/api/profile'),

  updateProfile: (patch: Partial<UserProfile>) =>
    apiFetch<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  searchRestaurants: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    }
    return apiFetch<{ city: string; total_matches: number; restaurants: Restaurant[] }>(
      `/api/restaurants?${qs.toString()}`
    );
  },

  getMenu: (restaurantId: string, safeOnly = false) =>
    apiFetch(`/api/restaurants/${restaurantId}/menu${safeOnly ? '?safe_only=true' : ''}`),

  getCart: () => apiFetch<Cart>('/api/cart'),

  addToCart: (dish_id: string, quantity = 1) =>
    apiFetch<{ ok: boolean; cart: Cart; error?: string }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ dish_id, quantity }),
    }),

  updateCartQty: (dishId: string, quantity: number) =>
    apiFetch<{ ok: boolean; cart: Cart }>(`/api/cart/items/${dishId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),

  clearCart: () => apiFetch<{ ok: boolean; cart: Cart }>('/api/cart', { method: 'DELETE' }),

  previewOrder: () => apiFetch<OrderPreview>('/api/orders/preview', { method: 'POST' }),

  placeOrder: (confirmation_id: string, high_value_confirmed = false) =>
    apiFetch<{ ok: boolean; order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ confirmation_id, high_value_confirmed }),
    }),

  listOrders: () => apiFetch<{ orders: Order[] }>('/api/orders'),

  cancelOrder: (orderId: string) =>
    apiFetch<{ ok: boolean; order: Order }>(`/api/orders/${orderId}/cancel`, { method: 'POST' }),

  createGroupOrder: (restaurantId?: string) =>
    apiFetch<{ code: string; share_url: string; city: string; host_name: string }>('/api/group-orders', {
      method: 'POST',
      body: JSON.stringify({ restaurant_id: restaurantId }),
    }),

  getGroupOrder: (code: string) => apiFetch(`/api/group-orders/${code}`),

  addGroupItem: (code: string, participant_name: string, dish_id: string, quantity = 1) =>
    apiFetch(`/api/group-orders/${code}/items`, {
      method: 'POST',
      body: JSON.stringify({ participant_name, dish_id, quantity }),
    }),

  syncGroupToCart: (code: string) =>
    apiFetch(`/api/group-orders/${code}/sync-cart`, { method: 'POST' }),

  deleteGroupOrder: (code: string) =>
    apiFetch<{ ok: boolean; deleted_code: string }>(`/api/group-orders/${code}`, { method: 'DELETE' }),

  clearChat: () => apiFetch('/api/chat/history', { method: 'DELETE' }),

  async streamChat(
    message: string,
    handlers: {
      onStatus?: (msg: string) => void;
      onToolCall?: (trace: ToolTrace) => void;
      onToken?: (chunk: string) => void;
      onCartUpdate?: (cart: Cart) => void;
      onOrderUpdate?: (order: Order) => void;
      onDone?: (payload: any) => void;
      onError?: (err: string) => void;
      onAbort?: () => void;
    },
    signal?: AbortSignal
  ) {
    const token = getStoredToken();
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, stream: true }),
        signal,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError' || signal?.aborted) {
        handlers.onAbort?.();
        return;
      }
      handlers.onError?.(err?.message || 'Chat request failed');
      return;
    }

    if (!res.ok || !res.body) {
      handlers.onError?.(`Chat request failed (${res.status})`);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (signal?.aborted) {
          await reader.cancel().catch(() => {});
          handlers.onAbort?.();
          return;
        }
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const block of chunks) {
          const lines = block.split('\n');
          const eventLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (!eventLine || !dataLine) continue;

          const event = eventLine.slice(6).trim();
          let data: any = {};
          try {
            data = JSON.parse(dataLine.slice(5).trim());
          } catch {
            continue;
          }

          if (event === 'status') handlers.onStatus?.(data.message);
          else if (event === 'tool_call') handlers.onToolCall?.(data);
          else if (event === 'token') handlers.onToken?.(data.chunk);
          else if (event === 'cart_update') handlers.onCartUpdate?.(data);
          else if (event === 'order_update') handlers.onOrderUpdate?.(data);
          else if (event === 'done') handlers.onDone?.(data);
          else if (event === 'error') handlers.onError?.(data.message);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || signal?.aborted) {
        await reader.cancel().catch(() => {});
        handlers.onAbort?.();
        return;
      }
      handlers.onError?.(err?.message || 'Stream interrupted');
    }
  },
};
