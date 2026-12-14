import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer, type Plugin } from 'vite';
import { env } from './server/config/env.ts';
import { getDataStore } from './server/database/store.ts';
import { createAiRouter } from './server/routes/aiRoutes.ts';
import { createAlertRouter } from './server/routes/alertRoutes.ts';
import { createAnalyticsRouter } from './server/routes/analyticsRoutes.ts';
import { createAuthRouter } from './server/routes/authRoutes.ts';
import { createExpenseRouter } from './server/routes/expenseRoutes.ts';
import { createProductRouter } from './server/routes/productRoutes.ts';
import { createSalesRouter } from './server/routes/salesRoutes.ts';
import { createSettingsRouter } from './server/routes/settingsRoutes.ts';

async function startServer() {
  // Initialize persistent SQLite database store (./data/vyapaarai.db)
  await getDataStore();

  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', async (_req, res) => {
    const store = await getDataStore();
    res.json({
      status: 'ok',
      service: 'VyapaarAI',
      dbMode: store.mode,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/products', createProductRouter());
  app.use('/api/sales', createSalesRouter());
  app.use('/api/expenses', createExpenseRouter());
  app.use('/api/alerts', createAlertRouter());
  app.use('/api/analytics', createAnalyticsRouter());
  app.use('/api/settings', createSettingsRouter());
  app.use('/api/ai', createAiRouter());

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (env.nodeEnv !== 'production') {
    const disableHmrSocketPlugin: Plugin = {
      name: 'disable-hmr-websocket-in-middleware-mode',
      enforce: 'post',
      transform(code, id) {
        if (id.includes('vite/dist/client/client.mjs')) {
          return code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middleware mode */'
          );
        }
        return null;
      },
    };
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      plugins: [disableHmrSocketPlugin],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[VyapaarAI] Server listening on http://0.0.0.0:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[VyapaarAI] Fatal server startup error:', err);
  process.exit(1);
});
