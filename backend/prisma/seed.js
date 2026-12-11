/**
 * Seeds the first SUPER_ADMIN (from env) and, optionally, sample landline records.
 *
 * Required env: SEED_ADMIN_USERNAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
 * Optional:     SEED_SAMPLE_LANDLINES=true  (development only)
 */
const prisma = require('../src/config/prisma');
const { hashPassword } = require('../src/services/authService');
const { passwordPolicy } = require('../src/validators/authValidators');

const SAMPLE_LANDLINES = [
  ['04425361234', 'Signal & Telecom', 'Divisional Office', 'Chennai', 'Park Town, Chennai', 'Block B, Room 12', 'ACTIVE'],
  ['04425361235', 'Commercial', 'Chief Booking Office', 'Chennai', 'Chennai Central', 'Ground Floor, Counter Hall', 'ACTIVE'],
  ['04425361290', 'Electrical', 'Traction Sub-Station', 'Chennai', 'Basin Bridge', null, 'INACTIVE'],
  ['04428190011', 'Operating', 'Station Master Office', 'Chennai', 'Egmore', 'Platform 1', 'ACTIVE'],
  ['02223001100', 'Engineering', 'Senior Section Engineer (P.Way)', 'Mumbai', 'Dadar', 'Engineering Building, 2nd Floor', 'ACTIVE'],
  ['02223001101', 'Medical', 'Railway Hospital Enquiry', 'Mumbai', 'Byculla', 'OPD Block', 'ACTIVE'],
  ['01123345678', 'Security (RPF)', 'RPF Post', 'Delhi', 'New Delhi Station', 'Paharganj Side', 'ACTIVE'],
  ['01123345679', 'Personnel', 'Divisional Personnel Office', 'Delhi', 'State Entry Road', 'DRM Building, Room 204', 'ACTIVE'],
  ['08022876543', 'Mechanical', 'Coaching Depot', 'Bengaluru', 'Yesvantpur', 'Pit Line Office', 'ACTIVE'],
  ['03322201234', 'Accounts', 'Divisional Accounts Office', 'Howrah', 'Howrah Station', 'Accounts Wing', 'INACTIVE'],
];

// Approximate coordinates for the sample offices (for the map).
const SAMPLE_COORDS = {
  '04425361234': [13.0839, 80.273],
  '04425361235': [13.0827, 80.275],
  '04425361290': [13.103, 80.273],
  '04428190011': [13.078, 80.261],
  '02223001100': [19.0178, 72.8478],
  '02223001101': [18.979, 72.833],
  '01123345678': [28.643, 77.219],
  '01123345679': [28.644, 77.215],
  '08022876543': [13.023, 77.55],
  '03322201234': [22.583, 88.342],
};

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
      data: SAMPLE_LANDLINES.map(([landlineNumber, department, officeName, railwayDivision, location, section, operationalStatus]) => ({
        landlineNumber,
        department,
        officeName,
        railwayDivision,
        location,
        section,
        operationalStatus,
      })),
      skipDuplicates: true,
    });
    console.log(`Inserted ${count} sample landline record(s).`);
    for (const [landlineNumber, [latitude, longitude]] of Object.entries(SAMPLE_COORDS)) {
      await prisma.landline.updateMany({ where: { landlineNumber, latitude: null }, data: { latitude, longitude } });
    }
  }
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
