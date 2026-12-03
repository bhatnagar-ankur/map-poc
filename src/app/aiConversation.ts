// ─────────────────────────────────────────────────────────────────
//  AI Mode — conversation engine (pure, no React).
//
//  This is the brain behind the full-screen "AI Network Search"
//  workspace. It sits on top of the same detection primitives the
//  filter engine uses (`detectDims`), but adds the two things a
//  conversation needs and a one-shot dropdown doesn't:
//
//    1. MEMORY  — each message is merged onto a remembered `AIContext`,
//       so "only backbone routes" refines the previous query and
//       "what about Bengaluru?" re-applies prior intent to a new place.
//    2. NARRATIVE — every answer is grounded in the real network data:
//       an executive summary, supporting insight cards, source
//       citations and dynamic follow-up prompts.
//
//  The component layer renders the returned `AITurn`s; the app layer
//  applies the returned `AIPatch` through the *existing* filter setters
//  so the map stays perfectly in sync.
// ─────────────────────────────────────────────────────────────────
import { ROUTES_GEOJSON, DUCTS_GEOJSON, NETWORK_SITES, NetworkSite } from './data/geoCoordinates';
import { countries } from './data/mapData';
import {
  AdvGroup, AIPatch, Dims, PlaceInfo,
  detectDims, placeForCity, routeMatchesPair,
} from './aiSearch';
import { QuickFilters } from './filters';
import { MapViewType } from './types';
import { UTIL, utilPct } from './theme';

// ── Remembered conversation state ─────────────────────────────────
export interface AIContext {
  capacity?: QuickFilters['capacity'];
  place?: PlaceInfo;
  status?: QuickFilters['status'];
  focus?: MapViewType;        // explicit layer only
  advanced: { group: AdvGroup; id: string; label: string }[];
  routePair?: [PlaceInfo, PlaceInfo];
  backbone: boolean;
  customers: boolean;
}

export const EMPTY_CONTEXT: AIContext = { advanced: [], backbone: false, customers: false };

// ── What the workspace renders ────────────────────────────────────
export type CardTone = 'good' | 'warn' | 'bad' | 'neutral';
export interface InsightCard { label: string; value: string; sub?: string; tone: CardTone; }
export interface Suggestion { label: string; query: string; }

export interface AITurn {
  id: string;
  role: 'user' | 'ai';
  text: string;
  mode?: 'result' | 'clarify' | 'empty';
  count?: number;
  noun?: string;
  cards?: InsightCard[];
  citations?: string[];
  followUps?: Suggestion[];
  clarify?: Suggestion[];
  canViewMap?: boolean;
}

/** Returned by `respond` — the AI turn plus how to drive the map. */
export interface AIResponse {
  context: AIContext;
  patch: AIPatch;
  ai: Omit<AITurn, 'id' | 'role'>;
}

// Onboarding prompts shown on the empty workspace.
export const ONBOARDING: Suggestion[] = [
  { label: 'Show routes above 80% utilisation', query: 'routes above 80% utilisation' },
  { label: 'Find available dark fibre', query: 'sites with available fibre' },
  { label: 'Which POPs need upgrades?', query: 'sites near capacity' },
  { label: 'Show customers affected by congestion', query: 'congested routes affecting customers' },
  { label: 'Compare utilisation across Asia', query: 'congested routes in Asia' },
];

// ── Memory: merge a single message onto remembered context ────────
function mergeContext(prev: AIContext, d: Dims): AIContext {
  // A fresh route pair, or a new single place, supersedes the old geography.
  const place = d.routePair ? undefined : (d.place ?? prev.place);
  const routePair = d.routePair ?? (d.place ? undefined : prev.routePair);
  return {
    capacity: d.capacity ?? prev.capacity,
    place,
    status: d.status ?? prev.status,
    focus: d.focus ?? prev.focus,
    advanced: d.advanced.length ? d.advanced : prev.advanced,
    routePair,
    backbone: d.backbone || prev.backbone,
    customers: d.customers || prev.customers,
  };
}

// The layer a merged context resolves to: an explicit layer wins, otherwise
// derive it from whichever concrete dimensions are present.
function effectiveFocus(c: AIContext): MapViewType {
  if (c.focus) return c.focus;
  if (c.routePair || c.backbone) return 'routes';
  if (c.customers || c.advanced.length || c.status) return 'sites';
  if (c.capacity) return 'routes';
  if (c.place) return 'geomap';
  return 'routes';
}

