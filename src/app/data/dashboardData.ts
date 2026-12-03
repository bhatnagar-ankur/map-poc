// ─────────────────────────────────────────────────────────────────
//  Infrastructure Dashboard — procedural mock dataset (POC)
//  All volumes are realistic-but-fake, generated from a fixed seed so
//  the output is identical across renders and builds. Footprint is
//  intentionally scoped to North America + Europe (PRD §5).
//  No optimization / clustering — every point is plotted (PRD §11–13).
// ─────────────────────────────────────────────────────────────────

export type DashLayerKey =
  | 'fibre_routes' | 'countries' | 'transatlantic' | 'pops'
  | 'cities' | 'subsea_stations' | 'owned_terrestrial' | 'owned_subsea';

type Lng = number; type Lat = number;
type Position = [Lng, Lat];

interface PointFeature { type: 'Feature'; geometry: { type: 'Point'; coordinates: Position }; properties: Record<string, unknown>; }
interface LineFeature { type: 'Feature'; geometry: { type: 'LineString'; coordinates: Position[] }; properties: Record<string, unknown>; }
export interface FC<F> { type: 'FeatureCollection'; features: F[]; }

// ── Seeded PRNG (mulberry32) — deterministic across runs ──────────
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Roughly-gaussian jitter (sum of uniforms) so scatter clusters around metros.
function jitter(rnd: () => number, spread: number) {
  return ((rnd() + rnd() + rnd()) / 3 - 0.5) * 2 * spread;
}

// ── Metro anchors (lon, lat, weight) — denser metros get more points ──
interface Metro { name: string; lon: number; lat: number; w: number; region: 'na' | 'eu'; }

const METROS_NA: Metro[] = [
  { name: 'New York', lon: -74.01, lat: 40.71, w: 10, region: 'na' },
  { name: 'Washington', lon: -77.04, lat: 38.91, w: 9, region: 'na' },
  { name: 'Ashburn', lon: -77.49, lat: 39.04, w: 9, region: 'na' },
  { name: 'Boston', lon: -71.06, lat: 42.36, w: 6, region: 'na' },
  { name: 'Atlanta', lon: -84.39, lat: 33.75, w: 7, region: 'na' },
  { name: 'Miami', lon: -80.19, lat: 25.76, w: 6, region: 'na' },
  { name: 'Chicago', lon: -87.63, lat: 41.88, w: 8, region: 'na' },
  { name: 'Dallas', lon: -96.80, lat: 32.78, w: 7, region: 'na' },
  { name: 'Houston', lon: -95.37, lat: 29.76, w: 5, region: 'na' },
  { name: 'Denver', lon: -104.99, lat: 39.74, w: 4, region: 'na' },
  { name: 'Los Angeles', lon: -118.24, lat: 34.05, w: 8, region: 'na' },
  { name: 'San Francisco', lon: -122.42, lat: 37.77, w: 8, region: 'na' },
  { name: 'Seattle', lon: -122.33, lat: 47.61, w: 5, region: 'na' },
  { name: 'Phoenix', lon: -112.07, lat: 33.45, w: 4, region: 'na' },
  { name: 'Minneapolis', lon: -93.27, lat: 44.98, w: 4, region: 'na' },
  { name: 'Salt Lake City', lon: -111.89, lat: 40.76, w: 3, region: 'na' },
  { name: 'Toronto', lon: -79.38, lat: 43.65, w: 6, region: 'na' },
  { name: 'Montreal', lon: -73.57, lat: 45.50, w: 4, region: 'na' },
  { name: 'Vancouver', lon: -123.12, lat: 49.28, w: 4, region: 'na' },
  { name: 'Mexico City', lon: -99.13, lat: 19.43, w: 5, region: 'na' },
];

