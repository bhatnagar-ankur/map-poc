// ─────────────────────────────────────────────────────────────────
//  Mascot · Chat — the panel's presentational building blocks
//
//  Stateless (or self-contained) view components the orchestrator
//  composes: the health strip, context briefing card, insight cards,
//  recommendation playbooks, chips, onboarding, and the light markdown
//  renderer. No app/page knowledge — everything comes in as props.
// ─────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Lightbulb, ChevronRight, ChevronDown, Info, Compass,
  AlertTriangle, AlertOctagon, CheckCircle2,
} from 'lucide-react';
import { T } from '../theme';
import { NetworkHealth } from './MascotHealth';
import { MonitorEvent } from './MascotEmotionEngine';
import { PERSONA } from './assets/persona';
import {
  Recommendation, AssistantAction, ContextBriefing, Insight, Severity, ONBOARDING_STEPS,
} from './MascotAI';

export interface RecentRec { id: string; subject: string; recs: Recommendation[]; }

// severity → theme colour + icon
export const SEV: Record<Severity, { color: string; soft: string; Icon: typeof Info }> = {
  critical: { color: T.red,   soft: T.redSoft,   Icon: AlertOctagon },
  warning:  { color: T.amber, soft: T.amberSoft, Icon: AlertTriangle },
  info:     { color: T.cyan,  soft: '#E2F6F9',   Icon: Info },
  positive: { color: T.green, soft: T.greenSoft, Icon: CheckCircle2 },
};

// Tiny **bold** + newline renderer so replies can carry light emphasis.
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, li) => (
        <span key={li} style={{ display: 'block' }}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((seg, si) =>
            seg.startsWith('**') && seg.endsWith('**')
              ? <strong key={si} style={{ color: T.text1, fontWeight: 700 }}>{seg.slice(2, -2)}</strong>
              : <span key={si}>{seg}</span>
          )}
        </span>
      ))}
    </>
  );
}

export function SectionLabel({ icon: Icon, children }: { icon: typeof Info; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: T.text3 }}>
      <Icon size={13} /> {children}
    </div>
  );
}

export function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="px-2.5 py-1.5 rounded-full text-[12px] transition-all hover:brightness-97"
      style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text2 }}>
      {label}
    </button>
  );
}

