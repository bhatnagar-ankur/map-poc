// ─────────────────────────────────────────────────────────────────
//  AI Search — natural-language interpreter (pure, no React).
//
//  This is an *enhancement layer* on top of the existing filter engine.
//  It never invents a new filtering mechanism: every interpretation is
//  expressed in terms of the primitives the app already has —
//    • quick.capacity  (route utilisation band)
//    • quick.status    (site / country status)
//    • quick.continent (region)
//    • advanced groups (networks / popTypes / services)
//    • focus           (which layer the map emphasises)
//    • navigate        (geo drill-down, via the existing search-navigate)
//
//  The component layer applies these through the same setters the
//  FilterBar uses, so AI-driven results are indistinguishable from a
//  user clicking the chips by hand.
// ─────────────────────────────────────────────────────────────────
import { QuickFilters } from './filters';
import { MapViewType } from './types';

export type AdvGroup = 'networks' | 'popTypes' | 'services';

export interface PlaceInfo { continent: string; place: string; }

/** Identifies which existing filter dimension a chip controls, so the
 *  component can revert exactly that dimension when the chip is removed. */
export type AIDim =
  | { type: 'capacity' }
  | { type: 'continent' }
  | { type: 'status' }
  | { type: 'advanced'; group: AdvGroup }
  | { type: 'focus' };

export interface AIChip {
  key: string;       // stable id for React + removal
  label: string;     // e.g. "Utilisation > 70%"
  dim: AIDim;        // which filter dimension to reset on remove
}

export interface AIPatch {
  quick?: Partial<QuickFilters>;
  /** narrow each listed advanced group to exactly its ids (others unchecked) */
  advanced?: { group: AdvGroup; ids: string[] }[];
  focus?: MapViewType;
  navigate?: string[];
}

export interface ClarifyOption { label: string; query: string; }
export interface Refinement { label: string; query: string; }

/** A single matching entity, listed in the dropdown for one-tap navigation. */
export interface AIResult {
  kind: 'route' | 'site' | 'country' | 'duct';
  id: string;
  title: string;
  sub: string;
}

/** Live state of the AI search assistant, shared by App (owner) and Header (view). */
export interface AISearchState {
  open: boolean;
  loading: boolean;
  mode: 'result' | 'clarify' | 'empty';
  query: string;
  summary: { label: string; value: string }[];
  chips: AIChip[];
  results: AIResult[];
  clarify: ClarifyOption[];
  refinements: Refinement[];
  noResultSuggestions: string[];
}

export interface Interpretation {
  kind: 'resolved' | 'ambiguous' | 'empty';
  patch: AIPatch;
  focus?: MapViewType;
  navigate?: string[];
  /** when the query was an A→B route request, the two resolved endpoints */
  routeEndpoints?: [PlaceInfo, PlaceInfo];
  /** human-readable "AI understood your request as" lines */
  summary: { label: string; value: string }[];
  /** removable filter chips mirroring what was applied */
  chips: AIChip[];
  /** lightweight follow-up suggestions */
  refinements: Refinement[];
  /** populated only when kind === 'ambiguous' */
  clarify: ClarifyOption[];
  /** offered in the no-results state */
  noResultSuggestions: string[];
}

// ── Lexicons ──────────────────────────────────────────────────────
const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];

