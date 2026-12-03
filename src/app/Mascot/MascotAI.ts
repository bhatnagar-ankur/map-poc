// ─────────────────────────────────────────────────────────────────
//  Assistant · Mind — the reasoning layer
//
//  Turns (current app context + live network health) into:
//    • deriveInsights()   proactive observations + recommended actions
//    • greeting()         a context-aware opening line
//    • answerQuestion()   rule-based Q&A over real data
//    • suggestedPrompts() context-relevant chips
//    • ONBOARDING_STEPS   first-run guided tour
//
//  Crucially, an Insight/answer can carry an AssistantAction. Actions are
//  *intents* — the UI hands them back to App, which fulfils them with the
//  setters it already owns. The brain never touches app state directly.
// ─────────────────────────────────────────────────────────────────
import { MapViewType } from '../types';
import { CapacityBand } from '../filters';
import { DashLayerKey } from '../data/dashboardData';
import { NetworkHealth } from './MascotHealth';
import { PERSONA, PERSONALITY, VOICE, pick } from './assets/persona';
import { CountryData } from '../data/mapData';
import { NetworkSite, ROUTES_GEOJSON } from '../data/geoCoordinates';
import { utilPct, UTIL, UtilKey, T } from '../theme';
import { Recommendation, recommendationsFor } from './MascotRecommendations';
export type { Recommendation } from './MascotRecommendations';

export type Page = 'dashboard' | 'map';
export type ViewMode = 'map' | 'list';

/** What the copilot knows about where the user is right now. */
export interface AppContext {
  page: Page;
  view: ViewMode;
  focus: MapViewType;
  dashLayer: DashLayerKey;
  aiMode: boolean;
  /** Human label of the current selection, if any (e.g. "London–New York"). */
  selectionLabel: string | null;
  selectionKind: 'route' | 'site' | 'country' | 'state' | 'city' | null;
  /** Whether any filter narrows the view right now. */
  filtered: boolean;
  resultCount: number;
  totalCount: number;
  resultNoun: string;
  firstVisit: boolean;
}

// ── Actions the copilot can request App to perform ──────────────────
export type AssistantAction =
  | { kind: 'openMap' }
  | { kind: 'openDashboard' }
  | { kind: 'focus'; focus: MapViewType }
  | { kind: 'quick'; capacity?: CapacityBand; status?: 'all' | 'active' | 'warning' | 'alert'; continent?: string }
  | { kind: 'openRoute'; name: string }
  | { kind: 'openSite'; id: string; name?: string }
  | { kind: 'openCountry'; name: string }
  | { kind: 'dashLayer'; layer: DashLayerKey }
  | { kind: 'enterAIMode'; seed?: string }
  // Open-ended extension point (Step 20) — future capabilities dispatch through this.
  | { kind: 'capability'; id: string; payload?: unknown };

export type Severity = 'critical' | 'warning' | 'info' | 'positive';

export interface Insight {
  id: string;
  severity: Severity;
  title: string;
  body: string;
  /** What to do about it (optional). */
  recommendation?: string;
  /** One-tap fix that drives the existing app. */
  action?: AssistantAction;
  actionLabel?: string;
  /** A full playbook of solutions, each explained (Step 9). */
  recommendations?: Recommendation[];
}

export interface AssistantReply {
  /** Paragraphs of prose. */
  text: string[];
  /** Optional insight cards to render below the prose. */
  insights?: Insight[];
  /** A recommendation playbook to render below the prose (Step 9). */
  recommendations?: Recommendation[];
  /** Follow-up chips. */
  followups?: string[];
  /** A single primary action. */
  action?: AssistantAction;
  actionLabel?: string;
}

