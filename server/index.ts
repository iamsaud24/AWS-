import 'dotenv/config';
import { createApp } from './app';
import { createDatabase } from './db';

async function main() {
  const db = createDatabase();
  await db.init();

  const port = Number(process.env.PORT || process.env.API_PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  const app = createApp(db);

  const server = app.listen(port, host, () => {
    console.log(
      `[Alloy Wheel Works] Server listening on http://${host}:${port} (DB: ${db.dialect})`
    );
  });

  const shutdown = async () => {
    console.log('[Alloy Wheel Works] Shutting down gracefully...');
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[Alloy Wheel Works] Failed to start server:', err);
  process.exit(1);
});
