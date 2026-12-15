const prisma = require('../config/prisma');
const { cached } = require('../utils/cache');

const MAX_ROWS = 5000;

/** Every public line. One query serves all visitors for a minute, or until a line changes. */
const publicLines = () =>
  cached('directory', 60, () =>
    prisma.landline.findMany({
      where: { isPublic: true },
      orderBy: [{ railwayDivision: 'asc' }, { department: 'asc' }, { officeName: 'asc' }],
      take: MAX_ROWS,
      select: {
        landlineNumber: true,
        department: true,
        officeName: true,
        railwayDivision: true,
        location: true,
        section: true,
        operationalStatus: true,
        latitude: true,
        longitude: true,
      },
    }),
  );

const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const unique = (rows, key) => [...new Set(rows.map((r) => r[key]))].sort();

/** Public directory listing (only records approved for public access). */
async function listDirectory({ division, department } = {}) {
  const all = await publicLines();
  const items = all.filter((l) => (!division || same(l.railwayDivision, division)) && (!department || same(l.department, department)));
  return { items, total: items.length, divisions: unique(all, 'railwayDivision'), departments: unique(all, 'department') };
}

module.exports = { listDirectory };