// ── Proactive insights ──────────────────────────────────────────────
// Ordered by severity so the UI can show "what to look at first".
export function deriveInsights(ctx: AppContext, h: NetworkHealth): Insight[] {
  const out: Insight[] = [];

  // Offline sites — highest priority.
  if (h.offline > 0) {
    out.push({
      id: 'offline-sites', severity: 'critical',
      title: `${h.offline} site${h.offline === 1 ? '' : 's'} offline`,
      body: `${h.offline} network site${h.offline === 1 ? ' is' : 's are'} reporting offline. Traffic through ${h.offline === 1 ? 'it' : 'them'} is at risk of blackout.`,
      recommendation: 'Open the Sites layer and confirm whether traffic has failed over.',
      action: { kind: 'focus', focus: 'sites' }, actionLabel: 'Inspect sites',
      recommendations: recommendationsFor('site_offline'),
    });
  }

  // Capacity risk — sites ≥85% used.
  if (h.atRisk.length > 0) {
    const worst = h.atRisk[0];
    out.push({
      id: 'capacity-risk', severity: 'critical',
      title: `${h.atRisk.length} site${h.atRisk.length === 1 ? '' : 's'} near capacity`,
      body: `${worst.name} is ${worst.usedPercent}% utilised${h.atRisk.length > 1 ? `, and ${h.atRisk.length - 1} other${h.atRisk.length - 1 === 1 ? '' : 's'} ${h.atRisk.length - 1 === 1 ? 'is' : 'are'} above 85%.` : '.'} Headroom is running out.`,
      recommendation: 'Plan augmentation or reroute demand before these saturate.',
      action: { kind: 'openSite', id: worst.id, name: worst.name },
      actionLabel: `Open ${worst.name}`,
      recommendations: recommendationsFor('site_capacity'),
    });
  }

  // Congested routes — high utilisation.
  if (h.congested.length > 0) {
    const worst = h.congested[0];
    out.push({
      id: 'congested-routes', severity: 'warning',
      title: `${h.congested.length} route${h.congested.length === 1 ? '' : 's'} over 70% utilised`,
      body: `${worst.name} is the hottest link at ~${worst.util}% (${worst.capacity}). Sustained load here raises latency and failure blast-radius.`,
      recommendation: 'Review these links for a capacity upgrade or load-balancing.',
      action: { kind: 'openRoute', name: worst.name }, actionLabel: `Open ${worst.name}`,
      recommendations: recommendationsFor('route_congested'),
    });
  }

  // Alert locations.
  if (h.alertCountries.length > 0) {
    out.push({
      id: 'alert-countries', severity: 'warning',
      title: `${h.alertCountries.length} location${h.alertCountries.length === 1 ? '' : 's'} in alert`,
      body: `${h.alertCountries.slice(0, 3).join(', ')}${h.alertCountries.length > 3 ? '…' : ''} ${h.alertCountries.length === 1 ? 'is' : 'are'} flagged. These regions have degraded KPIs.`,
      recommendation: 'Filter the map to alert status to see the affected footprint.',
      action: { kind: 'quick', status: 'alert' }, actionLabel: 'Show alerts on map',
      recommendations: recommendationsFor('location_alert'),
    });
  }

  // Maintenance windows.
  if (h.maintenance > 0) {
    out.push({
      id: 'maintenance', severity: 'info',
      title: `${h.maintenance} site${h.maintenance === 1 ? '' : 's'} in maintenance`,
      body: `Planned maintenance is active on ${h.maintenance} site${h.maintenance === 1 ? '' : 's'}. Expect reduced redundancy in ${h.maintenance === 1 ? 'that area' : 'those areas'}.`,
      recommendation: 'Avoid scheduling changes that depend on this redundancy.',
      recommendations: recommendationsFor('site_maintenance'),
    });
  }

  // Build pipeline — positive/informational.
  if (h.buildInProgress > 0) {
    out.push({
      id: 'build-progress', severity: 'info',
      title: `${h.buildInProgress} route${h.buildInProgress === 1 ? '' : 's'} building`,
      body: `${h.buildInProgress} link${h.buildInProgress === 1 ? ' is' : 's are'} under construction — new capacity is on the way.`,
      action: { kind: 'quick', capacity: 'build_in_progress' }, actionLabel: 'Show build pipeline',
    });
  }

  // All-clear.
  if (out.length === 0) {
    out.push({
      id: 'all-clear', severity: 'positive',
      title: 'Network is healthy',
      body: `Nicely done — the network is in good shape. No offline sites, no saturation, no alerts, with ${h.connected} sites connected across ${h.routeTotal} routes.`,
    });
  }

  return out;
}

// ── Context-aware greeting ──────────────────────────────────────────
export function greeting(ctx: AppContext, h: NetworkHealth): string {
  const mood =
    h.band === 'healthy' ? pick(VOICE.greetHealthy, h.score)
    : h.band === 'watch' ? pick(VOICE.greetWatch, h.score)
    : pick(VOICE.greetCritical, h.score);

  // Layer a line about *where* they are on top of the health mood.
  let where = '';
  if (ctx.selectionLabel) {
    where = ` You're looking at ${ctx.selectionLabel}.`;
  } else if (ctx.page === 'dashboard') {
    where = ' This is the infrastructure overview.';
  } else if (ctx.page === 'map') {
    where = ctx.filtered
      ? ` The ${ctx.focus} view is filtered to ${ctx.resultCount} of ${ctx.totalCount} ${ctx.resultNoun}.`
      : ` You're on the ${ctx.focus} map.`;
  }
  return `${mood}${where}`;
}

// ── Context-relevant prompt chips ───────────────────────────────────
export function suggestedPrompts(ctx: AppContext, h: NetworkHealth): string[] {
  const base: string[] = [];
  if (ctx.selectionKind === 'route') base.push('Why is this cable congested?');
  if (ctx.selectionKind) base.push('Explain this KPI');
  base.push('Which route has the highest utilisation?');
  base.push('Show me risky countries');
  if (h.congested.length || h.atRisk.length || h.offline) base.push('Recommend upgrades');
  if (ctx.page === 'dashboard') base.push('What am I looking at?');
  base.push('How healthy is the network?');
  base.push('What should I do first?');
  // De-dupe, cap at 6.
  return Array.from(new Set(base)).slice(0, 6);
}