// The recommendation playbook — each solution with its "why" (Step 9).
export function RecommendationList({ recs, onAction }: { recs: Recommendation[]; onAction: (a: AssistantAction) => void }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: T.surfaceAlt, border: `1px solid ${T.border}` }}>
      <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: T.text3 }}>
        <Lightbulb size={13} /> {PERSONA.name} recommends
      </div>
      <ol className="flex flex-col">
        {recs.map((r, i) => (
          <li key={r.id} className="flex gap-2.5 px-3 py-2" style={{ borderTop: `1px solid ${T.border}` }}>
            <span className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold" style={{ background: T.primarySoft, color: T.primary }}>{i + 1}</span>
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold" style={{ color: T.text1 }}>{r.title}</div>
              <div className="text-[11.5px] mt-0.5 leading-snug" style={{ color: T.text2 }}>
                <span style={{ fontWeight: 600, color: T.text2 }}>Why: </span>{r.why}
              </div>
              {r.action && (
                <button onClick={() => onAction(r.action!)} className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: T.primary }}>
                  {r.actionLabel} <ChevronRight size={12} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

// A revisitable recommendation set from earlier in the session (collapsible).
export function RecentRecCard({ rec, onAction }: { rec: RecentRec; onAction: (a: AssistantAction) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
      <button onClick={() => setOpen(v => !v)} className="w-full flex items-center gap-2 px-3 py-2 text-left">
        <Lightbulb size={13} style={{ color: T.primary }} />
        <span className="flex-1 min-w-0 text-[12.5px] font-semibold truncate" style={{ color: T.text1 }}>{rec.subject}</span>
        <span className="text-[11px]" style={{ color: T.text3 }}>{rec.recs.length}</span>
        <ChevronDown size={14} style={{ color: T.text3, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {open && <div className="px-2 pb-2"><RecommendationList recs={rec.recs} onAction={onAction} /></div>}
    </div>
  );
}

// The context briefing — a structured card for wherever the user currently is.
export function ContextCard({ briefing, onAction }: { briefing: ContextBriefing; onAction: (a: AssistantAction) => void }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
      <div className="px-3 pt-2.5 pb-2" style={{ borderTop: `3px solid ${briefing.accent}` }}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ background: `${briefing.accent}1F`, color: briefing.accent }}>
            {briefing.scope}
          </span>
          <span className="text-[13px] font-semibold truncate" style={{ color: T.text1 }}>{briefing.title}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          {briefing.rows.map(r => (
            <div key={r.label} className="flex items-baseline gap-2 text-[12px]">
              <span className="shrink-0 w-[74px]" style={{ color: T.text3 }}>{r.label}</span>
              <span style={{ color: T.text1 }}>{r.value}</span>
            </div>
          ))}
        </div>
        {briefing.note && (
          <div className="text-[11.5px] mt-2.5 leading-snug flex gap-1.5 pt-2.5" style={{ color: T.text2, borderTop: `1px solid ${T.border}` }}>
            <span style={{ color: briefing.accent }}>▸</span>
            <span>{briefing.note}</span>
          </div>
        )}
        {briefing.action && (
          <button
            onClick={() => onAction(briefing.action!)}
            className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition-all hover:brightness-95"
            style={{ background: `${briefing.accent}1F`, color: briefing.accent }}
          >
            {briefing.actionLabel} <ChevronRight size={13} />
          </button>
        )}
      </div>

      {/* Proactive recommendations when this entity has an issue (Step 9) */}
      {briefing.recommendations && briefing.recommendations.length > 0 && (
        <div className="px-3 pb-3 pt-1">
          {briefing.observation && (
            <div className="text-[12px] italic leading-snug mb-2" style={{ color: T.text2 }}>“{briefing.observation}”</div>
          )}
          <RecommendationList recs={briefing.recommendations} onAction={onAction} />
        </div>
      )}
    </div>
  );
}

export function HealthStrip({ health, event }: { health: NetworkHealth; event: MonitorEvent }) {
  const color = health.band === 'healthy' ? T.green : health.band === 'watch' ? T.amber : T.red;
  const label = health.band === 'healthy' ? 'Healthy' : health.band === 'watch' ? 'Needs watching' : 'Critical';
  return (
    <div className="flex items-center gap-3 mb-3.5 px-3 py-2.5 rounded-xl" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
      <div className="relative flex items-center justify-center" style={{ width: 42, height: 42 }}>
        <svg width="42" height="42" viewBox="0 0 42 42" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="21" cy="21" r="17" fill="none" stroke={T.primarySoft} strokeWidth="4" />
          <circle cx="21" cy="21" r="17" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 17} strokeDashoffset={2 * Math.PI * 17 * (1 - health.score / 100)}
            style={{ transition: 'stroke-dashoffset .8s ease, stroke .8s ease' }} />
        </svg>
        <span className="absolute text-[13px] font-bold" style={{ color: T.text1 }}>{health.score}</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: color }} />
          <span className="text-[13px] font-semibold" style={{ color: T.text1 }}>Network {label}</span>
          {/* live-monitoring indicator */}
          <span className="ml-auto flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider" style={{ color: T.text3 }}>
            <motion.span className="w-1.5 h-1.5 rounded-full" style={{ background: event === 'cable_failure' ? T.red : T.green }}
              animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
            Live
          </span>
        </div>
        <div className="text-[11.5px] mt-0.5" style={{ color: T.text2 }}>{health.headline}</div>
        {/* live utilisation meter */}
        <div className="mt-1.5 h-1 rounded-full overflow-hidden" style={{ background: T.primarySoft }}>
          <div className="h-full rounded-full" style={{ width: `${health.utilization}%`, background: color, transition: 'width .8s ease, background .8s ease' }} />
        </div>
        <div className="text-[10px] mt-0.5" style={{ color: T.text3 }}>{health.utilization}% network utilisation</div>
      </div>
    </div>
  );
}