const METROS_EU: Metro[] = [
  { name: 'London', lon: -0.13, lat: 51.51, w: 10, region: 'eu' },
  { name: 'Paris', lon: 2.35, lat: 48.86, w: 9, region: 'eu' },
  { name: 'Amsterdam', lon: 4.90, lat: 52.37, w: 9, region: 'eu' },
  { name: 'Frankfurt', lon: 8.68, lat: 50.11, w: 10, region: 'eu' },
  { name: 'Madrid', lon: -3.70, lat: 40.42, w: 6, region: 'eu' },
  { name: 'Barcelona', lon: 2.17, lat: 41.39, w: 5, region: 'eu' },
  { name: 'Milan', lon: 9.19, lat: 45.46, w: 6, region: 'eu' },
  { name: 'Rome', lon: 12.50, lat: 41.90, w: 5, region: 'eu' },
  { name: 'Munich', lon: 11.58, lat: 48.14, w: 5, region: 'eu' },
  { name: 'Berlin', lon: 13.40, lat: 52.52, w: 6, region: 'eu' },
  { name: 'Hamburg', lon: 9.99, lat: 53.55, w: 4, region: 'eu' },
  { name: 'Zurich', lon: 8.54, lat: 47.41, w: 5, region: 'eu' },
  { name: 'Vienna', lon: 16.37, lat: 48.21, w: 4, region: 'eu' },
  { name: 'Warsaw', lon: 21.01, lat: 52.23, w: 4, region: 'eu' },
  { name: 'Stockholm', lon: 18.07, lat: 59.33, w: 4, region: 'eu' },
  { name: 'Oslo', lon: 10.75, lat: 59.91, w: 3, region: 'eu' },
  { name: 'Copenhagen', lon: 12.57, lat: 55.68, w: 4, region: 'eu' },
  { name: 'Helsinki', lon: 24.94, lat: 60.17, w: 3, region: 'eu' },
  { name: 'Dublin', lon: -6.26, lat: 53.35, w: 4, region: 'eu' },
  { name: 'Lisbon', lon: -9.14, lat: 38.72, w: 3, region: 'eu' },
  { name: 'Brussels', lon: 4.35, lat: 50.85, w: 4, region: 'eu' },
  { name: 'Prague', lon: 14.42, lat: 50.08, w: 3, region: 'eu' },
  { name: 'Bucharest', lon: 26.10, lat: 44.43, w: 3, region: 'eu' },
  { name: 'Athens', lon: 23.73, lat: 37.98, w: 3, region: 'eu' },
  { name: 'Marseille', lon: 5.37, lat: 43.30, w: 3, region: 'eu' },
];

const ALL_METROS = [...METROS_NA, ...METROS_EU];

// Weighted pick of a metro from the cumulative-weight table.
function makeWeightedPicker(metros: Metro[]) {
  const cum: number[] = [];
  let total = 0;
  for (const m of metros) { total += m.w; cum.push(total); }
  return (rnd: () => number) => {
    const x = rnd() * total;
    for (let i = 0; i < cum.length; i++) if (x <= cum[i]) return metros[i];
    return metros[metros.length - 1];
  };
}

// ── Point-layer generator: scatter `count` points around weighted metros ──
function scatterPoints(count: number, spread: number, seed: number, prefix: string, kind: string): FC<PointFeature> {
  const rnd = mulberry32(seed);
  const pick = makeWeightedPicker(ALL_METROS);
  const features: PointFeature[] = [];
  for (let i = 0; i < count; i++) {
    const m = pick(rnd);
    const lon = m.lon + jitter(rnd, spread);
    const lat = m.lat + jitter(rnd, spread * 0.7);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: { id: `${prefix}-${i}`, name: `${m.name} ${kind} ${i % 97}`, metro: m.name, region: m.region },
    });
  }
  return { type: 'FeatureCollection', features };
}

// ── Terrestrial fibre mesh: each metro → nearest 3 same-region metros ──
function buildMesh(metros: Metro[], k: number): LineFeature[] {
  const lines: LineFeature[] = [];
  const seen = new Set<string>();
  for (const a of metros) {
    const nearest = metros
      .filter(b => b !== a)
      .map(b => ({ b, d: (a.lon - b.lon) ** 2 + (a.lat - b.lat) ** 2 }))
      .sort((x, y) => x.d - y.d)
      .slice(0, k);
    for (const { b } of nearest) {
      const key = [a.name, b.name].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [[a.lon, a.lat], [b.lon, b.lat]] },
        properties: { name: `${a.name}–${b.name}`, region: a.region },
      });
    }
  }
  return lines;
}

const FIBRE_LINES = [...buildMesh(METROS_NA, 3), ...buildMesh(METROS_EU, 3)];

