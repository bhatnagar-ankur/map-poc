// ─────────────────────────────────────────────────────────────────
//  Assistant · Gestures — where Exi points
//
//  Lets the mascot feel connected to the interface without touching any
//  existing component. Targets resolve to a viewport point (the map is a
//  canvas, so countries/routes can't be DOM-selected anyway) — Exi then
//  draws a pointer to that region, leans toward it, and labels it.
// ─────────────────────────────────────────────────────────────────
import { MapViewType } from '../../types';

export type PointTargetName =
  | 'kpi' | 'filters' | 'panel' | 'map' | 'routes' | 'countries' | 'sites' | 'alerts' | 'recommendations';

export interface PointResolved { x: number; y: number; label: string; }

export function resolveTarget(name: PointTargetName): PointResolved {
  const W = window.innerWidth, H = window.innerHeight;
  switch (name) {
    case 'kpi':             return { x: W * 0.5, y: 104, label: 'your KPI cards' };
    case 'filters':         return { x: W * 0.42, y: 120, label: 'the filters' };
    case 'panel':           return { x: Math.min(210, W * 0.28), y: H * 0.46, label: 'the panel' };
    case 'routes':          return { x: W * 0.46, y: H * 0.52, label: 'the routes' };
    case 'countries':       return { x: W * 0.46, y: H * 0.52, label: 'the countries' };
    case 'sites':           return { x: W * 0.46, y: H * 0.52, label: 'the sites' };
    case 'alerts':          return { x: W * 0.42, y: H * 0.48, label: 'the alerts' };
    case 'recommendations': return { x: W - 210, y: H - 340, label: 'my recommendations' };
    case 'map':
    default:                return { x: W * 0.46, y: H * 0.52, label: 'the map' };
  }
}

/** Where the interesting thing lives for the current context. */
export function regionForContext(page: 'dashboard' | 'map', focus: MapViewType, view: 'map' | 'list', selectionKind: string | null): PointTargetName {
  if (page === 'dashboard') return 'kpi';
  if (view === 'list') return 'panel';
  if (selectionKind === 'route') return 'routes';
  if (selectionKind === 'country' || selectionKind === 'state' || selectionKind === 'city') return 'countries';
  if (selectionKind === 'site') return 'sites';
  if (focus === 'routes') return 'routes';
  if (focus === 'sites') return 'sites';
  return 'map';
}

/** Which region a proactive nudge is talking about. */
export function targetForNudge(id: string): PointTargetName {
  if (id.startsWith('obs-congested') || id.startsWith('trend') || id === 'pos-route' || id === 'offer-busiest') return 'routes';
  if (id === 'obs-capacity' || id === 'obs-offline') return 'sites';
  if (id === 'offer-europe') return 'countries';
  if (id === 'offer-summary') return 'kpi';
  return 'map';
}
