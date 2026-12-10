/**
 * Schematic transit diagram of the South Coast Railway network, drawn in SVG.
 * Positions are approximate (not to scale) and meant for orientation only.
 */

type Pt = [number, number];

const S: Record<string, Pt> = {
  srikakulam: [712, 78],
  vizianagaram: [664, 120],
  visakhapatnam: [612, 165],
  anakapalle: [562, 196],
  tuni: [508, 222],
  samalkot: [456, 244],
  rajahmundry: [402, 262],
  eluru: [338, 292],
  vijayawada: [276, 324],
  gudivada: [338, 340],
  bhimavaram: [392, 352],
  narasapur: [428, 384],
  machilipatnam: [336, 398],
  guntur: [228, 366],
  tenali: [282, 386],
  repalle: [316, 430],
  ongole: [262, 486],
  nellore: [246, 566],
  gudur: [236, 612],
  renigunta: [168, 640],
  kadapa: [120, 590],
  markapur: [168, 420],
  nandyal: [112, 452],
  kurnool: [74, 402],
  dhone: [84, 500],
  guntakal: [58, 552],
};

const line = (...ids: string[]) => ids.map((id) => S[id].join(',')).join(' ');

const ROUTES = [
  { id: 'main', color: '#c8102e', points: line('srikakulam', 'vizianagaram', 'visakhapatnam', 'anakapalle', 'tuni', 'samalkot', 'rajahmundry', 'eluru', 'vijayawada') },
  { id: 'south', color: '#c8102e', points: line('vijayawada', 'tenali', 'ongole', 'nellore', 'gudur', 'renigunta') },
  { id: 'gtl', color: '#1d5fbf', points: line('vijayawada', 'guntur', 'markapur', 'nandyal', 'dhone', 'guntakal') },
  { id: 'knl', color: '#1d5fbf', points: line('dhone', 'kurnool') },
  { id: 'delta', color: '#15803d', points: line('vijayawada', 'gudivada', 'bhimavaram', 'narasapur') },
  { id: 'mtm', color: '#15803d', points: line('gudivada', 'machilipatnam') },
  { id: 'north', color: '#ea7a0c', points: line('visakhapatnam', 'vizianagaram', 'srikakulam') },
  { id: 'tenali', color: '#7e22ce', points: line('guntur', 'tenali', 'repalle') },
  { id: 'rayalaseema', color: '#7e22ce', points: line('guntakal', 'kadapa', 'renigunta') },
];

const MAJOR = [
  { id: 'visakhapatnam', label: 'VISAKHAPATNAM', code: 'VSKP · Zonal HQ', dx: 16, dy: -6, anchor: 'start', fill: '#c8102e' },
  { id: 'vijayawada', label: 'VIJAYAWADA', code: 'BZA · This division', dx: -14, dy: -24, anchor: 'end', fill: '#15803d' },
  { id: 'guntur', label: 'GUNTUR', code: 'GNT · Division', dx: -14, dy: 4, anchor: 'end', fill: '#c8102e' },
  { id: 'guntakal', label: 'GUNTAKAL', code: 'GTL · Division', dx: 18, dy: -20, anchor: 'start', fill: '#1d5fbf' },
] as const;