// ── First-run guided tour ───────────────────────────────────────────
export interface OnboardingStep { title: string; body: string; action?: AssistantAction; actionLabel?: string; }
export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    title: `Hi, I'm ${PERSONA.name}`,
    body: PERSONA.intro + " Give me a moment and I'll show you around.",
  },
  {
    title: 'The Dashboard',
    body: 'The overview shows your whole footprint at a glance — routes, sites, subsea systems. Tap any metric card to switch what the map draws.',
    action: { kind: 'openDashboard' }, actionLabel: 'Show me the dashboard',
  },
  {
    title: 'The Map explorer',
    body: 'Dive into routes, sites and ducts. Filter by capacity, region and status — I watch the same data and flag anything that needs attention.',
    action: { kind: 'openMap' }, actionLabel: 'Open the map',
  },
  {
    title: "I'm always here",
    body: `Tap me any time, on any page — ask about network health, congestion, or what to do next. I'll also speak up when something genuinely needs your attention, and stay quiet when it doesn't.`,
  },
];

// The single most-utilised link right now, computed live.
function hottestRoute(): { name: string; utilization: string; capacity: string; type: string; util: number } | null {
  let best: any = null, bu = -1;
  for (const f of ROUTES_GEOJSON.features) {
    const p = f.properties as any;
    const u = utilPct(p.utilization, p.name);
    if (u > bu) { bu = u; best = { name: p.name, utilization: p.utilization, capacity: p.capacity, type: p.type, util: u }; }
  }
  return best;
}

