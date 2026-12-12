/**
 * SAMPLE landline directory for South Coast Railway (SCoR).
 *
 * Real division / station names, real STD codes and approximate station
 * coordinates — but every landline number is MADE UP (deterministic, seeded)
 * so the portal can be demonstrated without publishing real office numbers.
 * Replace with the division's official list via Admin → Landlines → Import.
 */

// Small deterministic PRNG so every run produces the same data.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [station, STD code, lat, lng, weight]
const DIVISIONS = [
  {
    name: 'Vijayawada',
    code: 'BZA',
    count: 90,
    stations: [
      ['Vijayawada Junction', '0866', 16.5175, 80.6198, 30],
      ['Rajahmundry', '0883', 17.0005, 81.804, 10],
      ['Eluru', '08812', 16.7107, 81.0952, 8],
      ['Bhimavaram Town', '08816', 16.5449, 81.5212, 6],
      ['Machilipatnam', '08672', 16.1875, 81.1389, 5],
      ['Gudivada Junction', '08674', 16.435, 80.993, 5],
      ['Tadepalligudem', '08818', 16.8138, 81.5212, 4],
      ['Samalkot Junction', '0884', 17.053, 82.169, 6],
      ['Tuni', '08854', 17.359, 82.546, 4],
      ['Ongole', '08592', 15.5057, 80.0499, 6],
      ['Nellore', '0861', 14.4426, 79.9865, 6],
    ],
  },
  {
    name: 'Visakhapatnam',
    code: 'VSKP',
    count: 65,
    stations: [
      ['Visakhapatnam', '0891', 17.7215, 83.2896, 30],
      ['Duvvada', '0891', 17.7, 83.15, 8],
      ['Simhachalam', '0891', 17.766, 83.25, 5],
      ['Anakapalle', '08924', 17.6913, 83.0039, 7],
      ['Vizianagaram Junction', '08922', 18.1067, 83.3956, 9],
      ['Srikakulam Road', '08942', 18.41, 83.9, 6],
    ],
  },
  {
    name: 'Guntur',
    code: 'GNT',
    count: 50,
    stations: [
      ['Guntur Junction', '0863', 16.3067, 80.4365, 22],
      ['Tenali Junction', '08644', 16.242, 80.64, 8],
      ['Narasaraopet', '08647', 16.234, 80.048, 6],
      ['Nadikudi Junction', '08649', 16.61, 79.71, 5],
      ['Markapur Road', '08596', 15.74, 79.27, 4],
      ['Repalle', '08648', 16.017, 80.829, 5],
    ],
  },
  {
    name: 'Guntakal',
    code: 'GTL',
    count: 60,
    stations: [
      ['Guntakal Junction', '08552', 15.17, 77.38, 18],
      ['Kurnool City', '08518', 15.8281, 78.0373, 8],
      ['Nandyal', '08514', 15.4786, 78.4836, 6],
      ['Dhone Junction', '08516', 15.395, 77.87, 5],
      ['Anantapur', '08554', 14.6819, 77.6006, 6],
      ['Kadapa', '08562', 14.4674, 78.8241, 6],
      ['Renigunta Junction', '0877', 13.64, 79.51, 5],
      ['Tirupati', '0877', 13.6288, 79.4192, 6],
      ['Adoni', '08512', 15.628, 77.275, 4],
    ],
  },
];