const MINOR: { id: string; label: string; dx: number; dy: number; anchor?: 'start' | 'end' | 'middle' }[] = [
  { id: 'srikakulam', label: 'Srikakulam', dx: -10, dy: -6, anchor: 'end' },
  { id: 'vizianagaram', label: 'Vizianagaram', dx: -10, dy: -4, anchor: 'end' },
  { id: 'anakapalle', label: 'Anakapalle', dx: -10, dy: -6, anchor: 'end' },
  { id: 'tuni', label: 'Tuni', dx: -8, dy: -8, anchor: 'end' },
  { id: 'samalkot', label: 'Samalkot', dx: 0, dy: 22, anchor: 'middle' },
  { id: 'rajahmundry', label: 'Rajahmundry', dx: -4, dy: -12, anchor: 'middle' },
  { id: 'eluru', label: 'Eluru', dx: 0, dy: -12, anchor: 'middle' },
  { id: 'gudivada', label: 'Gudivada', dx: 10, dy: -6 },
  { id: 'bhimavaram', label: 'Bhimavaram', dx: 10, dy: -6 },
  { id: 'narasapur', label: 'Narasapur', dx: 10, dy: 4 },
  { id: 'machilipatnam', label: 'Machilipatnam', dx: 10, dy: 12 },
  { id: 'tenali', label: 'Tenali', dx: 10, dy: -4 },
  { id: 'repalle', label: 'Repalle', dx: 10, dy: 4 },
  { id: 'ongole', label: 'Ongole', dx: 10, dy: 4 },
  { id: 'nellore', label: 'Nellore', dx: 10, dy: 4 },
  { id: 'gudur', label: 'Gudur', dx: 10, dy: 6 },
  { id: 'renigunta', label: 'Renigunta', dx: 0, dy: 20, anchor: 'middle' },
  { id: 'kadapa', label: 'Kadapa', dx: 10, dy: 4 },
  { id: 'markapur', label: 'Markapur Road', dx: 0, dy: -10, anchor: 'middle' },
  { id: 'nandyal', label: 'Nandyal', dx: 10, dy: 12 },
  { id: 'kurnool', label: 'Kurnool', dx: 10, dy: -4 },
  { id: 'dhone', label: 'Dhone', dx: 10, dy: 4 },
];

const COAST = 'M800,0 L800,700 L236,700 L246,640 L262,590 L278,520 L300,470 L336,436 L398,416 L452,392 L438,350 L470,296 L540,250 L610,206 L676,148 L728,98 L770,40 L790,0 Z';

