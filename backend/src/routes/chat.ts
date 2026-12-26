import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db/client.js';
import { requireAuth, type AuthenticatedRequest } from '../security/auth.js';
import { runGenieAgent, type ChatTurnMessage } from '../agent/genie.js';

export const chatRouter = Router();

// Get user chat history
chatRouter.get('/chat/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rows = await db.query(
    'SELECT id, role, content, tool_calls, created_at FROM chat_messages WHERE user_id = $1 ORDER BY created_at ASC LIMIT 60',
    [req.user!.id]
  );
  res.json({ messages: rows.rows });
});

// Clear chat history
chatRouter.delete('/chat/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  await db.query('DELETE FROM chat_messages WHERE user_id = $1', [req.user!.id]);
  res.json({ ok: true });
});

// Streaming Genie Chat (SSE) or JSON mode (?stream=false for eval script)
chatRouter.post('/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  const message = String(req.body?.message || '').trim();
  const wantStream = req.query.stream !== 'false' && req.body?.stream !== false;

  if (!message) {
    res.status(400).json({ error: 'message is required.' });
    return;
  }

  // Load recent conversation history for multi-turn context
  const historyRows = await db.query(
    'SELECT role, content FROM chat_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 12',
    [user.id]
  );
  const history: ChatTurnMessage[] = historyRows.rows
    .reverse()
    .map((r) => ({ role: r.role as 'user' | 'assistant', content: r.content }));

  // Persist user message
  await db.query(
    'INSERT INTO chat_messages (id, user_id, role, content) VALUES ($1, $2, $3, $4)',
    [`msg_${crypto.randomUUID().slice(0, 12)}`, user.id, 'user', message]
  );

  if (!wantStream) {
    try {
      const result = await runGenieAgent(user, message, history);
      await db.query(
        'INSERT INTO chat_messages (id, user_id, role, content, tool_calls) VALUES ($1, $2, $3, $4, $5::jsonb)',
        [
          `msg_${crypto.randomUUID().slice(0, 12)}`,
          user.id,
          'assistant',
          result.reply,
          JSON.stringify(result.tool_calls),
        ]
      );
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Genie encountered an error.' });
    }
    return;
  }

  // SSE Streaming Response (G1)
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: any) => {
    if (res.writableEnded || res.destroyed) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await runGenieAgent(user, message, history, {
      onStatus: (status) => sendEvent('status', { message: status }),
      onToolCall: (trace) => sendEvent('tool_call', trace),
      onToken: (chunk) => sendEvent('token', { chunk }),
      onCartUpdate: (cart) => sendEvent('cart_update', cart),
      onOrderUpdate: (order) => sendEvent('order_update', order),
    });

    await db.query(
      'INSERT INTO chat_messages (id, user_id, role, content, tool_calls) VALUES ($1, $2, $3, $4, $5::jsonb)',
      [
        `msg_${crypto.randomUUID().slice(0, 12)}`,
        user.id,
        'assistant',
        result.reply,
        JSON.stringify(result.tool_calls),
      ]
    );

    sendEvent('done', {
      reply: result.reply,
      tool_calls: result.tool_calls,
      engine: result.engine,
      cart: result.cart,
      latest_preview: result.latest_preview,
      latest_order: result.latest_order,
    });
    res.end();
  } catch (err: any) {
    sendEvent('error', { message: err?.message || 'Genie encountered an error.' });
    res.end();
  }
});
