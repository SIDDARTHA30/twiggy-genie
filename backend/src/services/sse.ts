import type { Response } from 'express';

interface SseClient {
  userId: string;
  orderId?: string;
  res: Response;
}

class OrderSseBus {
  private clients: Set<SseClient> = new Set();

  subscribe(userId: string, res: Response, orderId?: string): () => void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client: SseClient = { userId, orderId, res };
    this.clients.add(client);

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, orderId: orderId || 'all' })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // ignore broken pipe
      }
    }, 20000);

    return () => {
      clearInterval(keepAlive);
      this.clients.delete(client);
    };
  }

  emitOrderUpdate(userId: string, order: any): void {
    const payload = `event: order_update\ndata: ${JSON.stringify(order)}\n\n`;
    for (const client of this.clients) {
      if (client.userId !== userId) continue;
      if (client.orderId && client.orderId !== order.id) continue;
      try {
        client.res.write(payload);
      } catch {
        this.clients.delete(client);
      }
    }
  }
}

export const orderSseBus = new OrderSseBus();
