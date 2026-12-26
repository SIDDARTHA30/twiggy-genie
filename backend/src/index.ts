import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { db } from './db/client.js';
import { initializeSchema } from './db/schema.js';
import { seedDatabaseIfEmpty } from './db/seed.js';
import { authRouter } from './routes/auth.js';
import { commerceRouter } from './routes/commerce.js';
import { chatRouter } from './routes/chat.js';
import { groupRouter } from './routes/group.js';
import { mountMcpRoutes } from './mcp/server.js';
import { startOrderSimulator } from './services/commerce.js';

export async function createApp() {
  await db.init();
  await initializeSchema();
  const seeded = await seedDatabaseIfEmpty();

  const app = express();
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/health', async (_req, res) => {
    try {
      const rCount = await db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM restaurants');
      const dCount = await db.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM dishes');
      res.json({
        status: 'ok',
        service: 'twiggy-genie-backend',
        db_mode: db.mode,
        ai_engine: config.geminiApiKey ? `gemini (${config.geminiModel})` : 'local-fallback (set GEMINI_API_KEY in .env)',
        restaurants: Number(rCount.rows[0]?.count || seeded.restaurants),
        dishes: Number(dCount.rows[0]?.count || seeded.dishes),
        mcp_endpoint: '/mcp',
      });
    } catch (err: any) {
      res.status(503).json({
        status: 'error',
        service: 'twiggy-genie-backend',
        error: err?.message || 'Database health check failed',
      });
    }
  });

  // Live Gemini API connectivity diagnostic (never exposes the API key)
  app.get('/health/gemini', async (_req, res) => {
    if (!config.geminiApiKey) {
      res.json({
        ok: false,
        gemini_connected: false,
        model: config.geminiModel,
        error: 'GEMINI_API_KEY is not set in .env',
      });
      return;
    }
    const t0 = Date.now();
    try {
      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const resp = await ai.models.generateContent({
        model: config.geminiModel,
        contents: 'Reply with only the two words: Gemini Ready',
      });
      res.json({
        ok: true,
        gemini_connected: true,
        model: config.geminiModel,
        latency_ms: Date.now() - t0,
        reply: (resp.text || '').trim(),
      });
    } catch (err: any) {
      res.status(502).json({
        ok: false,
        gemini_connected: false,
        model: config.geminiModel,
        latency_ms: Date.now() - t0,
        error: err?.message || 'Gemini API request failed',
      });
    }
  });

  // Commerce, Auth, Chat & Group Order APIs
  app.use('/api', authRouter);
  app.use('/api', commerceRouter);
  app.use('/api', chatRouter);
  app.use('/api', groupRouter);

  // Remote Streamable HTTP MCP Server at /mcp
  mountMcpRoutes(app);

  return app;
}

// Start server when run directly
const isDirectRun = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isDirectRun) {
  createApp()
    .then((app) => {
      startOrderSimulator(12000);
      app.listen(config.port, () => {
        console.log(`\n🔥 Twiggy Genie API + MCP Server running at http://localhost:${config.port}`);
        console.log(`   ├─ Health:      http://localhost:${config.port}/health`);
        console.log(`   ├─ MCP Server:  http://localhost:${config.port}/mcp (Streamable HTTP)`);
        console.log(`   ├─ Eval Token:  POST http://localhost:${config.port}/api/eval/token`);
        console.log(`   └─ DB Mode:     ${db.mode} | AI: ${config.geminiApiKey ? config.geminiModel : 'local-fallback'}\n`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Twiggy Genie backend:', err);
      process.exit(1);
    });
}
