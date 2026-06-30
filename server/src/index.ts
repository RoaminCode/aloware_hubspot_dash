import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { env } from './env.js';
import { prisma } from './db/client.js';
import { metricsRouter } from './routes/metrics.js';
import { activityRouter } from './routes/activity.js';
import { syncRouter } from './routes/sync.js';
import { webhookRouter } from './routes/webhooks.js';
import { runFullSync } from './sync/index.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.use('/api', metricsRouter);
  app.use('/api', activityRouter);
  app.use('/api', syncRouter);
  app.use('/webhooks', webhookRouter);

  return app;
}

// Only start the server / cron when run directly, not when imported by tests.
const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[server] listening on http://localhost:${env.PORT}`);
  });

  if (!env.DISABLE_CRON && cron.validate(env.SYNC_CRON)) {
    cron.schedule(env.SYNC_CRON, async () => {
      console.log('[cron] starting scheduled sync');
      try {
        const summary = await runFullSync();
        console.log('[cron] sync done', summary);
      } catch (err) {
        console.error('[cron] sync failed', (err as Error).message);
      }
    });
    console.log(`[server] scheduled sync: ${env.SYNC_CRON}`);
  }

  const shutdown = async () => {
    console.log('[server] shutting down');
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