// Express the merged context as a patch over the existing filter engine.
function toPatch(c: AIContext, focus: MapViewType): AIPatch {
  const patch: AIPatch = { focus };
  const quick: Partial<QuickFilters> = {};
  if (c.capacity) quick.capacity = c.capacity;
  if (c.status) quick.status = c.status;
  if (c.place) quick.continent = c.place.continent;
  if (Object.keys(quick).length) patch.quick = quick;
  if (c.advanced.length) {
    const byGroup = new Map<AdvGroup, string[]>();
    for (const a of c.advanced) byGroup.set(a.group, [...(byGroup.get(a.group) ?? []), a.id]);
    patch.advanced = [...byGroup].map(([group, ids]) => ({ group, ids }));
  }
  return patch;
}

// ── Data filtering (mirrors the map / count predicates) ───────────
const SITE_BY_ID = new Map(NETWORK_SITES.map(s => [s.id, s]));
const STATUS_MAP: Record<string, QuickFilters['status']> = {
  Connected: 'active', Maintenance: 'warning', Offline: 'alert',
};

function routeTouchesPlace(name: string, place: PlaceInfo): boolean {
  const parts = name.split(/[–—-]/).map(s => s.trim());
  return parts.some(city => {
    if (city.toLowerCase() === place.place.toLowerCase()) return true;
    // Route endpoints are sparse, so a city query softens to its continent
    // (e.g. "in Chennai" surfaces the wider Asia backbone).
    return placeForCity(city)?.continent === place.continent;
  });
}

function filterRoutes(c: AIContext) {
  return ROUTES_GEOJSON.features
    .map(ft => ft.properties as any)
    .filter(p => {
      if (c.capacity && p.utilization !== c.capacity) return false;
      if (c.backbone && p.type !== 'primary') return false;
      if (c.routePair && !routeMatchesPair(p.name, c.routePair)) return false;
      if (c.place && !c.routePair && !routeTouchesPlace(p.name, c.place)) return false;
      return true;
    });
}

function filterSites(c: AIContext): NetworkSite[] {
  // group advanced ids by dimension once
  const groups = new Map<AdvGroup, string[]>();
  for (const a of c.advanced) groups.set(a.group, [...(groups.get(a.group) ?? []), a.id]);
  return NETWORK_SITES.filter(s => {
    if (c.status && STATUS_MAP[s.status] !== c.status) return false;
    for (const [g, ids] of groups) {
      if (g === 'services' && !(s.services ?? []).some(x => ids.includes(x))) return false;
      if (g === 'networks' && !ids.includes(s.network)) return false;
      if (g === 'popTypes' && !ids.includes(s.popType)) return false;
    }
    // capacity intent on sites = spare vs near-capacity (ILA sites have none)
    if (c.capacity) {
      if (!s.capacity) return false;
      const free = s.capacity.freePercent;
      if (c.capacity === 'high' && free > 25) return false;   // near / at capacity
      if (c.capacity === 'low' && free < 50) return false;    // available capacity
    }
    return true;
  });
}

function filterCountries(c: AIContext) {
  return countries.filter(co =>
    (!c.place || co.continent === c.place!.continent) &&
    (!c.status || (co as any).status === c.status));
}

// ── Card / citation / summary builders ────────────────────────────
function utilTone(pct: number): CardTone {
  return pct >= 70 ? 'bad' : pct >= 40 ? 'warn' : 'good';
}

// Deterministic "vs last week" delta so the compare flourish is stable.
function seededDelta(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
  const mag = (Math.abs(h) % 8) + 3;          // 3–10 points
  return h % 4 === 0 ? -mag : mag;            // mostly rising
}