// ── Transatlantic subsea cable systems — labelled pairs (US/CAN ↔ EU) ──
const TRANSATLANTIC_PAIRS: { name: string; from: Position; to: Position }[] = [
  { name: 'EXA Express',     from: [-74.01, 40.71], to: [-0.13, 51.51] },
  { name: 'EXA North',       from: [-71.06, 42.36], to: [-6.26, 53.35] },
  { name: 'Atlantic Crossing', from: [-74.4, 39.4], to: [-5.05, 50.10] },
  { name: 'Iberia Link',     from: [-80.19, 25.76], to: [-9.14, 38.72] },
  { name: 'Nordic Bridge',   from: [-73.57, 45.50], to: [5.7, 59.0] },
  { name: 'Celtic Span',     from: [-71.06, 42.36], to: [-8.5, 51.9] },
  { name: 'South Atlantic',  from: [-80.19, 25.76], to: [-8.9, 37.95] },
  { name: 'Channel Reach',   from: [-74.01, 40.71], to: [-2.7, 48.5] },
];
// A couple of extra (unlabelled) subsea systems so "Owned Subsea" > the 8 transatlantic.
const EXTRA_SUBSEA_PAIRS: { name: string; from: Position; to: Position }[] = [
  { name: 'Halifax–Bude',    from: [-63.6, 44.6], to: [-4.55, 50.83] },
  { name: 'Virginia–Bilbao', from: [-75.98, 36.85], to: [-2.9, 43.4] },
];

function pairsToLines(pairs: { name: string; from: Position; to: Position }[]): LineFeature[] {
  return pairs.map(p => ({
    type: 'Feature' as const,
    geometry: { type: 'LineString' as const, coordinates: [p.from, p.to] },
    properties: { name: p.name, kind: 'subsea' },
  }));
}

// ── Subsea cable landing stations — coastal anchors (22) ──────────
const LANDING_ANCHORS: { name: string; lon: number; lat: number }[] = [
  // US / Canada east coast
  { name: 'Wall, NJ', lon: -74.02, lat: 40.16 }, { name: 'Virginia Beach', lon: -75.98, lat: 36.85 },
  { name: 'Myrtle Beach', lon: -78.90, lat: 33.69 }, { name: 'Lynn, MA', lon: -70.95, lat: 42.47 },
  { name: 'Jacksonville', lon: -81.40, lat: 30.33 }, { name: 'Halifax', lon: -63.57, lat: 44.65 },
  // UK / Ireland
  { name: 'Bude', lon: -4.55, lat: 50.83 }, { name: "Land's End", lon: -5.71, lat: 50.07 },
  { name: 'Southport', lon: -3.01, lat: 53.65 }, { name: 'Cork', lon: -8.49, lat: 51.90 },
  // France
  { name: 'Plérin', lon: -2.75, lat: 48.53 }, { name: 'Marseille', lon: 5.37, lat: 43.30 },
  // Iberia
  { name: 'Bilbao', lon: -2.93, lat: 43.36 }, { name: 'Conil', lon: -6.09, lat: 36.28 },
  { name: 'Carcavelos', lon: -9.33, lat: 38.69 }, { name: 'Sines', lon: -8.87, lat: 37.95 },
  // Nordics / NL / DK
  { name: 'Stavanger', lon: 5.73, lat: 58.97 }, { name: 'Blaabjerg', lon: 8.30, lat: 55.64 },
  { name: 'Zandvoort', lon: 4.53, lat: 52.37 },
  // Italy
  { name: 'Genoa', lon: 8.93, lat: 44.41 }, { name: 'Bari', lon: 16.87, lat: 41.13 },
  { name: 'Catania', lon: 15.09, lat: 37.50 },
];

const SUBSEA_STATION_FC: FC<PointFeature> = {
  type: 'FeatureCollection',
  features: LANDING_ANCHORS.map((a, i) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
    properties: { id: `cls-${i}`, name: a.name, kind: 'landing-station' },
  })),
};

// ── Country highlights — 37 ISO-3 codes (NA + Europe) ─────────────
export const DASH_COUNTRY_ISO: string[] = [
  // North America (3)
  'USA', 'CAN', 'MEX',
  // Europe (34)
  'GBR', 'IRL', 'FRA', 'DEU', 'NLD', 'BEL', 'LUX', 'CHE', 'AUT', 'ITA',
  'ESP', 'PRT', 'DNK', 'SWE', 'NOR', 'FIN', 'POL', 'CZE', 'SVK', 'HUN',
  'ROU', 'BGR', 'GRC', 'HRV', 'SVN', 'EST', 'LVA', 'LTU', 'UKR', 'ISL',
  'SRB', 'MKD', 'ALB', 'MLT',
];

