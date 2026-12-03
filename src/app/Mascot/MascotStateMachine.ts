// ─────────────────────────────────────────────────────────────────
//  Mascot · State Machine — resolves the mascot's outward state
//
//  Pure transition logic that turns the many inputs (live health, live
//  event, current selection, transient UI states) into (a) the single
//  emotion to display and (b) the notification tier. Keeping this here
//  means the component only wires state — it doesn't decide behaviour.
// ─────────────────────────────────────────────────────────────────
import { NetworkHealth } from './MascotHealth';
import { Emotion } from './MascotAnimator';
import { MonitorEvent, emotionForHealth } from './MascotEmotionEngine';
import { T } from '../theme';

// ── Emotion resolution (priority order) ──────────────────────────────
export interface EmotionInputs {
  celebrate: boolean;        // transient joy (onboarding finish)
  thinking: boolean;         // generating a reply
  analyzing: boolean;        // brief beat when a map entity is selected
  event: MonitorEvent;       // a live monitor event
  live: NetworkHealth;       // live health snapshot
  selectionEmotion: Emotion | null;   // the selected entity's mood
}

export function resolveEmotion(s: EmotionInputs): Emotion {
  if (s.celebrate) return 'celebrating';
  if (s.thinking || s.analyzing) return 'thinking';
  if (s.event) return emotionForHealth(s.live, s.event);        // live events take over briefly
  return s.selectionEmotion ?? emotionForHealth(s.live, s.event);
}

// ── Notification tiers (Step 14) — network state → an emotive message ─
export type NotifyLevel = 'healthy' | 'rising' | 'concern' | 'critical';

export const NOTIFY: Record<NotifyLevel, (h: NetworkHealth) => { emotion: Emotion; accent: string; text: string }> = {
  healthy:  () => ({ emotion: 'happy',     accent: T.green, text: 'Everything looks healthy.' }),
  rising:   () => ({ emotion: 'neutral',   accent: T.amber, text: 'Traffic is increasing.' }),
  concern:  (h) => ({ emotion: 'concerned', accent: T.amber, text: `${h.congested[0]?.name ?? 'A cable'} needs attention.` }),
  critical: () => ({ emotion: 'alert',     accent: T.red,   text: 'Critical outage detected.' }),
};

export function computeNotifyLevel(live: NetworkHealth, event: MonitorEvent, trend: number): NotifyLevel {
  if (event === 'cable_failure' || live.offline > 0) return 'critical';
  if (live.band === 'critical') return 'concern';
  if (live.band === 'watch' || trend >= 6) return 'rising';
  return 'healthy';
}