const PLACE_TO_CONTINENT: Record<string, { continent: string; place: string }> = {
  // cities
  chennai: { continent: 'Asia', place: 'Chennai' }, bangalore: { continent: 'Asia', place: 'Bangalore' },
  bengaluru: { continent: 'Asia', place: 'Bangalore' }, mumbai: { continent: 'Asia', place: 'Mumbai' },
  delhi: { continent: 'Asia', place: 'Delhi' }, singapore: { continent: 'Asia', place: 'Singapore' },
  tokyo: { continent: 'Asia', place: 'Tokyo' }, shanghai: { continent: 'Asia', place: 'Shanghai' },
  riyadh: { continent: 'Asia', place: 'Riyadh' },
  london: { continent: 'Europe', place: 'London' }, paris: { continent: 'Europe', place: 'Paris' },
  frankfurt: { continent: 'Europe', place: 'Frankfurt' }, berlin: { continent: 'Europe', place: 'Berlin' },
  amsterdam: { continent: 'Europe', place: 'Amsterdam' }, madrid: { continent: 'Europe', place: 'Madrid' },
  milan: { continent: 'Europe', place: 'Milan' }, munich: { continent: 'Europe', place: 'Munich' },
  warsaw: { continent: 'Europe', place: 'Warsaw' }, vienna: { continent: 'Europe', place: 'Vienna' },
  zurich: { continent: 'Europe', place: 'Zurich' },
  'new york': { continent: 'North America', place: 'New York' },
  'san francisco': { continent: 'North America', place: 'San Francisco' },
  sf: { continent: 'North America', place: 'San Francisco' },
  toronto: { continent: 'North America', place: 'Toronto' }, houston: { continent: 'North America', place: 'Houston' },
  vancouver: { continent: 'North America', place: 'Vancouver' },
  'sao paulo': { continent: 'South America', place: 'São Paulo' },
  'são paulo': { continent: 'South America', place: 'São Paulo' },
  johannesburg: { continent: 'Africa', place: 'Johannesburg' }, 'cape town': { continent: 'Africa', place: 'Cape Town' },
  cairo: { continent: 'Africa', place: 'Cairo' },
  sydney: { continent: 'Oceania', place: 'Sydney' }, melbourne: { continent: 'Oceania', place: 'Melbourne' },
  // countries / regions
  india: { continent: 'Asia', place: 'India' }, china: { continent: 'Asia', place: 'China' },
  japan: { continent: 'Asia', place: 'Japan' }, 'saudi arabia': { continent: 'Asia', place: 'Saudi Arabia' },
  germany: { continent: 'Europe', place: 'Germany' }, france: { continent: 'Europe', place: 'France' },
  uk: { continent: 'Europe', place: 'United Kingdom' }, 'united kingdom': { continent: 'Europe', place: 'United Kingdom' },
  britain: { continent: 'Europe', place: 'United Kingdom' }, spain: { continent: 'Europe', place: 'Spain' },
  italy: { continent: 'Europe', place: 'Italy' },
  usa: { continent: 'North America', place: 'United States' }, 'united states': { continent: 'North America', place: 'United States' },
  america: { continent: 'North America', place: 'United States' }, canada: { continent: 'North America', place: 'Canada' },
  brazil: { continent: 'South America', place: 'Brazil' },
  'south africa': { continent: 'Africa', place: 'South Africa' }, egypt: { continent: 'Africa', place: 'Egypt' },
  australia: { continent: 'Oceania', place: 'Australia' },
};

// advanced-group lexicon: phrase → { group, id, label }
const ADVANCED_TERMS: { re: RegExp; group: AdvGroup; id: string; label: string }[] = [
  { re: /\bfibre|fiber\b/, group: 'services', id: 'Fibre', label: 'Service: Fibre' },
  { re: /\bethernet\b/, group: 'services', id: 'Ethernet', label: 'Service: Ethernet' },
  { re: /\bcolocation|colo\b/, group: 'services', id: 'Colocation', label: 'Service: Colocation' },
  { re: /wavelength\s*100|100g/, group: 'services', id: 'Wavelength 100G', label: 'Service: Wavelength 100G' },
  { re: /wavelength\s*10|10g/, group: 'services', id: 'Wavelength 10G', label: 'Service: Wavelength 10G' },
  { re: /\bedfa|amplif/, group: 'services', id: 'EDFA Amplification', label: 'Service: EDFA Amplification' },
  { re: /\bexa\b/, group: 'networks', id: 'exa', label: 'Network: EXA Infrastructure' },
  { re: /\baqua\b/, group: 'networks', id: 'aqua', label: 'Network: Aqua Comms' },
  { re: /\bpartner\b/, group: 'networks', id: 'partner', label: 'Network: Partner Network' },
  { re: /data\s*cent(re|er)|\bdc\b/, group: 'popTypes', id: 'DC', label: 'PoP type: Data Centre' },
  { re: /financial\s*exchange/, group: 'popTypes', id: 'Financial Exchange', label: 'PoP type: Financial Exchange' },
  { re: /\bcls\b/, group: 'popTypes', id: 'CLS', label: 'PoP type: CLS' },
  { re: /\bila\b|amplifier/, group: 'popTypes', id: 'ILA', label: 'PoP type: ILA' },
];

const VAGUE_TERMS = /\b(important|key|best|top|main|priority|critical ones|significant|notable|relevant)\b/;

// ── Helpers ───────────────────────────────────────────────────────
function capLabel(band: QuickFilters['capacity']): string {
  switch (band) {
    case 'high': return 'Utilisation > 70%';
    case 'medium': return 'Utilisation 30–70%';
    case 'low': return 'Utilisation < 30%';
    case 'build_in_progress': return 'Build in progress';
    default: return 'All utilisation';
  }
}

