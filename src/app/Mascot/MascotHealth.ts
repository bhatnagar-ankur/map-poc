// ─────────────────────────────────────────────────────────────────
//  Assistant · Senses — network-health condition engine
//
//  Pure, side-effect-free readers over the REAL EXA datasets. This is
//  what lets the assistant "react to infrastructure conditions" rather
//  than narrate canned copy: every number below is derived live from
//  ROUTES_GEOJSON / NETWORK_SITES / DUCTS_GEOJSON / countries, using the
//  same utilPct + UTIL semantics the map and panels use, so the copilot
//  and the map never disagree.
// ─────────────────────────────────────────────────────────────────
import { ROUTES_GEOJSON, NETWORK_SITES, DUCTS_GEOJSON, NetworkSite } from '../data/geoCoordinates';
import { countries } from '../data/mapData';
import { utilPct, UTIL, UtilKey } from '../theme';

export type HealthBand = 'healthy' | 'watch' | 'critical';

/** A single flagged condition the assistant may surface or act on. */
export interface CongestedRoute { name: string; util: number; aEnd: string; zEnd: string; capacity: string; }
export interface AtRiskSite { id: string; name: string; usedPercent: number; city: string; }

export interface NetworkHealth {
  /** 0–100 composite score. Higher = healthier. */
  score: number;
  band: HealthBand;
  /** Representative network utilisation % (mean site load) — drives the mascot's mood. */
  utilization: number;
  /** Human sentence describing the band, e.g. "3 conditions need attention". */
  headline: string;

  // ── Routes ──
  routeTotal: number;
  routeBand: Record<UtilKey, number>;          // count per utilisation band
  congested: CongestedRoute[];                 // high-utilisation, worst first
  buildInProgress: number;

  // ── Sites ──
  siteTotal: number;
  connected: number;
  maintenance: number;
  offline: number;
  atRisk: AtRiskSite[];                         // capacity ≥ 85% used, worst first

  // ── Ducts ──
  ductTotal: number;
  submarine: number;
  terrestrial: number;

  // ── Locations ──
  countryTotal: number;
  alertCountries: string[];
  warningCountries: string[];

  /** Flat count of conditions that warrant attention (drives the FAB badge). */
  attentionCount: number;
}

function routeCity(id: string): string {
  // aEnd/zEnd are site codes like LON001 — strip the trailing digits for a label.
  return id.replace(/\d+$/, '');
}

export function computeNetworkHealth(): NetworkHealth {
  // ── Routes ──────────────────────────────────────────────────────
  const routeBand: Record<UtilKey, number> = { high: 0, medium: 0, low: 0, build_in_progress: 0 };
  const congested: CongestedRoute[] = [];
  for (const f of ROUTES_GEOJSON.features) {
    const p = f.properties as any;
    const key = p.utilization as UtilKey;
    if (key in routeBand) routeBand[key]++;
    if (key === 'high') {
      congested.push({
        name: p.name, util: utilPct('high', p.name),
        aEnd: p.aEnd, zEnd: p.zEnd, capacity: p.capacity,
      });
    }
  }
  congested.sort((a, b) => b.util - a.util);

  // ── Sites ───────────────────────────────────────────────────────
  let connected = 0, maintenance = 0, offline = 0;
  const atRisk: AtRiskSite[] = [];
  for (const s of NETWORK_SITES as NetworkSite[]) {
    if (s.status === 'Connected') connected++;
    else if (s.status === 'Maintenance') maintenance++;
    else if (s.status === 'Offline') offline++;
    const used = s.capacity?.usedPercent;
    if (typeof used === 'number' && used >= 85) {
      atRisk.push({ id: s.id, name: s.name, usedPercent: used, city: s.address.split(',').slice(-1)[0].trim() });
    }
  }
  atRisk.sort((a, b) => b.usedPercent - a.usedPercent);

  // Representative network utilisation = mean load across capacity-bearing sites.
  const capSites = (NETWORK_SITES as NetworkSite[]).filter(s => typeof s.capacity?.usedPercent === 'number');
  const utilization = capSites.length
    ? Math.round(capSites.reduce((sum, s) => sum + (s.capacity!.usedPercent), 0) / capSites.length)
    : 50;

  // ── Ducts ───────────────────────────────────────────────────────
  let submarine = 0, terrestrial = 0;
  for (const f of DUCTS_GEOJSON.features) {
    const t = (f.properties as any).type;
    if (t === 'submarine') submarine++; else if (t === 'terrestrial') terrestrial++;
  }

  // ── Locations ───────────────────────────────────────────────────
  const alertCountries = countries.filter(c => c.status === 'alert').map(c => c.name);
  const warningCountries = countries.filter(c => c.status === 'warning').map(c => c.name);

  // ── Composite score ─────────────────────────────────────────────
  // Start from perfect health and deduct weighted penalties per condition.
  let score = 100;
  score -= offline * 14;
  score -= maintenance * 5;
  score -= atRisk.length * 6;
  score -= congested.length * 4;
  score -= alertCountries.length * 7;
  score -= warningCountries.length * 3;
  score = Math.max(0, Math.min(100, Math.round(score)));

  const band: HealthBand = score >= 85 ? 'healthy' : score >= 65 ? 'watch' : 'critical';

  const attentionCount =
    offline + maintenance + atRisk.length + congested.length + alertCountries.length;

  const headline =
    attentionCount === 0
      ? 'All systems nominal — no active conditions.'
      : `${attentionCount} condition${attentionCount === 1 ? '' : 's'} need${attentionCount === 1 ? 's' : ''} attention.`;

  return {
    score, band, headline, utilization,
    routeTotal: ROUTES_GEOJSON.features.length,
    routeBand, congested, buildInProgress: routeBand.build_in_progress,
    siteTotal: NETWORK_SITES.length, connected, maintenance, offline, atRisk,
    ductTotal: DUCTS_GEOJSON.features.length, submarine, terrestrial,
    countryTotal: countries.length, alertCountries, warningCountries,
    attentionCount,
  };
}

/** Band → theme colour + label, for chips/rings. Kept here so UI stays declarative. */
export function bandVisual(band: HealthBand): { key: UtilKey; label: string } {
  if (band === 'healthy') return { key: 'low', label: 'Healthy' };
  if (band === 'watch') return { key: 'medium', label: 'Needs watching' };
  return { key: 'high', label: 'Critical' };
}

export { UTIL };
