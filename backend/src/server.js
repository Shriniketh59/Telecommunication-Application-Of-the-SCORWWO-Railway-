const env = require('./config/env');
const prisma = require('./config/prisma');
const { createApp } = require('./app');

async function main() {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(`[api] Railway portal API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal} received, shutting down`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch(async (err) => {
  console.error('[api] failed to start', err);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
