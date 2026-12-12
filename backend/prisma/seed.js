/**
 * Seeds the first SUPER_ADMIN (from env) and, optionally, sample landline records.
 *
 * Required env: SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
 * Optional:     SEED_SAMPLE_LANDLINES=true  (development only)
 */
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/services/authService');
const { passwordPolicy } = require('../src/validators/authValidators');

const { generateScorSample } = require('./sample-data/scor');


async function main() {
  const { SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
  if (SEED_ADMIN_USERNAME && SEED_ADMIN_EMAIL && SEED_ADMIN_PASSWORD) {
    const check = passwordPolicy.safeParse(SEED_ADMIN_PASSWORD);
    if (!check.success) throw new Error(`SEED_ADMIN_PASSWORD: ${check.error.issues[0].message}`);
    const existing = await prisma.admin.findUnique({ where: { username: SEED_ADMIN_USERNAME } });
    if (existing) {
      console.log(`Admin "${SEED_ADMIN_USERNAME}" already exists — left unchanged.`);
    } else {
      await prisma.admin.create({
        data: {
          username: SEED_ADMIN_USERNAME,
          email: SEED_ADMIN_EMAIL.toLowerCase(),
          passwordHash: await hashPassword(SEED_ADMIN_PASSWORD),
          role: 'SUPER_ADMIN',
        },
      });
      console.log(`Created SUPER_ADMIN "${SEED_ADMIN_USERNAME}".`);
    }
  } else {
    console.log('SEED_ADMIN_* not set — skipping admin creation (use `npm run create-admin`).');
  }

  if (process.env.SEED_SAMPLE_LANDLINES === 'true') {
    const { count } = await prisma.landline.createMany({
      data: generateScorSample().map(({ landlineId, ...l }) => l),
      skipDuplicates: true,
    });
    console.log(`Inserted ${count} South Coast Railway sample landline record(s). Run "npm run sample:scor" for sample complaints too.`);
  }
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