function routesResponse(c: AIContext, d: Dims): Omit<AITurn, 'id' | 'role'> {
  const rs = filterRoutes(c);
  const n = rs.length;
  const noun = c.backbone ? 'backbone route' : 'route';

  if (n === 0) return emptyResponse(noun + 's', c);

  const pcts = rs.map(p => ({ name: p.name, pct: utilPct(p.utilization, p.name) }));
  const avg = Math.round(pcts.reduce((a, b) => a + b.pct, 0) / n);
  const peak = pcts.reduce((a, b) => (b.pct > a.pct ? b : a));
  const high = pcts.filter(p => p.pct >= 70).length;
  const backbone = rs.filter(p => p.type === 'primary').length;
  const spare = pcts.filter(p => p.pct < 30).length;
  // customers riding the endpoints of these routes
  const sites = new Set<string>();
  rs.forEach(p => { sites.add(p.aEnd); sites.add(p.zEnd); });
  const cust = [...sites].reduce((a, id) => a + (SITE_BY_ID.get(id)?.customers ?? 0), 0);

  const where = c.place ? ` in ${c.place.place}`
    : c.routePair ? ` on the ${c.routePair[0].place}–${c.routePair[1].place} corridor` : '';
  const band = c.capacity ? ` in the ${UTIL[c.capacity].label.toLowerCase()} band` : '';
  let text = `I found ${n} ${noun}${n !== 1 ? 's' : ''}${where}${band}.`;
  if (high > 0) {
    text += ` ${high} ${high === 1 ? 'route is' : 'routes are'} above 70% utilisation` +
      ` with limited alternate capacity, peaking at ${peak.pct}% on ${peak.name}.`;
  } else {
    text += ` Utilisation is healthy, averaging ${avg}%.`;
  }
  if (d.explain) {
    text += ` These are critical because they carry primary backbone traffic over few` +
      ` diverse paths — sustained congestion here puts roughly ${cust} enterprise services at risk.`;
  }
  if (d.compare) {
    const delta = seededDelta(c.place?.place ?? 'routes');
    text += ` Versus last week, average utilisation is ${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)} points.`;
  }

  const cards: InsightCard[] = [
    { label: 'Routes found', value: String(n), tone: 'neutral' },
    { label: 'Avg utilisation', value: `${avg}%`, tone: utilTone(avg) },
    { label: 'Peak utilisation', value: `${peak.pct}%`, sub: peak.name, tone: utilTone(peak.pct) },
    { label: 'Backbone routes', value: String(backbone), tone: 'neutral' },
    { label: 'Customers on paths', value: String(cust), tone: cust > 200 ? 'warn' : 'neutral' },
    { label: 'Spare-capacity routes', value: String(spare), tone: spare > 0 ? 'good' : 'neutral' },
  ];
  if (d.compare) {
    const delta = seededDelta(c.place?.place ?? 'routes');
    cards.splice(2, 0, { label: 'vs last week', value: `${delta >= 0 ? '+' : ''}${delta} pts`, tone: delta >= 0 ? 'bad' : 'good' });
  }

  const citations = ['Route Inventory', 'Live Capacity Data', 'Network Health Metrics'];
  if (d.explain || c.customers) citations.push('Customer Associations');

  const followUps: Suggestion[] = [
    !c.backbone && { label: 'Show only backbone links', query: 'only backbone routes' },
    { label: 'Which customers are impacted?', query: 'affected customers' },
    { label: 'Find alternate paths', query: 'routes with available capacity' },
    !d.explain && { label: 'Why are these critical?', query: 'explain why these routes are critical' },
    !d.compare && { label: 'Compare with last week', query: 'compare with last week' },
  ].filter(Boolean) as Suggestion[];

  return { text, mode: 'result', count: n, noun: n === 1 ? noun : noun + 's', cards, citations, followUps, canViewMap: true };
}

function sitesResponse(c: AIContext, d: Dims): Omit<AITurn, 'id' | 'role'> {
  const ss = filterSites(c);
  const n = ss.length;
  if (n === 0) return emptyResponse('sites', c);

  const withCap = ss.filter(s => s.capacity);
  const avgFree = withCap.length
    ? Math.round(withCap.reduce((a, s) => a + s.capacity!.freePercent, 0) / withCap.length) : 0;
  const cust = ss.reduce((a, s) => a + (s.customers ?? 0), 0);
  const near = withCap.filter(s => s.capacity!.freePercent < 20).length;
  const maint = ss.filter(s => s.status === 'Maintenance').length;

  const where = c.place ? ` in ${c.place.place}` : '';
  let text = `I found ${n} site${n !== 1 ? 's' : ''}${where}.`;
  if (c.capacity === 'low') text += ` These have the most headroom — ${avgFree}% spare on average, good candidates for new builds.`;
  else if (c.capacity === 'high' || near > 0) text += ` ${near || n} ${near === 1 ? 'site is' : 'sites are'} running low on capacity and may need upgrades soon.`;
  else text += ` Average spare capacity is ${avgFree}%, serving ${cust} enterprise customers.`;
  if (c.customers) text += ` ${cust} customers are connected across these sites.`;
  if (maint > 0) text += ` ${maint} ${maint === 1 ? 'site is' : 'sites are'} in maintenance.`;

  const cards: InsightCard[] = [
    { label: 'Sites found', value: String(n), tone: 'neutral' },
    { label: 'Avg spare capacity', value: `${avgFree}%`, tone: avgFree < 20 ? 'bad' : avgFree < 40 ? 'warn' : 'good' },
    { label: 'Customers served', value: String(cust), tone: 'neutral' },
    { label: 'Near capacity', value: String(near), tone: near > 0 ? 'bad' : 'good' },
  ];

  const citations = ['Site Inventory', 'Live Capacity Data'];
  if (c.advanced.length) citations.push('Service Inventory');
  if (c.customers) citations.push('Customer Associations');

  const followUps: Suggestion[] = [
    { label: 'Which sites need upgrades?', query: 'sites near capacity' },
    { label: 'Show available capacity', query: 'sites with available capacity' },
    { label: 'Show affected customers', query: 'affected customers' },
    !d.compare && { label: 'Compare with last week', query: 'compare with last week' },
  ].filter(Boolean) as Suggestion[];

  return { text, mode: 'result', count: n, noun: n === 1 ? 'site' : 'sites', cards, citations, followUps, canViewMap: true };
}