// ── Rule-based Q&A (context-aware) ──────────────────────────────────
export function answerQuestion(raw: string, ctx: AppContext, h: NetworkHealth, sel?: SelectionData): AssistantReply {
  const q = raw.toLowerCase().trim();
  const has = (...w: string[]) => w.some(x => q.includes(x));

  // ── Context-aware prompts (resolve "this cable / this KPI" to the selection) ──

  // — Why is this cable/route congested? —
  if (has('why') && has('congest', 'saturat', 'overload', 'hot', 'busy', 'full')) {
    const r = sel?.route ? { ...sel.route, util: utilPct(sel.route.utilization as UtilKey, sel.route.name) } : hottestRoute();
    if (r) {
      const key = r.utilization as UtilKey;
      const uu = UTIL[key] ?? UTIL.medium;
      if (key === 'high') {
        return {
          text: [`**${r.name}** is congested because it's carrying ~${r.util}% of its ${r.capacity} capacity — sustained demand on a ${r.type} link with limited alternate paths pushes utilisation into the red.`],
          recommendations: recommendationsFor('route_congested'),
          action: { kind: 'openRoute', name: r.name }, actionLabel: 'View on map',
          followups: ['Recommend upgrades', 'Which route has the highest utilisation?'],
        };
      }
      return { text: [`**${r.name}** isn't congested — it's at ~${r.util}% (${uu.short}), comfortably within capacity.`], action: { kind: 'openRoute', name: r.name }, actionLabel: 'View on map' };
    }
  }

  // — Which route has the highest utilisation? —
  if (has('highest', 'busiest', 'most util', 'most-util', 'hottest', 'peak util')) {
    const r = hottestRoute();
    if (r) return {
      text: [`**${r.name}** is the most-utilised link right now — ~${r.util}% of ${r.capacity}${r.util >= 70 ? ' (running hot).' : '.'}`],
      recommendations: r.util >= 70 ? recommendationsFor('route_congested') : undefined,
      action: { kind: 'openRoute', name: r.name }, actionLabel: `Open ${r.name}`,
      followups: ['Why is this cable congested?', 'Recommend upgrades'],
    };
  }

  // — Show risky countries / locations —
  if (has('risky', 'at risk', 'risk countr', 'risk location', 'risk region')) {
    const risky = [...h.alertCountries, ...h.warningCountries];
    if (!risky.length) return { text: ['No locations are flagged risky right now — every country is healthy.'], followups: ['How healthy is the network?'] };
    const parts = [...h.alertCountries.map(c => `**${c}** (alert)`), ...h.warningCountries.map(c => `${c} (warning)`)];
    return {
      text: [`${risky.length} location${risky.length === 1 ? '' : 's'} I'd keep an eye on: ${parts.join(', ')}.`],
      action: { kind: 'quick', status: 'alert' }, actionLabel: 'Show on map',
      followups: ['What should I do first?'],
    };
  }

  // — Explain this KPI (whatever the user has selected) —
  if (has('explain') && (sel?.route || sel?.site || sel?.country)) {
    if (sel.route) { const u = utilPct(sel.route.utilization as UtilKey, sel.route.name); return { text: [`**Utilisation** is the share of a link's capacity currently carrying traffic. ${sel.route.name} sits at ~${u}% of its ${sel.route.capacity}. Below ~30% is healthy; above ~70% congestion risk climbs and you lose failover headroom.`] }; }
    if (sel.site) { const c = sel.site.capacity; return { text: [c ? `At ${sel.site.name}, **utilisation** is ${c.usedPercent}% (${c.used} of ${c.total}) — how much of the site's capacity is in use. **Availability** is its live state (${sel.site.status}); **redundancy** is how many independent paths keep it up.` : `${sel.site.name} is an amplifier (ILA) site — it has no customer capacity metric; it regenerates the optical signal along the route.`] }; }
    if (sel.country) { return { text: [`For ${ctx.selectionLabel ?? sel.country.name}: **status** (${sel.country.status}) is the health rollup; **facilities** and **projects** measure footprint scale. Utilisation lives at the route/site level, not the country level.`] }; }
  }

  // — Recommend upgrades / optimisation (context-aware) —
  if (has('recommend', 'upgrade', 'improve', 'optimis', 'optimize', 'suggest')) {
    const brief = contextBriefing(ctx, h, sel ?? {});
    if (brief?.recommendations?.length)
      return { text: [brief.observation ?? `For **${brief.title}**, here's what I'd consider — and why each helps:`], recommendations: brief.recommendations, action: brief.action, actionLabel: brief.actionLabel, followups: ['What should I do first?'] };
    const issues = deriveInsights(ctx, h).filter(i => i.severity === 'critical' || i.severity === 'warning');
    if (!issues.length) return { text: ['Nothing needs upgrading right now — the network is healthy and has headroom.'] };
    const top = issues[0];
    if (top.recommendations?.length) return { text: [`For **${top.title}**, here's what I'd consider — and why each helps:`], recommendations: top.recommendations, followups: ['What should I do first?'] };
    return { text: [top.body], insights: [top] };
  }

  // — Overall health —
  if (has('healthy', 'health', 'how are we', 'overall', 'status of the network', 'how is the network')) {
    const insights = deriveInsights(ctx, h).filter(i => i.severity !== 'positive').slice(0, 3);
    return {
      text: [
        `Network health is **${h.score}/100** — ${h.band === 'healthy' ? 'healthy' : h.band === 'watch' ? 'worth watching' : 'needs attention'}. ${h.headline}`,
        `${h.connected} of ${h.siteTotal} sites connected · ${h.routeBand.high} routes hot · ${h.atRisk.length} sites near capacity · ${h.alertCountries.length} locations in alert.`,
      ],
      insights: insights.length ? insights : undefined,
      followups: ['What should I do first?', 'Which routes are congested?'],
    };
  }

  // — Congestion / hottest routes —
  if (has('congest', 'hot route', 'busy', 'overload', 'saturat', 'utilis', 'utiliz', 'highest util')) {
    if (!h.congested.length)
      return { text: ['No routes are above 70% utilisation right now — capacity looks comfortable.'], followups: ['How healthy is the network?'] };
    const list = h.congested.slice(0, 4).map(r => `• **${r.name}** — ~${r.util}% (${r.capacity})`);
    return {
      text: [`${h.congested.length} route${h.congested.length === 1 ? '' : 's'} ${h.congested.length === 1 ? 'is' : 'are'} running hot:`, list.join('\n')],
      action: { kind: 'openRoute', name: h.congested[0].name },
      actionLabel: `Open ${h.congested[0].name}`,
      followups: ['Show congested routes on the map', 'What should I do first?'],
    };
  }

  // — Capacity / sites near limit —
  if (has('capacity', 'headroom', 'running out', 'near limit', 'full')) {
    if (!h.atRisk.length)
      return { text: ['No sites are above 85% utilisation — there\'s healthy headroom everywhere.'] };
    const list = h.atRisk.slice(0, 4).map(s => `• **${s.name}** — ${s.usedPercent}% used`);
    return {
      text: [`${h.atRisk.length} site${h.atRisk.length === 1 ? '' : 's'} ${h.atRisk.length === 1 ? 'is' : 'are'} near capacity:`, list.join('\n'), 'I\'d plan augmentation before these saturate.'],
      action: { kind: 'openSite', id: h.atRisk[0].id, name: h.atRisk[0].name },
      actionLabel: `Open ${h.atRisk[0].name}`,
    };
  }

  // — Outages / down —
  if (has('down', 'offline', 'outage', 'blackout', 'failed')) {
    if (!h.offline && !h.maintenance)
      return { text: ['Everything is up — no offline sites, no active maintenance.'] };
    const parts: string[] = [];
    if (h.offline) parts.push(`${h.offline} site${h.offline === 1 ? '' : 's'} offline`);
    if (h.maintenance) parts.push(`${h.maintenance} in maintenance`);
    return {
      text: [`${parts.join(' · ')}.`, 'Open the Sites layer to see exactly where.'],
      action: { kind: 'focus', focus: 'sites' }, actionLabel: 'Inspect sites',
    };
  }

  // — What should I do first / recommendations / how to fix —
  if (has('do first', 'what should i do', 'recommend', 'priorit', 'fix', 'action', 'solution', 'how do i', 'options', 'suggest')) {
    const issues = deriveInsights(ctx, h).filter(i => i.severity === 'critical' || i.severity === 'warning');
    if (!issues.length)
      return { text: ['Nothing urgent — the network is healthy. A good time to review the build pipeline or plan ahead.'] };
    const wantsFix = has('recommend', 'fix', 'solution', 'how do i', 'options', 'suggest');
    const top = issues[0];
    if (wantsFix && top.recommendations?.length) {
      return {
        text: [`For **${top.title}**, here's what I'd consider — and why each helps:`],
        recommendations: top.recommendations,
        followups: ['What should I do first?', 'How healthy is the network?'],
      };
    }
    return {
      text: [`Here's what I'd tackle first — ranked by impact:`],
      insights: issues.slice(0, 3),
      followups: [top.recommendations ? 'How do I fix it?' : 'How healthy is the network?'],
    };
  }

  // — Ducts / subsea —
  if (has('duct', 'subsea', 'submarine', 'cable')) {
    return {
      text: [`There ${h.ductTotal === 1 ? 'is' : 'are'} ${h.ductTotal} cable system${h.ductTotal === 1 ? '' : 's'} — ${h.submarine} submarine, ${h.terrestrial} terrestrial.`],
      action: { kind: 'focus', focus: 'ducts' }, actionLabel: 'Show ducts',
    };
  }

  // — Locations / countries / regions —
  if (has('countr', 'region', 'location', 'where', 'footprint')) {
    const t = [`The footprint spans ${h.countryTotal} countries.`];
    if (h.alertCountries.length) t.push(`${h.alertCountries.length} in alert: ${h.alertCountries.join(', ')}.`);
    if (h.warningCountries.length) t.push(`${h.warningCountries.length} in warning: ${h.warningCountries.join(', ')}.`);
    return { text: t, action: h.alertCountries.length ? { kind: 'quick', status: 'alert' } : { kind: 'openDashboard' }, actionLabel: h.alertCountries.length ? 'Show alerts' : 'Open overview' };
  }

  // — "What am I looking at?" — explain current context —
  if (has('what am i', 'what is this', 'explain', 'what does this', 'help me understand', "what's on")) {
    return { text: [explainContext(ctx, h)], followups: suggestedPrompts(ctx, h).slice(0, 3) };
  }

  // — Route criticality (contextual) —
  if (has('critical', 'important') && ctx.selectionKind === 'route' && ctx.selectionLabel) {
    return { text: [`${ctx.selectionLabel} carries backbone traffic between its endpoints. A route matters more when it's a primary link, highly utilised, or has few alternates. Check its utilisation band and whether a parallel path exists before treating it as single-point-of-failure.`] };
  }

  // — Who are you / personality / help —
  if (has('who are you', 'what can you do', 'help', 'your name', 'personality', 'what are you like', 'about you')) {
    return {
      text: [
        PERSONA.intro,
        PERSONALITY.selfDescription,
        'Ask me things like: *"How healthy is the network?"*, *"Which routes are congested?"*, *"What should I do first?"* — or I\'ll flag conditions proactively.',
      ],
      followups: suggestedPrompts(ctx, h),
    };
  }

  // — Fallback — hand off to full AI Mode for anything richer —
  return {
    text: [
      "I can answer that in more depth in AI Mode — it can search and cross-reference the whole network.",
      'Or ask me about health, congestion, capacity, outages, or what to do next.',
    ],
    action: { kind: 'enterAIMode', seed: raw }, actionLabel: 'Continue in AI Mode',
    followups: suggestedPrompts(ctx, h).slice(0, 3),
  };
}

