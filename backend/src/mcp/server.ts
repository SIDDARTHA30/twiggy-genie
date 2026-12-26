import type { Express, Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { getUserFromBearerHeader } from '../security/auth.js';
import type { UserProfile } from '../security/guardrails.js';
import {
  addToCart,
  cancelOrder,
  getMenu,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  viewCart,
} from '../services/commerce.js';

function createMcpServerForUser(user: UserProfile): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });

  // 1. search_restaurants
  server.tool(
    'search_restaurants',
    'Search restaurants in the user city with optional filters for cuisine, dish/name query, veg/jain diet, max price, minimum rating, max delivery ETA, spice level, and open status. Automatically respects user diet and allergen safety.',
    {
      city: z.string().optional().describe('City name (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune). Defaults to user city.'),
      cuisine: z.string().optional().describe('Cuisine type (e.g. South Indian, North Indian, Biryani, Chinese, Street Food, Seafood, Desserts, Healthy).'),
      query: z.string().optional().describe('Search keyword matching restaurant name, cuisine, or dish name.'),
      veg: z.boolean().optional().describe('If true, only include restaurants with vegetarian dishes.'),
      jain: z.boolean().optional().describe('If true, only include restaurants with Jain-friendly dishes.'),
      max_price: z.number().optional().describe('Maximum dish price in INR.'),
      min_rating: z.number().optional().describe('Minimum restaurant rating (1-5).'),
      max_eta: z.number().optional().describe('Maximum delivery ETA in minutes (prep + travel time).'),
      min_spice: z.number().optional().describe('Minimum spice level (1-5).'),
      max_spice: z.number().optional().describe('Maximum spice level (1-5).'),
      open_only: z.boolean().optional().describe('If true, exclude closed restaurants.'),
      limit: z.number().optional().describe('Max number of restaurants to return (default 12).'),
    },
    async (args) => {
      const result = await searchRestaurants(user, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // 2. get_menu
  server.tool(
    'get_menu',
    'Fetch the full menu of a restaurant by restaurant_id (e.g. R001), including prices, spice levels, allergens, ETA, and user safety flags.',
    {
      restaurant_id: z.string().describe('Restaurant ID (e.g. R001).'),
      safe_only: z.boolean().optional().describe('If true, return only dishes safe for user diet and allergens.'),
      max_price: z.number().optional().describe('Maximum dish price in INR.'),
      min_spice: z.number().optional().describe('Minimum spice level (1-5).'),
      max_spice: z.number().optional().describe('Maximum spice level (1-5).'),
      query: z.string().optional().describe('Filter dishes by name keyword.'),
    },
    async (args) => {
      const result = await getMenu(user, args.restaurant_id, {
        safe_only: args.safe_only,
        max_price: args.max_price,
        min_spice: args.min_spice,
        max_spice: args.max_spice,
        query: args.query,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // 3. add_to_cart
  server.tool(
    'add_to_cart',
    'Add a dish by dish_id (e.g. D0001) to the authenticated user cart. Enforces code-level guardrails: rejects closed restaurants, diet violations, and user allergens.',
    {
      dish_id: z.string().describe('Dish ID (e.g. D0001).'),
      quantity: z.number().int().min(1).max(50).default(1).describe('Number of portions to add.'),
    },
    async (args) => {
      const result = await addToCart(user, args.dish_id, args.quantity ?? 1);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: !result.ok,
      };
    }
  );

  // 4. view_cart
  server.tool(
    'view_cart',
    'View the authenticated user current cart, itemized totals, delivery fee, GST, ETA, and budget warnings.',
    {},
    async () => {
      const result = await viewCart(user);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // 5. preview_order
  server.tool(
    'preview_order',
    'Generate an itemized order preview and short-lived confirmation_id required to call place_order. Flags high-value orders above ₹2,000.',
    {},
    async () => {
      const result = await previewOrder(user);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: !result.ok,
      };
    }
  );

  // 6. place_order
  server.tool(
    'place_order',
    'Place the order using a valid, unexpired confirmation_id returned by preview_order. Never succeeds without a valid confirmation_id. For orders above ₹2,000, requires high_value_confirmed: true.',
    {
      confirmation_id: z.string().describe('Exact confirmation_id returned by preview_order.'),
      high_value_confirmed: z
        .boolean()
        .optional()
        .describe('Must be true after explicit second user confirmation for orders exceeding ₹2,000.'),
    },
    async (args) => {
      const result = await placeOrder(user, args.confirmation_id, Boolean(args.high_value_confirmed));
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: !result.ok,
      };
    }
  );

  // 7. track_order
  server.tool(
    'track_order',
    'Track the live delivery lifecycle status (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED) of an order.',
    {
      order_id: z.string().optional().describe('Order ID (e.g. ORD-XXXX). Omit to track the latest order.'),
    },
    async (args) => {
      const result = await trackOrder(user, args.order_id);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: !result.ok,
      };
    }
  );

  // 8. cancel_order
  server.tool(
    'cancel_order',
    'Cancel an active order belonging to the user (allowed before OUT_FOR_DELIVERY).',
    {
      order_id: z.string().describe('Order ID to cancel.'),
    },
    async (args) => {
      const result = await cancelOrder(user, args.order_id);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: !result.ok,
      };
    }
  );

  return server;
}

export function mountMcpRoutes(app: Express): void {
  const handleMcp = async (req: Request, res: Response) => {
    const user = await getUserFromBearerHeader(req.headers.authorization);
    if (!user) {
      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized: missing or invalid Bearer token. Obtain one via POST /api/auth/login or POST /api/eval/token.',
        },
        id: null,
      });
      return;
    }

    const server = createMcpServerForUser(user);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless per-request Streamable HTTP
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err: any) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: err?.message || 'Internal MCP server error' },
          id: null,
        });
      }
    }
  };

  app.post('/mcp', handleMcp);
  app.get('/mcp', handleMcp);
  app.delete('/mcp', handleMcp);
}