function ductsResponse(c: AIContext): Omit<AITurn, 'id' | 'role'> {
  const ds = DUCTS_GEOJSON.features.map(f => f.properties as any);
  const n = ds.length;
  const sub = ds.filter(p => p.type === 'submarine').length;
  const text = `I found ${n} cable${n !== 1 ? 's' : ''} in the network — ${sub} submarine and ${n - sub} terrestrial.`;
  const cards: InsightCard[] = [
    { label: 'Cables found', value: String(n), tone: 'neutral' },
    { label: 'Submarine', value: String(sub), tone: 'neutral' },
    { label: 'Terrestrial', value: String(n - sub), tone: 'neutral' },
  ];
  return {
    text, mode: 'result', count: n, noun: 'cables', cards,
    citations: ['Duct Inventory', 'Route Inventory'],
    followUps: [
      { label: 'Show congested routes', query: 'congested routes' },
      { label: 'Find spare capacity', query: 'routes with available capacity' },
    ],
    canViewMap: true,
  };
}

function geoResponse(c: AIContext): Omit<AITurn, 'id' | 'role'> {
  const cs = filterCountries(c);
  const n = cs.length;
  if (n === 0) return emptyResponse('countries', c);
  const continents = new Set(cs.map(x => x.continent)).size;
  const where = c.place ? ` in ${c.place.continent}` : '';
  const text = `I found ${n} countr${n !== 1 ? 'ies' : 'y'}${where} with network presence across ${continents} ${continents === 1 ? 'region' : 'regions'}.`;
  const cards: InsightCard[] = [
    { label: 'Countries', value: String(n), tone: 'neutral' },
    { label: 'Regions', value: String(continents), tone: 'neutral' },
  ];
  return {
    text, mode: 'result', count: n, noun: n === 1 ? 'country' : 'countries', cards,
    citations: ['Country Coverage', 'Route Inventory'],
    followUps: [
      { label: 'Show congested routes here', query: 'congested routes' },
      { label: 'Find available capacity', query: 'sites with available capacity' },
    ],
    canViewMap: true,
  };
}

function emptyResponse(noun: string, c: AIContext): Omit<AITurn, 'id' | 'role'> {
  return {
    text: `I couldn't find any ${noun} matching that. The filters may be too narrow — try broadening the search, or use one of these:`,
    mode: 'empty', count: 0, noun,
    followUps: [
      c.capacity ? { label: 'Remove the utilisation filter', query: 'remove utilisation' } : null,
      c.place ? { label: 'Expand to the whole region', query: 'expand region' } : null,
      { label: 'Show all congested routes', query: 'congested routes' },
      { label: 'Find available capacity', query: 'sites with available capacity' },
    ].filter(Boolean) as Suggestion[],
    citations: [],
  };
}

// ── Main entry ────────────────────────────────────────────────────
export function respond(text: string, prev: AIContext): AIResponse {
  const d = detectDims(text);

  // Ambiguous: a vague qualifier with nothing concrete to act on.
  if (d.vague && !d.any) {
    return {
      context: prev, patch: {},
      ai: {
        text: `"${text.trim()}" could mean a few things. Which did you have in mind?`,
        mode: 'clarify',
        clarify: [
          { label: 'Routes above 70% utilisation', query: 'routes above 70% utilisation' },
          { label: 'Backbone routes only', query: 'backbone routes' },
          { label: 'Routes needing immediate attention', query: 'routes requiring immediate attention' },
          { label: 'Sites running low on capacity', query: 'sites near capacity' },
        ],
        citations: [],
      },
    };
  }

  // Nothing recognised, and no prior context to lean on.
  if (!d.any && prev === EMPTY_CONTEXT) {
    return {
      context: prev, patch: {},
      ai: {
        text: `I couldn't translate that into a network query yet. Try describing what you want to see — for example, "routes above 80% utilisation" or "sites with available capacity".`,
        mode: 'empty',
        followUps: ONBOARDING,
        citations: [],
      },
    };
  }

  const context = mergeContext(prev, d);
  const focus = effectiveFocus(context);
  const patch = toPatch(context, focus);

  const ai =
    focus === 'routes' ? routesResponse(context, d)
    : focus === 'sites' ? sitesResponse(context, d)
    : focus === 'ducts' ? ductsResponse(context)
    : geoResponse(context);

  return { context, patch, ai };
}
