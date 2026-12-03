// ─────────────────────────────────────────────────────────────────
//  Mascot · Emotion Engine — pure state → emotion mapping
//
//  The single source of truth for how conditions become feelings. No
//  React, no side effects — just functions the hook + state machine call.
// ─────────────────────────────────────────────────────────────────
import { NetworkHealth, HealthBand } from './MascotHealth';
import { Emotion } from './MascotAnimator';
import type { SelectionData } from './MascotAI';

export type MonitorEvent = 'cable_failure' | 'maintenance_complete' | null;

// "Utilisation → emotion" (Step 8).
export function emotionForHealth(h: NetworkHealth, event: MonitorEvent): Emotion {
  if (event === 'maintenance_complete') return 'celebrating';
  if (event === 'cable_failure' || h.offline > 0) return 'alert';   // a cable/site is down
  const u = h.utilization;
  if (u >= 90) return 'sad';         // saturated
  if (u >= 70) return 'concerned';   // getting hot
  if (u >= 50) return 'neutral';     // steady
  if (u >= 35) return 'happy';       // comfortable
  return 'confident';                // plenty of headroom
}

// The *selected entity's* state → emotion (Step 13).
export function emotionForSelection(sel?: SelectionData): Emotion | null {
  if (!sel) return null;
  if (sel.route) {
    const k = sel.route.utilization;
    if (k === 'high') return 'concerned';       // congested — worried
    if (k === 'low') return 'happy';            // plenty of headroom
    return 'neutral';                           // medium / building
  }
  if (sel.site) {
    if (sel.site.status === 'Offline') return 'alert';
    if (sel.site.status === 'Maintenance') return 'concerned';
    const u = sel.site.capacity?.usedPercent ?? 0;
    if (u >= 85) return 'concerned';
    if (u < 40) return 'confident';
    return 'happy';
  }
  if (sel.country) {
    if (sel.country.status === 'alert') return 'alert';
    if (sel.country.status === 'warning') return 'concerned';
    if (sel.country.status === 'inactive') return 'neutral';
    return 'happy';
  }
  return null;
}

export function bandFor(util: number, offline: number): HealthBand {
  if (offline > 0 || util >= 88) return 'critical';
  if (util >= 68) return 'watch';
  return 'healthy';
}

export function headlineFor(util: number, offline: number, event: MonitorEvent): string {
  if (event === 'cable_failure') return 'Cable failure detected — a link just dropped.';
  if (event === 'maintenance_complete') return 'Maintenance complete — redundancy restored.';
  if (offline > 0) return `${offline} site offline — traffic at risk.`;
  if (util >= 90) return `Network saturated at ~${util}% — headroom critical.`;
  if (util >= 70) return `Load elevated at ~${util}% — worth watching.`;
  if (util >= 50) return `Running steady at ~${util}% utilisation.`;
  return `Comfortable — ~${util}% utilisation, plenty of headroom.`;
}