export function NetworkMap({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      viewBox="0 0 800 700"
      role="img"
      aria-labelledby="scor-map-title scor-map-desc"
      className="h-auto w-full"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <title id="scor-map-title">South Coast Railway network — schematic diagram</title>
      <desc id="scor-map-desc">
        Main line from Srikakulam through Visakhapatnam, Rajahmundry and Eluru to Vijayawada, continuing south through Tenali, Ongole, Nellore and Gudur to
        Renigunta. Branch lines run from Vijayawada to Bhimavaram, Narasapur and Machilipatnam, and from Guntur west to Guntakal.
      </desc>

      {/* Land and sea */}
      <rect width="800" height="700" fill="#f6f3ea" />
      <path d={COAST} fill="#d6e8f7" />
      <path d={COAST} fill="none" stroke="#a9c8e6" strokeWidth="2" />
      <text x="640" y="470" fill="#5b8fc4" fontSize="26" fontStyle="italic" fontWeight="600" textAnchor="middle">
        Bay of Bengal
      </text>

      {/* Neighbouring states */}
      <g fill="#9aa3b2" fontSize="16" fontWeight="700" letterSpacing="3">
        <text x="230" y="150">TELANGANA</text>
        <text x="600" y="40">ODISHA</text>
        <text x="40" y="660" fontSize="13">KARNATAKA</text>
        <text x="300" y="690" fontSize="13">TAMIL NADU</text>
      </g>

      {/* Onward direction arrows */}
      <g fontSize="11" fill="#475569" fontWeight="600">
        <Arrow from={S.srikakulam} to={[752, 44]} />
        <text x="742" y="34" textAnchor="end">to Howrah</text>
        <Arrow from={S.vijayawada} to={[232, 262]} />
        <text x="226" y="254" textAnchor="end">to Secunderabad</text>
        <Arrow from={S.renigunta} to={[150, 690]} />
        <text x="144" y="694" textAnchor="end">to Chennai</text>
        <Arrow from={S.guntakal} to={[18, 600]} />
        <text x="14" y="616">to Bengaluru</text>
      </g>

      {/* Lines: white casing, then colour */}
      {ROUTES.map((r) => (
        <polyline key={`${r.id}-c`} points={r.points} fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {ROUTES.map((r) => (
        <polyline key={r.id} points={r.points} fill="none" stroke={r.color} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      ))}

      {/* Standard stations */}
      {MINOR.map((m) => {
        const [x, y] = S[m.id];
        return (
          <g key={m.id}>
            <circle cx={x} cy={y} r="5.5" fill="#fff" stroke="#0b1c38" strokeWidth="2.5" />
            {!compact && (
              <text x={x + m.dx} y={y + m.dy} fontSize="13" fontWeight="600" fill="#0b1c38" textAnchor={m.anchor ?? 'start'} paintOrder="stroke" stroke="#f6f3ea" strokeWidth="4">
                {m.label}
              </text>
            )}
          </g>
        );
      })}

      {/* Major stations */}
      {MAJOR.map((m) => {
        const [x, y] = S[m.id];
        return (
          <g key={m.id}>
            <circle cx={x} cy={y} r="13" fill={m.fill} stroke="#fff" strokeWidth="3" />
            <Star cx={x} cy={y} r={7} />
            <text x={x + m.dx} y={y + m.dy} fontSize="15" fontWeight="800" fill={m.fill} textAnchor={m.anchor} paintOrder="stroke" stroke="#f6f3ea" strokeWidth="5">
              {m.label}
            </text>
            <text x={x + m.dx} y={y + m.dy + 15} fontSize="11" fontWeight="600" fill="#334155" textAnchor={m.anchor} paintOrder="stroke" stroke="#f6f3ea" strokeWidth="4">
              {m.code}
            </text>
          </g>
        );
      })}

      {/* Compass */}
      <g transform="translate(60 60)" aria-hidden>
        <circle r="22" fill="#fff" stroke="#cbd5e1" />
        <path d="M0,-18 L5,0 L0,18 L-5,0 Z" fill="#0b1c38" />
        <path d="M0,-18 L5,0 L-5,0 Z" fill="#c8102e" />
        <text y="-26" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0b1c38">N</text>
      </g>
    </svg>
  );
}

function Arrow({ from, to }: { from: Pt; to: Pt }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 8;
  const p1 = [x2 - h * Math.cos(a - 0.5), y2 - h * Math.sin(a - 0.5)];
  const p2 = [x2 - h * Math.cos(a + 0.5), y2 - h * Math.sin(a + 0.5)];
  return (
    <g stroke="#64748b" strokeWidth="2.5" fill="#64748b" strokeDasharray="0">
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray="5 4" />
      <polygon points={`${x2},${y2} ${p1.join(',')} ${p2.join(',')}`} stroke="none" />
    </g>
  );
}

function Star({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + rad * Math.cos(ang)).toFixed(1)},${(cy + rad * Math.sin(ang)).toFixed(1)}`;
  }).join(' ');
  return <polygon points={pts} fill="#fff" />;
}

export const MAP_LEGEND = [
  { color: '#c8102e', name: 'SCoR main line', path: 'Srikakulam – Visakhapatnam – Rajahmundry – Eluru – Vijayawada – Tenali – Ongole – Nellore – Gudur – Renigunta' },
  { color: '#1d5fbf', name: 'Vijayawada – Guntur – Guntakal', path: 'Guntur – Markapur Road – Nandyal – Dhone – Guntakal, with a branch to Kurnool' },
  { color: '#15803d', name: 'Delta lines', path: 'Vijayawada – Gudivada – Bhimavaram – Narasapur, and Gudivada – Machilipatnam' },
  { color: '#ea7a0c', name: 'North coast', path: 'Visakhapatnam – Vizianagaram – Srikakulam, onward to Odisha' },
  { color: '#7e22ce', name: 'Connecting lines', path: 'Guntur – Tenali – Repalle, and Guntakal – Kadapa – Renigunta' },
];