function explainContext(ctx: AppContext, h: NetworkHealth): string {
  if (ctx.selectionLabel) return `You've selected **${ctx.selectionLabel}**. The panel shows its details; ask me if it's critical or how it's utilised.`;
  if (ctx.page === 'dashboard') return `This is the **infrastructure overview** — your whole footprint at a glance. The ${h.routeTotal} routes, ${h.siteTotal} sites and ${h.ductTotal} cable systems are summarised in the metric cards; each card redraws the map for that layer.`;
  const nounMap: Record<MapViewType, string> = {
    geomap: 'countries and regions',
    routes: `fibre routes (${h.routeTotal} total, ${h.routeBand.high} running hot)`,
    sites: `network sites (${h.connected} connected, ${h.maintenance} in maintenance, ${h.offline} offline)`,
    ducts: `duct / cable systems (${h.submarine} submarine, ${h.terrestrial} terrestrial)`,
  };
  return `You're on the **${ctx.focus} map**, showing ${nounMap[ctx.focus]}. ${ctx.filtered ? `It's filtered to ${ctx.resultCount} of ${ctx.totalCount}.` : 'Use the filter bar to narrow it, or ask me what needs attention.'}`;
}

// ─────────────────────────────────────────────────────────────────
//  Context awareness — automatic, entity-specific briefings
//
//  Given exactly where the user is (page + selected entity), produce a
//  structured briefing tailored to that context. Exi surfaces this on
//  its own (auto-peek + panel card) as the user navigates — no question
//  required. Each context type reports the dimensions that matter for it:
//    Dashboard → infrastructure health summary
//    Location  → health · footprint · recommendation
//    POP/Site  → traffic · availability · redundancy
//    Cable/Route → capacity · congestion · future risk
//    Layer overview (routes/sites/ducts/geomap) → the collection at a glance
// ─────────────────────────────────────────────────────────────────
export interface RouteLike { name: string; utilization: string; capacity: string; length: string; aEnd: string; zEnd: string; type: string; }
export interface SelectionData { country?: CountryData | null; site?: NetworkSite | null; route?: RouteLike | null; }