function detectFocus(q: string): MapViewType | undefined {
  if (/\bduct|ducts|subsea|submarine cable|cables?\b/.test(q)) return 'ducts';
  if (/\bsite|sites|pop|pops|facilit|node|data\s*cent|exchange|landing station\b/.test(q)) return 'sites';
  if (/\broute|routes|backbone|link|links|circuit|path|connection\b/.test(q)) return 'routes';
  if (/\bcountr|region|geograph|continent\b/.test(q)) return 'geomap';
  return undefined;
}

/** Capacity / utilisation intent. Handles explicit % thresholds and prose. */
function detectCapacity(q: string): QuickFilters['capacity'] | undefined {
  const pct = q.match(/(\d{1,3})\s*%/);
  const below = /\b(below|under|less than|<)\b/.test(q);
  if (pct) {
    const n = parseInt(pct[1], 10);
    if (below) return n <= 30 ? 'low' : n <= 70 ? 'medium' : 'high';
    if (n >= 70) return 'high';
    if (n >= 30) return 'medium';
    return 'low';
  }
  if (/\b(build|in progress|planned|under construction|being built|new build)\b/.test(q)) return 'build_in_progress';
  if (/\b(congest|critical|overload|saturat|immediate attention|attention|hot|maxed|over-?utilis|over-?utiliz|high utilis|high utiliz|busy|near capacity|at capacity|bottleneck)\b/.test(q)) return 'high';
  if (/\b(available|free|spare|headroom|under-?utilis|under-?utiliz|low utilis|low utiliz|capacity available|unused)\b/.test(q)) return 'low';
  if (/\b(moderate|medium|warning|mid)\b/.test(q)) return 'medium';
  return undefined;
}

function detectStatus(q: string): QuickFilters['status'] | undefined {
  if (/\b(offline|down|outage|dead|disconnected)\b/.test(q)) return 'alert';
  if (/\b(maintenance|servicing|degraded)\b/.test(q)) return 'warning';
  if (/\b(connected|online|healthy|operational|up\b)\b/.test(q)) return 'active';
  return undefined;
}

function detectPlace(q: string): PlaceInfo | undefined {
  // longest-key first so "south africa" beats "africa", "new york" matches, etc.
  const keys = Object.keys(PLACE_TO_CONTINENT).sort((a, b) => b.length - a.length);
  for (const k of keys) if (new RegExp(`\\b${k}\\b`).test(q)) return PLACE_TO_CONTINENT[k];
  for (const c of CONTINENTS) if (q.includes(c.toLowerCase())) return { continent: c, place: c };
  return undefined;
}

// Detect an origin→destination phrasing ("USA to Japan", "from London to NY",
// "between Berlin and Bangalore", "London → Tokyo") where both ends resolve to
// known places — i.e. the user is asking for a route, not a region.
function detectRoutePair(q: string): [PlaceInfo, PlaceInfo] | undefined {
  const m =
    q.match(/\bfrom\s+(.+?)\s+to\s+(.+?)\s*$/) ||
    q.match(/\bbetween\s+(.+?)\s+and\s+(.+?)\s*$/) ||
    q.match(/([a-z .'-]+?)\s*(?:->|→|–|—|\bto\b)\s*([a-z .'-]+)/);
  if (!m) return undefined;
  const a = detectPlace(` ${m[1].trim()} `);
  const b = detectPlace(` ${m[2].trim()} `);
  if (a && b && a.place !== b.place) return [a, b];
  return undefined;
}

// Does a route (named "City–City") connect the requested place pair? A city
// satisfies a place when it *is* that city, or sits on the same continent
// (so a country/continent token like "USA" matches "San Francisco").
export function placeForCity(city: string): PlaceInfo | undefined {
  return PLACE_TO_CONTINENT[city.toLowerCase().trim()];
}
// Canonical place names that are *cities* (route endpoints). A country or
// continent token (e.g. "USA", "Asia") is anything not in this set.
const CITY_NAMES = new Set<string>([
  'Chennai', 'Bangalore', 'Mumbai', 'Delhi', 'Singapore', 'Tokyo', 'Shanghai', 'Riyadh',
  'London', 'Paris', 'Frankfurt', 'Berlin', 'Amsterdam', 'Madrid', 'Milan', 'Munich',
  'Warsaw', 'Vienna', 'Zurich', 'New York', 'San Francisco', 'Toronto', 'Houston',
  'Vancouver', 'São Paulo', 'Johannesburg', 'Cape Town', 'Cairo', 'Sydney', 'Melbourne',
]);