export function InsightCard({ insight, onAction }: { insight: Insight; onAction: (a: AssistantAction) => void }) {
  const s = SEV[insight.severity];
  const [showFixes, setShowFixes] = useState(false);
  const hasFixes = !!insight.recommendations?.length;
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
      <div className="flex gap-2.5 p-2.5" style={{ borderLeft: `3px solid ${s.color}` }}>
        <div className="mt-0.5 shrink-0 w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: s.soft }}>
          <s.Icon size={14} color={s.color} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12.5px] font-semibold" style={{ color: T.text1 }}>{insight.title}</div>
          <div className="text-[12px] mt-0.5 leading-snug" style={{ color: T.text2 }}>{insight.body}</div>
          {insight.recommendation && (
            <div className="text-[11.5px] mt-1.5 leading-snug flex gap-1" style={{ color: T.text2 }}>
              <span style={{ color: s.color }}>▸</span>
              <span><span style={{ fontWeight: 600, color: T.text1 }}>Recommended:</span> {insight.recommendation}</span>
            </div>
          )}
          <div className="flex items-center gap-2 mt-2">
            {insight.action && (
              <button
                onClick={() => onAction(insight.action!)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition-all hover:brightness-95"
                style={{ background: s.soft, color: s.color }}
              >
                {insight.actionLabel} <ChevronRight size={13} />
              </button>
            )}
            {hasFixes && (
              <button
                onClick={() => setShowFixes(v => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium transition-all"
                style={{ color: T.text2 }}
              >
                <Lightbulb size={13} /> {showFixes ? 'Hide fixes' : 'Show fixes'}
                <ChevronDown size={13} style={{ transform: showFixes ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
              </button>
            )}
          </div>
          {hasFixes && showFixes && (
            <div className="mt-2"><RecommendationList recs={insight.recommendations!} onAction={onAction} /></div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Onboarding({ step, onNext, onBack, onFinish, onAction }: {
  step: number; onNext: () => void; onBack: () => void; onFinish: () => void; onAction: (a: AssistantAction) => void;
}) {
  const s = ONBOARDING_STEPS[step];
  const last = step === ONBOARDING_STEPS.length - 1;
  return (
    <div className="flex-1 flex flex-col p-5" style={{ background: T.surfaceAlt }}>
      <div className="flex-1 flex flex-col justify-center">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: T.primarySoft }}>
          <Compass size={22} color={T.primary} />
        </div>
        <div className="text-[17px] font-bold mb-2" style={{ color: T.text1 }}>{s.title}</div>
        <div className="text-[13.5px] leading-relaxed" style={{ color: T.text2 }}>{s.body}</div>
        {s.action && (
          <button onClick={() => onAction(s.action!)} className="mt-4 self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all hover:brightness-95"
            style={{ background: T.primarySoft, color: T.primary }}>
            {s.actionLabel} <ChevronRight size={15} />
          </button>
        )}
      </div>

      {/* progress dots */}
      <div className="flex items-center justify-center gap-1.5 my-4">
        {ONBOARDING_STEPS.map((_, i) => (
          <span key={i} className="rounded-full transition-all" style={{ width: i === step ? 18 : 6, height: 6, background: i === step ? T.primary : T.borderStrong }} />
        ))}
      </div>

      <div className="flex items-center justify-between">
        <button onClick={onFinish} className="text-[12.5px] px-2 py-1.5" style={{ color: T.text3 }}>Skip tour</button>
        <div className="flex items-center gap-2">
          {step > 0 && (
            <button onClick={onBack} className="text-[13px] px-3 py-2 rounded-xl" style={{ color: T.text2, border: `1px solid ${T.border}` }}>Back</button>
          )}
          <button onClick={last ? onFinish : onNext} className="text-[13px] px-4 py-2 rounded-xl font-medium text-white transition-all hover:brightness-95" style={{ background: T.primary }}>
            {last ? "Let's go" : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
