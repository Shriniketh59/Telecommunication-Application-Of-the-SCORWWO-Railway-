const env = require('./config/env');
const prisma = require('./config/prisma');
const { createApp } = require('./app');
const { runEscalation } = require('./services/complaintService');

const ESCALATION_INTERVAL_MS = 10 * 60 * 1000;

async function main() {
  await prisma.$connect();
  const app = createApp();
  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(`[api] Railway portal API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });

  // SLA watchdog: flag overdue complaints and notify admins.
  const escalate = () =>
    runEscalation()
      .then((n) => n && console.log(`[sla] escalated ${n} overdue complaint(s)`))
      .catch((err) => console.error('[sla] escalation failed', err));
  escalate();
  const escalationTimer = setInterval(escalate, ESCALATION_INTERVAL_MS);
  escalationTimer.unref();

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