export interface BriefRow { label: string; value: string; }
export interface ContextBriefing {
  scope: string;             // "Dashboard" · "Location" · "POP" · "Cable" · "Routes" …
  title: string;             // entity / area name
  accent: string;            // tone colour (theme token)
  rows: BriefRow[];          // the dimensions that matter here
  note?: string;             // recommendation / risk, the "so what"
  action?: AssistantAction;
  actionLabel?: string;
  peekSub: string;           // one-liner for the automatic nudge
  /** Exi's proactive observation when this entity has an issue (Step 9). */
  observation?: string;
  /** Solution playbook for that issue, each explained. */
  recommendations?: Recommendation[];
}

const bandColor = (b: NetworkHealth['band']) => (b === 'healthy' ? T.green : b === 'watch' ? T.amber : T.red);

export function contextBriefing(ctx: AppContext, h: NetworkHealth, sel: SelectionData): ContextBriefing | null {
  // ── Cable / Route detail — capacity · congestion · future risk ──
  if (ctx.selectionKind === 'route' && sel.route) {
    const r = sel.route;
    const key = (r.utilization as UtilKey);
    const util = utilPct(key, r.name);
    const u = UTIL[key] ?? UTIL.medium;
    const accent = u.color;
    const risk =
      key === 'high' ? `Approaching saturation. As a ${r.type} link this raises latency and widens the failure blast-radius — plan an upgrade or a parallel path.`
      : key === 'medium' ? 'Comfortable for now, but worth watching as demand grows.'
      : key === 'build_in_progress' ? 'Under construction — new capacity is landing on this path soon.'
      : 'Ample headroom — low risk on this link.';
    return {
      scope: 'Cable', title: r.name, accent,
      rows: [
        { label: 'Capacity', value: `${r.capacity} · ${r.length}` },
        { label: 'Congestion', value: `~${util}% utilised · ${u.short}` },
        { label: 'Link', value: `${r.type} · ${r.aEnd} → ${r.zEnd}` },
      ],
      note: risk,
      action: { kind: 'openRoute', name: r.name }, actionLabel: 'View on map',
      peekSub: `~${util}% utilised · ${r.capacity}`,
      observation: key === 'high' ? `I've noticed ${r.name} is nearing full utilisation (~${util}%). Here's what I'd consider — and why each helps:` : undefined,
      recommendations: key === 'high' ? recommendationsFor('route_congested') : undefined,
    };
  }

  // ── POP / Site detail — traffic · availability · redundancy ──
  if (ctx.selectionKind === 'site' && sel.site) {
    const s = sel.site;
    const used = s.capacity?.usedPercent;
    const down = s.status === 'Offline';
    const maint = s.status === 'Maintenance';
    const accent = down ? T.red : maint ? T.amber : (used ?? 0) >= 85 ? T.amber : T.green;
    const traffic = s.capacity
      ? `${s.capacity.usedPercent}% utilised (${s.capacity.used}/${s.capacity.total})${s.customers ? ` · ${s.customers} customers` : ''}`
      : 'Amplifier site — no customer load';
    const avail = down ? 'Offline — traffic at risk' : maint ? 'In maintenance — reduced redundancy' : 'Connected — available';
    const redundancy = `${s.popType} on ${s.network.toUpperCase()} network · ${s.services.length} service path${s.services.length === 1 ? '' : 's'}`;
    const note = down ? 'Confirm traffic has failed over to an alternate site.'
      : (used ?? 0) >= 85 ? 'Near capacity — plan augmentation or shift demand before it saturates.'
      : maint ? 'Reduced redundancy here — avoid changes that depend on it.'
      : 'Healthy and available. No action needed.';
    return {
      scope: 'POP', title: s.name, accent,
      rows: [
        { label: 'Traffic', value: traffic },
        { label: 'Availability', value: avail },
        { label: 'Redundancy', value: redundancy },
      ],
      note,
      action: { kind: 'openSite', id: s.id, name: s.name }, actionLabel: 'Focus on map',
      peekSub: `${s.status}${s.capacity ? ` · ${s.capacity.usedPercent}% used` : ''}`,
      observation: down ? `Heads up — ${s.name} is offline. Here's how I'd handle it, and why:`
        : (used ?? 0) >= 85 ? `I've noticed ${s.name} is running low on headroom (${used}% used). Here's what I'd consider — and why:`
        : maint ? `${s.name} is in a maintenance window — redundancy is reduced. Here's how to stay safe:`
        : undefined,
      recommendations: down ? recommendationsFor('site_offline')
        : (used ?? 0) >= 85 ? recommendationsFor('site_capacity')
        : maint ? recommendationsFor('site_maintenance')
        : undefined,
    };
  }

  // ── Location detail (country/state/city) — health · footprint · recommendation ──
  if ((ctx.selectionKind === 'country' || ctx.selectionKind === 'state' || ctx.selectionKind === 'city') && sel.country) {
    const c = sel.country;
    const healthLabel = c.status === 'alert' ? 'Alert' : c.status === 'warning' ? 'Watch' : c.status === 'inactive' ? 'Inactive' : 'Healthy';
    const accent = c.status === 'alert' ? T.red : c.status === 'warning' ? T.amber : c.status === 'inactive' ? T.text3 : T.green;
    const note = c.status === 'alert' ? 'Degraded indicators here — prioritise remediation and check the routes that depend on this location.'
      : c.status === 'warning' ? 'Some indicators slipping — keep this location on watch.'
      : 'Operating normally. No action needed.';
    return {
      scope: 'Location', title: ctx.selectionLabel ?? c.name, accent,
      rows: [
        { label: 'Health', value: `${healthLabel} · ${c.continent}` },
        { label: 'Footprint', value: `${c.kpis.facilities} facilities · ${c.kpis.projects} projects` },
        { label: 'Scale', value: `${c.kpis.employees.toLocaleString()} staff · ${c.kpis.revenue}` },
      ],
      note,
      action: c.status === 'alert' ? { kind: 'quick', status: 'alert' } : undefined,
      actionLabel: c.status === 'alert' ? 'Show alert locations' : undefined,
      peekSub: `${healthLabel} · ${c.kpis.facilities} facilities`,
    };
  }

  // ── Dashboard — summarize infrastructure health ──
  if (ctx.page === 'dashboard') {
    const top = deriveInsights(ctx, h).find(i => i.severity === 'critical' || i.severity === 'warning');
    return {
      scope: 'Dashboard', title: 'Infrastructure overview', accent: bandColor(h.band),
      rows: [
        { label: 'Health', value: `${h.score}/100 · ${h.band === 'healthy' ? 'Healthy' : h.band === 'watch' ? 'Needs watching' : 'Critical'}` },
        { label: 'Routes', value: `${h.routeTotal} routes · ${h.routeBand.high} running hot` },
        { label: 'Sites', value: `${h.connected}/${h.siteTotal} online · ${h.offline} offline · ${h.maintenance} maint.` },
        { label: 'Cables', value: `${h.ductTotal} systems · ${h.submarine} subsea` },
      ],
      note: h.headline,
      action: top?.action ?? { kind: 'openMap' }, actionLabel: top?.actionLabel ?? 'Explore the map',
      peekSub: `${h.score}/100 · ${h.headline}`,
    };
  }

  // ── Layer overviews (map, no selection) ──
  if (ctx.page === 'map') {
    if (ctx.focus === 'routes') {
      const worst = h.congested[0];
      return {
        scope: 'Routes', title: 'Fibre routes', accent: h.congested.length ? T.red : T.green,
        rows: [
          { label: 'Total', value: `${h.routeTotal} routes${ctx.filtered ? ` · ${ctx.resultCount} shown` : ''}` },
          { label: 'Congestion', value: `${h.routeBand.high} hot · ${h.routeBand.medium} moderate · ${h.routeBand.low} healthy` },
          { label: 'Pipeline', value: `${h.buildInProgress} building` },
        ],
        note: worst ? `Hottest link: ${worst.name} at ~${worst.util}%.` : 'No links over 70% — capacity looks comfortable.',
        action: worst ? { kind: 'openRoute', name: worst.name } : undefined, actionLabel: worst ? `Open ${worst.name}` : undefined,
        peekSub: `${h.routeBand.high} of ${h.routeTotal} routes running hot`,
      };
    }
    if (ctx.focus === 'sites') {
      const worst = h.atRisk[0];
      return {
        scope: 'Sites', title: 'Network sites', accent: h.offline ? T.red : h.atRisk.length ? T.amber : T.green,
        rows: [
          { label: 'Availability', value: `${h.connected} online · ${h.maintenance} maint. · ${h.offline} offline` },
          { label: 'Capacity', value: h.atRisk.length ? `${h.atRisk.length} near limit (≥85%)` : 'All sites have headroom' },
          { label: 'Total', value: `${h.siteTotal} sites${ctx.filtered ? ` · ${ctx.resultCount} shown` : ''}` },
        ],
        note: worst ? `Tightest: ${worst.name} at ${worst.usedPercent}%.` : 'No sites near saturation.',
        action: worst ? { kind: 'openSite', id: worst.id, name: worst.name } : undefined, actionLabel: worst ? `Open ${worst.name}` : undefined,
        peekSub: `${h.connected}/${h.siteTotal} online · ${h.atRisk.length} near capacity`,
      };
    }
    if (ctx.focus === 'ducts') {
      return {
        scope: 'Cables', title: 'Duct & cable systems', accent: T.cyan,
        rows: [
          { label: 'Systems', value: `${h.ductTotal} total` },
          { label: 'Subsea', value: `${h.submarine} submarine` },
          { label: 'Terrestrial', value: `${h.terrestrial} terrestrial` },
        ],
        note: 'Subsea systems are the backbone — a single-cable dependency is the main long-term risk on these paths.',
        peekSub: `${h.ductTotal} cable systems · ${h.submarine} subsea`,
      };
    }
    // geomap, no selection → world overview
    return {
      scope: 'World', title: 'Global footprint', accent: bandColor(h.band),
      rows: [
        { label: 'Health', value: `${h.score}/100 · ${h.band === 'healthy' ? 'Healthy' : h.band === 'watch' ? 'Needs watching' : 'Critical'}` },
        { label: 'Countries', value: `${h.countryTotal} · ${h.alertCountries.length} in alert` },
        { label: 'Network', value: `${h.routeTotal} routes · ${h.siteTotal} sites` },
      ],
      note: h.alertCountries.length ? `Alert locations: ${h.alertCountries.join(', ')}.` : 'No locations in alert.',
      action: h.alertCountries.length ? { kind: 'quick', status: 'alert' } : undefined, actionLabel: h.alertCountries.length ? 'Show alerts' : undefined,
      peekSub: h.headline,
    };
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────
//  Proactive guidance — occasional, contextual speech bubbles
//
//  Exi speaks up on its own. This builds a pool of *relevant* one-liners
//  from live data — observations, trends, positive notes, and offers to
//  help — and the UI shows one now and then (rate-limited; never spam).
// ─────────────────────────────────────────────────────────────────
export interface ProactiveNudge {
  id: string;
  accent: string;
  text: string;
  action?: AssistantAction;
  actionLabel?: string;
}

export function proactiveNudges(ctx: AppContext, h: NetworkHealth, trend: number): ProactiveNudge[] {
  const out: ProactiveNudge[] = [];

  // ── Observations about what Exi is seeing right now ──
  if (h.congested.length >= 1)
    out.push({ id: 'obs-congested', accent: T.red, text: `I found ${h.congested.length} route${h.congested.length === 1 ? '' : 's'} running hot right now.`, action: { kind: 'quick', capacity: 'high' }, actionLabel: 'Show them' });
  if (h.atRisk.length >= 1)
    out.push({ id: 'obs-capacity', accent: T.amber, text: `${h.atRisk.length} site${h.atRisk.length === 1 ? ' is' : 's are'} getting tight on capacity.`, action: { kind: 'focus', focus: 'sites' }, actionLabel: 'Take a look' });
  if (h.offline >= 1)
    out.push({ id: 'obs-offline', accent: T.red, text: `Heads up — ${h.offline} site${h.offline === 1 ? ' is' : 's are'} offline.`, action: { kind: 'focus', focus: 'sites' }, actionLabel: 'Inspect' });

  // ── Trend (from the live monitor) ──
  if (trend >= 6)
    out.push({ id: 'trend-up', accent: T.amber, text: `Traffic increased ${trend}% in the last few minutes.`, action: { kind: 'enterAIMode', seed: 'What is driving the traffic increase?' }, actionLabel: 'Look into it' });
  else if (trend <= -6)
    out.push({ id: 'trend-down', accent: T.green, text: `Traffic eased ${Math.abs(trend)}% — load is settling down.` });

  // ── Positive notes ──
  const lowRoute = ROUTES_GEOJSON.features.map(f => f.properties as any).find(p => p.utilization === 'low');
  if (lowRoute && h.utilization < 55)
    out.push({ id: 'pos-route', accent: T.green, text: `${lowRoute.name} is performing unusually well — barely ${utilPct('low', lowRoute.name)}% utilised.` });
  if (h.band === 'healthy' && !h.congested.length)
    out.push({ id: 'pos-health', accent: T.green, text: `Network's running comfortably — ~${h.utilization}% utilisation. All quiet.` });

  // ── Offers to help ──
  out.push({ id: 'offer-europe', accent: T.cyan, text: 'Would you like me to analyse the European network?', action: { kind: 'enterAIMode', seed: 'Analyse the European network' }, actionLabel: 'Analyse Europe' });
  out.push({ id: 'offer-busiest', accent: T.cyan, text: 'Want me to pull up the busiest routes?', action: { kind: 'enterAIMode', seed: 'Which routes are busiest?' }, actionLabel: 'Show busiest' });
  if (ctx.page === 'dashboard')
    out.push({ id: 'offer-summary', accent: T.cyan, text: 'Want a 10-second infrastructure health summary?', action: { kind: 'enterAIMode', seed: 'How healthy is the network?' }, actionLabel: 'Summarise' });
  else if (ctx.selectionKind === null)
    out.push({ id: 'offer-attention', accent: T.cyan, text: 'Shall I show you what needs attention first?', action: { kind: 'enterAIMode', seed: 'What should I do first?' }, actionLabel: 'Yes please' });

  return out;
}