export function routeMatchesPair(routeName: string, pair: [PlaceInfo, PlaceInfo]): boolean {
  const parts = routeName.split(/[–—-]/).map(s => s.trim());
  if (parts.length < 2) return false;
  const c1 = parts[0], c2 = parts[parts.length - 1];
  // A city token must match that exact city; a country/continent token matches
  // any endpoint on the same continent.
  const sat = (city: string, p: PlaceInfo) => {
    if (city.toLowerCase() === p.place.toLowerCase()) return true;
    if (CITY_NAMES.has(p.place)) return false;
    return placeForCity(city)?.continent === p.continent;
  };
  const [a, b] = pair;
  return (sat(c1, a) && sat(c2, b)) || (sat(c1, b) && sat(c2, a));
}

/** True when a resolved place is a city (a route endpoint) rather than a
 *  country / continent. Used by the conversation engine to decide how strict
 *  a region match should be. */
export function isCityPlace(p: PlaceInfo): boolean {
  return CITY_NAMES.has(p.place);
}

// ── Structured, per-dimension detection (conversation engine) ─────
// `interpretQuery` (above) drives the legacy one-shot dropdown. The AI Mode
// workspace instead needs to know *exactly which dimensions a single message
// mentioned* so it can merge them onto remembered context. `detectDims`
// exposes that, plus a few conversational intents (backbone / customers /
// explain / compare) the workspace surfaces in summaries and cards.
export interface Dims {
  capacity?: QuickFilters['capacity'];
  place?: PlaceInfo;
  status?: QuickFilters['status'];
  focus?: MapViewType;        // only when a layer word was explicitly present
  backbone: boolean;          // "backbone" / "primary" links
  customers: boolean;         // enterprise / customer intent
  explain: boolean;           // "why" / "explain" / "critical"
  compare: boolean;           // "compare" / "last week" / trend
  advanced: { group: AdvGroup; id: string; label: string }[];
  routePair?: [PlaceInfo, PlaceInfo];
  vague: boolean;             // a vague qualifier with nothing concrete
  any: boolean;               // matched at least one concrete dimension
}

export function detectDims(raw: string): Dims {
  const q = ` ${raw.toLowerCase().trim()} `;
  const routePair = detectRoutePair(q);
  let focus = detectFocus(q);
  const capacity = detectCapacity(q);
  const status = detectStatus(q);
  const place = routePair ? undefined : detectPlace(q);
  const backbone = /\bbackbone\b/.test(q);
  const customers = /\b(customer|customers|enterprise|client|clients|subscriber|subscribers|tenant)\b/.test(q);
  const explain = /\b(why|explain|reason|reasons|because|critical|risk)\b/.test(q);
  const compare = /\b(compare|comparison|last week|yesterday|previous|trend|trends|over time)\b/.test(q);
  // Customers live on sites, so a bare "affected customers" implies the sites layer.
  if (customers && !focus) focus = 'sites';
  if (backbone && !focus) focus = 'routes';

  const advanced: { group: AdvGroup; id: string; label: string }[] = [];
  for (const t of ADVANCED_TERMS)
    if (t.re.test(q) && !advanced.some(a => a.group === t.group && a.id === t.id))
      advanced.push({ group: t.group, id: t.id, label: t.label.split(': ')[1] });

  const any = !!(routePair || focus || capacity || status || place || backbone || customers || advanced.length);
  return {
    capacity, place, status, focus, backbone, customers, explain, compare,
    advanced, routePair, vague: VAGUE_TERMS.test(q), any,
  };
}

function refinementsFor(focus: MapViewType | undefined): Refinement[] {
  const compare: Refinement = { label: 'Compare with last week', query: 'compare with last week' };
  if (focus === 'sites') {
    return [
      { label: 'Show available capacity', query: 'sites with available capacity' },
      { label: 'Show affected customers', query: 'sites affecting customers' },
      compare,
    ];
  }
  if (focus === 'ducts') {
    return [
      { label: 'Show congested ducts', query: 'congested ducts' },
      { label: 'Show alternate routes', query: 'available routes' },
      compare,
    ];
  }
  // routes (default)
  return [
    { label: 'Show alternate routes', query: 'available routes' },
    { label: 'Show affected customers', query: 'sites affecting customers' },
    { label: 'Show available capacity', query: 'routes with available capacity' },
    compare,
  ];
}