// Department -> offices. "HQ" offices only at the division's first (headquarters) station.
const DEPARTMENTS = {
  Commercial: ['Station Manager Office', 'Chief Booking Supervisor', 'Reservation Office', 'Parcel Office', 'Enquiry Counter', 'Goods Shed Office', 'Chief Ticket Inspector', 'HQ:Divisional Commercial Manager Office'],
  Operating: ['Station Master Office', 'Yard Master Office', 'Section Controller', 'Deputy Station Superintendent', 'HQ:Divisional Control Office', 'HQ:Senior Divisional Operations Manager Office'],
  Electrical: ['Traction Sub-Station', 'OHE Depot', 'Electrical Maintenance Depot', 'Power Controller', 'HQ:Senior Divisional Electrical Engineer Office'],
  Mechanical: ['Coaching Depot', 'Carriage & Wagon Depot', 'Pit Line Office', 'Sick Line Office', 'HQ:Diesel Loco Shed', 'HQ:Senior Divisional Mechanical Engineer Office'],
  Engineering: ['Section Engineer (P.Way)', 'Section Engineer (Works)', 'Bridge Inspector Office', 'HQ:Senior Divisional Engineer Office'],
  'Signal & Telecom': ['Section Engineer (Signal)', 'Section Engineer (Telecom)', 'Railway Telephone Exchange', 'Signal Maintenance Depot', 'HQ:Senior Divisional Signal & Telecom Engineer Office'],
  Accounts: ['Cash Office', 'Station Accounts Office', 'HQ:Divisional Accounts Office', 'HQ:Pay Bill Section'],
  Personnel: ['Personnel Section', 'Welfare Inspector Office', 'HQ:Divisional Personnel Office', 'HQ:Pension Cell'],
  Medical: ['Health Unit', 'HQ:Divisional Railway Hospital – Casualty', 'HQ:Divisional Railway Hospital – Enquiry', 'HQ:Divisional Railway Hospital – Pharmacy'],
  'Security (RPF)': ['RPF Post', 'RPF Out-Post', 'HQ:Divisional Security Control'],
  Stores: ['Stores Depot', 'HQ:Divisional Stores Office'],
  Safety: ['Safety Counsellor Office', 'HQ:Divisional Safety Office'],
  'General Administration': ['HQ:DRM Office – Reception', "HQ:DRM's Secretariat", 'HQ:Rajbhasha Section', 'HQ:Public Relations Office'],
  'SCoRWWO': ['HQ:SCoRWWO Office', 'HQ:Jack & Jill School', 'HQ:Asha Kiran Centre'],
};

const BLOCKS = ['Ground Floor', 'First Floor', 'Second Floor', 'Admin Block', 'Main Building', 'Platform 1', 'Platform 2', 'East Side', 'West Side'];

function pickWeighted(r, list) {
  const total = list.reduce((s, x) => s + x[4], 0);
  let n = r() * total;
  for (const x of list) {
    n -= x[4];
    if (n <= 0) return x;
  }
  return list[list.length - 1];
}

/** Returns ~265 sample landline records (deterministic). */
function generateScorSample() {
  const r = rng(20261212);
  const used = new Set();
  const out = [];
  const deptNames = Object.keys(DEPARTMENTS);

  for (const div of DIVISIONS) {
    const hq = div.stations[0][0];
    let seq = 0;
    let guard = 0;
    while (seq < div.count && guard < div.count * 20) {
      guard += 1;
      const st = pickWeighted(r, div.stations);
      const [station, std, lat, lng] = st;
      const dept = deptNames[Math.floor(r() * deptNames.length)];
      let office = DEPARTMENTS[dept][Math.floor(r() * DEPARTMENTS[dept].length)];
      if (office.startsWith('HQ:')) {
        if (station !== hq) continue; // HQ offices only at division HQ
        office = office.slice(3);
      }
      // 11-digit number: STD code + made-up local number starting with 2
      const localLen = 11 - std.length;
      let local = '2';
      while (local.length < localLen) local += Math.floor(r() * 10);
      const number = std + local;
      if (used.has(number)) continue;
      used.add(number);
      seq += 1;

      const active = r() > 0.14; // ~86% active
      const isPublic = !['Security (RPF)'].includes(dept) || r() > 0.5; // some RPF lines internal-only
      const section = r() > 0.25 ? `${BLOCKS[Math.floor(r() * BLOCKS.length)]}, Room ${100 + Math.floor(r() * 250)}` : null;

      out.push({
        landlineId: `SCOR-${div.code}-${String(seq).padStart(4, '0')}`,
        landlineNumber: number,
        department: dept,
        officeName: office,
        railwayDivision: div.name,
        location: station,
        section,
        operationalStatus: active ? 'ACTIVE' : 'INACTIVE',
        isPublic,
        latitude: Math.round((lat + (r() - 0.5) * 0.012) * 1e6) / 1e6,
        longitude: Math.round((lng + (r() - 0.5) * 0.012) * 1e6) / 1e6,
      });
    }
  }
  return out;
}

module.exports = { generateScorSample, DIVISIONS };
