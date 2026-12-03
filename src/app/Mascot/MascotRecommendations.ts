// ─────────────────────────────────────────────────────────────────
//  Assistant · Advice — the recommendation engine
//
//  When Exi detects an issue it doesn't just flag it — it proposes
//  concrete solutions, and (crucially) explains WHY each one helps, so
//  the operator can choose the right lever rather than guess. Each issue
//  kind maps to an ordered playbook (most immediate relief first).
// ─────────────────────────────────────────────────────────────────
import type { AssistantAction } from './MascotAI';

export interface Recommendation {
  id: string;
  title: string;   // the action to take
  why: string;     // why it helps — the reasoning
  action?: AssistantAction;
  actionLabel?: string;
}

export type IssueKind =
  | 'route_congested' | 'site_capacity' | 'site_offline' | 'site_maintenance' | 'location_alert';

const PLAYBOOKS: Record<IssueKind, Recommendation[]> = {
  // The canonical "cable nearing full utilisation" case.
  route_congested: [
    { id: 'bandwidth', title: 'Increase bandwidth', why: 'Add capacity on this link — higher-rate wavelengths or extra fibre pairs — so the same path carries more traffic without congesting.' },
    { id: 'move-traffic', title: 'Move traffic', why: 'Shift some flows onto parallel or lower-utilised routes to relieve the link immediately, before any upgrade lands.', action: { kind: 'focus', focus: 'routes' }, actionLabel: 'See route load' },
    { id: 'new-routes', title: 'Provision new routes', why: 'Build an additional path between these endpoints to add diversity and remove the single-link dependency.' },
    { id: 'review-distribution', title: 'Review traffic distribution', why: 'Re-examine how demand is balanced across the mesh — a persistent hotspot usually means routing policy or load-balancing needs tuning.' },
    { id: 'maintenance', title: 'Schedule maintenance', why: 'Book a change window to perform the upgrade or reroute safely, under change control and with minimal customer impact.' },
  ],
  site_capacity: [
    { id: 'bandwidth', title: 'Increase site capacity', why: 'Provision additional ports or uplinks here so headroom returns before the site saturates.' },
    { id: 'move-traffic', title: 'Move traffic', why: 'Redirect some customers or flows to a nearby site with spare capacity to relieve load right now.', action: { kind: 'focus', focus: 'sites' }, actionLabel: 'See site load' },
    { id: 'new-routes', title: 'Provision new interconnects', why: 'Add egress paths out of this POP so traffic has more ways to leave, easing the bottleneck.' },
    { id: 'review-distribution', title: 'Review traffic distribution', why: 'Check whether a few large customers dominate — targeted moves free the most headroom fastest.' },
    { id: 'maintenance', title: 'Schedule maintenance', why: 'Plan the augmentation in a maintenance window to avoid impacting live services.' },
  ],
  site_offline: [
    { id: 'failover', title: 'Confirm failover', why: 'Verify traffic has rerouted onto redundant paths so there is no blackout for customers.' },
    { id: 'escalate', title: 'Open an incident & dispatch', why: 'Escalate to field operations to restore the site — every minute offline risks SLA breaches.' },
    { id: 'reroute', title: 'Reroute dependent traffic', why: 'Manually shift flows that failover did not fully cover onto healthy sites.', action: { kind: 'focus', focus: 'sites' }, actionLabel: 'See sites' },
    { id: 'notify', title: 'Notify affected customers', why: 'Proactive comms reduce churn and cut inbound support load during the outage.' },
    { id: 'review-redundancy', title: 'Review redundancy afterwards', why: 'Once restored, assess why redundancy was insufficient and add path diversity.' },
  ],
  site_maintenance: [
    { id: 'freeze', title: 'Hold dependent changes', why: 'Redundancy is reduced during the window — avoid changes that rely on it until it clears.' },
    { id: 'monitor', title: 'Watch adjacent capacity', why: 'Neighbouring sites carry the extra load during maintenance; keep an eye on their headroom.' },
    { id: 'verify', title: 'Verify on completion', why: 'Confirm services and redundancy are fully restored before closing the window.' },
  ],
  location_alert: [
    { id: 'investigate', title: 'Investigate the KPIs', why: 'Identify which indicators degraded so you treat the cause, not the symptom.' },
    { id: 'check-routes', title: 'Check dependent routes', why: 'A struggling location often shows up as congestion on the links that serve it.', action: { kind: 'focus', focus: 'routes' }, actionLabel: 'See routes' },
    { id: 'rebalance', title: 'Rebalance regional traffic', why: 'Shift load to healthier neighbours to stabilise service while you remediate.' },
    { id: 'escalate', title: 'Escalate to the regional team', why: 'Local ownership resolves location-specific issues fastest.' },
  ],
};

export function recommendationsFor(kind: IssueKind): Recommendation[] {
  return PLAYBOOKS[kind] ?? [];
}
