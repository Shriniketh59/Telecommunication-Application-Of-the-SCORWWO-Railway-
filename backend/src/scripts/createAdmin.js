/**
 * Creates (or resets) an admin account from the command line.
 * Admins can never be created through the public website.
 *
 *   npm run create-admin -- --username ops1 --email ops1@railway.example --role ADMIN
 * The password is read from the ADMIN_PASSWORD env var or prompted for (hidden).
 */
const readline = require('readline');
const prisma = require('../config/prisma');
const { hashPassword } = require('../services/authService');
const { passwordPolicy } = require('../validators/authValidators');
const { ROLES } = require('../config/constants');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main() {
  const username = arg('username');
  const email = arg('email')?.toLowerCase();
  const role = (arg('role') || 'ADMIN').toUpperCase();
  if (!username || !email) {
    console.error('Usage: npm run create-admin -- --username <name> --email <email> [--role SUPER_ADMIN|ADMIN|VIEWER]');
    process.exit(1);
  }
  if (!Object.values(ROLES).includes(role)) {
    console.error(`Role must be one of ${Object.values(ROLES).join(', ')}`);
    process.exit(1);
  }

  const password = process.env.ADMIN_PASSWORD || (await promptHidden('Password: '));
  const check = passwordPolicy.safeParse(password);
  if (!check.success) {
    console.error(check.error.issues[0].message);
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const admin = await prisma.admin.upsert({
    where: { username },
    update: { email, role, passwordHash, isActive: true, failedLoginAttempts: 0, lockedUntil: null, tokenVersion: { increment: 1 } },
    create: { username, email, role, passwordHash },
  });
  console.log(`Admin "${admin.username}" (${admin.role}) is ready.`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