// ── Main entry ────────────────────────────────────────────────────
export function interpretQuery(raw: string): Interpretation {
  const q = ` ${raw.toLowerCase().trim()} `;
  const patch: AIPatch = {};
  const summary: { label: string; value: string }[] = [];
  const chips: AIChip[] = [];

  const routePair = detectRoutePair(q);
  const focus = detectFocus(q);
  const capacity = detectCapacity(q);
  const status = detectStatus(q);
  // A route pair takes precedence over a single-region read of the query.
  const place = routePair ? undefined : detectPlace(q);

  // collect distinct advanced matches (one chip per group)
  const advByGroup = new Map<AdvGroup, { ids: string[]; labels: string[] }>();
  for (const t of ADVANCED_TERMS) {
    if (t.re.test(q)) {
      const cur = advByGroup.get(t.group) ?? { ids: [], labels: [] };
      if (!cur.ids.includes(t.id)) { cur.ids.push(t.id); cur.labels.push(t.label.split(': ')[1]); }
      advByGroup.set(t.group, cur);
    }
  }

  // ── Route A→B request ──
  if (routePair) {
    patch.focus = 'routes';
    summary.push({ label: 'Route', value: `${routePair[0].place} → ${routePair[1].place}` });
  }

  // ── Focus / layer ──
  if (focus && !routePair) {
    patch.focus = focus;
    const layerName = focus === 'geomap' ? 'Countries' : focus[0].toUpperCase() + focus.slice(1);
    summary.push({ label: 'Layer', value: layerName });
    if (focus === 'ducts' || focus === 'geomap')
      chips.push({ key: 'focus', label: `Layer: ${layerName}`, dim: { type: 'focus' } });
  }

  // ── Capacity / utilisation (routes) ──
  if (capacity) {
    patch.quick = { ...patch.quick, capacity };
    summary.push({ label: 'Utilisation', value: capLabel(capacity) });
    chips.push({ key: 'capacity', label: capLabel(capacity), dim: { type: 'capacity' } });
  }

  // ── Status (sites / countries) ──
  if (status) {
    patch.quick = { ...patch.quick, status };
    const st = status === 'alert' ? 'Alert' : status === 'warning' ? 'Warning' : 'Active';
    summary.push({ label: 'Status', value: st });
    chips.push({ key: 'status', label: `Status: ${st}`, dim: { type: 'status' } });
  }

  // ── Region / place ──
  if (place) {
    patch.quick = { ...patch.quick, continent: place.continent };
    summary.push({ label: 'Region', value: place.place === place.continent ? place.continent : `${place.place} (${place.continent})` });
    chips.push({ key: 'continent', label: `Region: ${place.continent}`, dim: { type: 'continent' } });
  }

  // ── Advanced (services / networks / pop types) ──
  for (const [group, { ids, labels }] of advByGroup) {
    patch.advanced = patch.advanced ?? [];
    patch.advanced.push({ group, ids });
    const groupLabel = group === 'services' ? 'Service' : group === 'networks' ? 'Network' : 'PoP type';
    summary.push({ label: groupLabel, value: labels.join(', ') });
    chips.push({ key: `adv-${group}`, label: `${groupLabel}: ${labels.join(', ')}`, dim: { type: 'advanced', group } });
  }

  const matched = !!(routePair || focus || capacity || status || place || advByGroup.size);

  // Pick the layer the result belongs to so the count noun + refinements
  // match. Advanced/site terms imply Sites; a utilisation band implies
  // Routes; a bare region implies the GeoMap. An explicit layer wins.
  const effectiveFocus: MapViewType | undefined = patch.focus
    ?? (advByGroup.size || status ? 'sites' : capacity ? 'routes' : place ? 'geomap' : undefined);
  if (!patch.focus && effectiveFocus) patch.focus = effectiveFocus;

  // ── Ambiguous: vague qualifier with no concrete metric ──
  if (!matched && VAGUE_TERMS.test(q)) {
    return {
      kind: 'ambiguous', patch: {}, summary: [], chips: [], refinements: [],
      clarify: [
        { label: 'High-utilisation routes', query: 'routes above 70% utilisation' },
        { label: 'Backbone routes', query: 'backbone routes' },
        { label: 'Routes >70% utilised', query: 'routes requiring immediate attention' },
        { label: 'Sites with low availability', query: 'sites running low on capacity' },
      ],
      noResultSuggestions: [],
    };
  }

  // ── Nothing recognised ──
  if (!matched) {
    return {
      kind: 'empty', patch: {}, summary: [], chips: [], refinements: [],
      clarify: [], noResultSuggestions: [],
    };
  }

  return {
    kind: 'resolved',
    patch,
    focus: patch.focus,
    navigate: patch.navigate,
    routeEndpoints: routePair,
    summary,
    chips,
    refinements: refinementsFor(effectiveFocus),
    clarify: [],
    noResultSuggestions: [
      capacity ? 'Remove utilisation filter' : '',
      place ? 'Expand search area' : '',
      'Clear AI filters',
    ].filter(Boolean),
  };
}