// ── Exported layer datasets ──────────────────────────────────────
export const DASH_POPS = scatterPoints(520, 1.3, 0xA11CE, 'pop', 'PoP');
export const DASH_CITIES = scatterPoints(320, 2.0, 0xC17, 'city', 'Metro');
export const DASH_SUBSEA_STATIONS = SUBSEA_STATION_FC;
export const DASH_FIBRE_ROUTES: FC<LineFeature> = { type: 'FeatureCollection', features: FIBRE_LINES };
export const DASH_TRANSATLANTIC: FC<LineFeature> = { type: 'FeatureCollection', features: pairsToLines(TRANSATLANTIC_PAIRS) };
export const DASH_SUBSEA_CABLES: FC<LineFeature> = {
  type: 'FeatureCollection',
  features: pairsToLines([...TRANSATLANTIC_PAIRS, ...EXTRA_SUBSEA_PAIRS]),
};

// ── Card definitions (PRD §6) — values & count are fixed ─────────
// Each card carries a subtle, distinct accent `color`; the map layer for that
// card is drawn in the same colour so the selection reads consistently.
export interface DashMetric {
  key: DashLayerKey;
  label: string;
  value: string;
  icon: string;        // lucide key, mapped in Dashboard.tsx
  color: string;       // subtle per-card accent + map highlight colour
}

export const DASH_METRICS: DashMetric[] = [
  { key: 'fibre_routes',     label: 'Fibre Route Length',          value: '175,000+', icon: 'route',       color: '#3E63DD' },
  { key: 'countries',        label: 'Countries',                   value: '37',       icon: 'globe',       color: '#4C8C5A' },
  { key: 'transatlantic',    label: 'Transatlantic Cable Systems', value: '8',        icon: 'waypoints',   color: '#1FA2A6' },
  { key: 'pops',             label: 'POPs',                        value: '500+',     icon: 'radio-tower', color: '#7C5CFC' },
  { key: 'cities',           label: 'Cities',                      value: '300+',     icon: 'building',    color: '#E08C3B' },
  { key: 'subsea_stations',  label: 'Subsea Cable Landing Stations', value: '22+',    icon: 'subsea-cable', color: '#2D7FB8' },
  { key: 'owned_terrestrial', label: 'Owned Terrestrial Fibre',    value: 'c. 90%',   icon: 'spline',      color: '#5B9279' },
  { key: 'owned_subsea',     label: 'Owned Subsea Cables',         value: 'c. 81%',   icon: 'cable',       color: '#0E8F9E' },
];

export const DASH_COLOR: Record<DashLayerKey, string> =
  DASH_METRICS.reduce((acc, m) => { acc[m.key] = m.color; return acc; }, {} as Record<DashLayerKey, string>);

// Lightweight NL → dashboard-layer matcher so the AI search/AI Mode can switch
// the visible layer when the dashboard is open. Returns null if nothing matches.
export function matchDashLayer(query: string): DashLayerKey | null {
  const q = query.toLowerCase();
  if (/\bowned\b.*\b(subsea|submarine|undersea)\b|\b(subsea|submarine)\b.*\bowned\b/.test(q)) return 'owned_subsea';
  if (/\bowned\b.*\b(terrestrial|land|fibre|fiber)\b/.test(q)) return 'owned_terrestrial';
  if (/transatlantic|trans-atlantic|atlantic cable/.test(q)) return 'transatlantic';
  if (/landing station|landing-station|\bcls\b|landing/.test(q)) return 'subsea_stations';
  if (/subsea|submarine|undersea|sea cable/.test(q)) return 'owned_subsea';
  if (/\bpop(s)?\b|point(s)? of presence|presence/.test(q)) return 'pops';
  if (/\bcit(y|ies)\b|metro/.test(q)) return 'cities';
  if (/countr(y|ies)|nation/.test(q)) return 'countries';
  if (/fibre|fiber|route|terrestrial|backbone|long-haul|long haul/.test(q)) return 'fibre_routes';
  return null;
}
