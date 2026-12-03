// ─────────────────────────────────────────────────────────────────
//  Assistant · Body — the persistent copilot UI ("Exi")
//
//  Mounted once at the App root, present on EVERY page. A floating
//  mascot FAB (positioned to dodge the map legend / dashboard nav
//  control) that expands into a panel: proactive conditions, chat Q&A,
//  and a first-run guided tour. Purely an enhancement layer — it reads
//  context + health and emits AssistantActions back to App.
// ─────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion, MotionConfig } from 'motion/react';
import {
  X, Send, Sparkles, ChevronRight, AlertTriangle, AlertOctagon,
  Info, CheckCircle2, Activity, Compass, EyeOff, MapPin, Lightbulb, ChevronDown,
  MessageSquare, Trash2,
} from 'lucide-react';
import { T } from '../theme';
import { NetworkHealth } from './MascotHealth';
import { useNetworkMonitor } from './hooks/useNetworkMonitor';
import { emotionForHealth, emotionForSelection, MonitorEvent } from './MascotEmotionEngine';
import { computeNotifyLevel, resolveEmotion, NotifyLevel, NOTIFY } from './MascotStateMachine';
import {
  AppContext, AssistantAction, Insight, Severity, AssistantReply,
  deriveInsights, greeting, suggestedPrompts, answerQuestion,
  ONBOARDING_STEPS, contextBriefing, ContextBriefing, SelectionData, Recommendation,
  proactiveNudges, ProactiveNudge,
} from './MascotAI';
import { PERSONA } from './assets/persona';
import { AssistantAvatar, Emotion } from './MascotAnimator';
import { PointTargetName, resolveTarget, regionForContext, targetForNudge } from './animations/pointing';
import { resolveAnswer, collectNudges, collectPrompts, runCapabilityAction, speak } from './MascotCapabilities';
import { Pointer, PointerOverlay } from './MascotSpeechBubble';
import {
  SEV, RecentRec, Rich, SectionLabel, Chip, RecommendationList, RecentRecCard,
  ContextCard, HealthStrip, InsightCard, Onboarding,
} from './MascotChat';

const SEEN_KEY = 'exa_assistant_seen';
const HIDDEN_KEY = 'exa_assistant_hidden';   // user-chosen "hidden" state (optional 3rd state)
const CHAT_KEY = 'exa_assistant_chat';       // persisted conversation history
const RECS_KEY = 'exa_assistant_recs';       // recently-surfaced recommendation sets

function loadJSON<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}

interface ChatMsg { id: string; role: 'user' | 'ai'; reply?: AssistantReply; text?: string; }


interface Props {
  ctx: AppContext;
  health: NetworkHealth;
  selection: SelectionData;               // the entity the user is looking at (if any)
  hidden?: boolean;                       // hide while AI Mode overlay is up
  onAction: (a: AssistantAction) => void;
}

// The auto-peek can announce a live condition, a context briefing, or a
// proactive speech-bubble nudge.
type Peek =
  | { kind: 'insight'; insight: Insight }
  | { kind: 'context'; accent: string; scope: string; title: string; sub: string }
  | { kind: 'nudge'; nudge: ProactiveNudge }
  | { kind: 'notify'; emotion: Emotion; accent: string; text: string };

export function Mascot({ ctx, health, selection, hidden, onAction }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(() => loadJSON<ChatMsg[]>(CHAT_KEY, []));
  const [recentRecs, setRecentRecs] = useState<RecentRec[]>(() => loadJSON<RecentRec[]>(RECS_KEY, []));
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [onboardStep, setOnboardStep] = useState<number | null>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [peekDismissed, setPeekDismissed] = useState(false);
  const [userHidden, setUserHidden] = useState(() => localStorage.getItem(HIDDEN_KEY) === '1');
  const [celebrate, setCelebrate] = useState(false);   // transient joy (e.g. finishing the tour)
  const [analyzing, setAnalyzing] = useState(false);   // brief "thinking" beat when a map entity is selected
  const [talking, setTalking] = useState(false);       // a gentle nod while Exi delivers a message
  const [shake, setShake] = useState(false);           // one-shot attention shake on critical events
  const talkTimer = useRef<ReturnType<typeof setTimeout>>();
  const shakeTimer = useRef<ReturnType<typeof setTimeout>>();
  const reduceMotion = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const peekTimer = useRef<ReturnType<typeof setTimeout>>();
  const ctxTimer = useRef<ReturnType<typeof setTimeout>>();
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastCtxRef = useRef('');   // last context we auto-reacted to

  // ── Continuous health monitoring — Exi watches utilisation on its own. ──
  const { live, event, trend } = useNetworkMonitor(health);
  const nudgeTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastNudgeId = useRef('');
  const lastNudgeAt = useRef(0);

  // ── Pointing — Exi gestures toward parts of the interface ──
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);   // a11y: focus target on open
  const openedRef = useRef(false);
  const pointTimer = useRef<ReturnType<typeof setTimeout>>();
  const pointAt = (name: PointTargetName, gesture: 'point' | 'wave' = 'point', accent = T.cyan, labelOverride?: string) => {
    if (reduceMotion) return;   // pointing is expressive motion — honour reduce-motion
    const t = resolveTarget(name);
    const r = fabRef.current?.getBoundingClientRect();
    const ox = r ? r.left + r.width / 2 : window.innerWidth - 50;
    const oy = r ? r.top + r.height / 2 : window.innerHeight - 50;
    setPointer({ ...t, label: labelOverride ?? t.label, gesture, accent, ox, oy });
    clearTimeout(pointTimer.current);
    pointTimer.current = setTimeout(() => setPointer(null), gesture === 'wave' ? 2800 : 2400);
  };

  const insights = useMemo(() => deriveInsights(ctx, live), [ctx, live]);
  const topInsight = insights.find(i => i.severity === 'critical') ?? insights.find(i => i.severity === 'warning') ?? null;

  // Where the user is right now → a tailored, structured briefing.
  const briefing = useMemo(() => contextBriefing(ctx, live, selection), [ctx, live, selection]);
  // A stable key that changes only when the *context* meaningfully changes.
  const contextKey = `${ctx.page}|${ctx.focus}|${ctx.selectionKind}|${ctx.selectionLabel}|${ctx.dashLayer}`;

  // Emotion + notification tier are resolved by the state machine.
  const selectionEmotion = emotionForSelection(selection);
  const emotion: Emotion = resolveEmotion({ celebrate, thinking, analyzing, event, live, selectionEmotion });

  // Screen-reader announcement for whatever proactive message is showing.
  const liveMessage =
    !peek ? ''
    : peek.kind === 'nudge' ? `${PERSONA.name}: ${peek.nudge.text}`
    : peek.kind === 'notify' ? `${PERSONA.name}: ${peek.text}`
    : peek.kind === 'context' ? `${PERSONA.name}: ${peek.title}. ${peek.sub}`
    : `${PERSONA.name}: ${peek.insight.title}`;

  // Latest state, readable from inside timers without stale closures.
  const stateRef = useRef({ open, onboardStep, userHidden, hidden, peek, ctx, live, trend });
  stateRef.current = { open, onboardStep, userHidden, hidden, peek, ctx, live, trend };

  // ── Notification tier (Step 14): network state → a severity level. ──
  const notifyLevel: NotifyLevel = computeNotifyLevel(live, event, trend);
  const lastLevelRef = useRef<NotifyLevel>(notifyLevel);
  const lastNotifyAt = useRef(0);

  // ── First-run: kick off the guided tour once ──
  useEffect(() => {
    if (userHidden || localStorage.getItem(SEEN_KEY)) return;
    const t = setTimeout(() => { setOnboardStep(0); setOpen(true); }, 900);
    return () => clearTimeout(t);
  }, [userHidden]);

  // ── Auto-react to context changes (no user interaction needed) ──
  // As the user navigates to a new page/entity, Exi speaks up on its own with
  // a one-line briefing of where they now are.
  useEffect(() => {
    if (contextKey === lastCtxRef.current) return;
    lastCtxRef.current = contextKey;
    clearTimeout(ctxTimer.current);
    if (open || userHidden || onboardStep !== null || !briefing) return;
    ctxTimer.current = setTimeout(() => {
      setPeek({ kind: 'context', accent: briefing.accent, scope: briefing.scope, title: briefing.title, sub: briefing.peekSub });
      // Turn toward the part of the UI this context is about — naming the
      // selected entity so it reads as "looking at this country / cable".
      pointAt(regionForContext(ctx.page, ctx.focus, ctx.view, ctx.selectionKind), 'point', briefing.accent, ctx.selectionLabel ?? undefined);
    }, 900);
    return () => clearTimeout(ctxTimer.current);
  }, [contextKey, open, userHidden, onboardStep, briefing]);

  // ── Map interaction (Step 13): on selecting a country/cable, Exi takes a
  // brief "analysing" beat, then settles into an emotion about that entity. ──
  useEffect(() => {
    if (!ctx.selectionLabel) { setAnalyzing(false); return; }
    setAnalyzing(true);
    const t = setTimeout(() => setAnalyzing(false), 850);
    return () => clearTimeout(t);
  }, [ctx.selectionKind, ctx.selectionLabel]);

  // ── Proactive peek: surface the top condition when idle (no active context briefing) ──
  useEffect(() => {
    if (open || peekDismissed || onboardStep !== null || userHidden || briefing) return;
    if (!topInsight) return;
    peekTimer.current = setTimeout(() => setPeek({ kind: 'insight', insight: topInsight }), 2600);
    return () => clearTimeout(peekTimer.current);
  }, [open, peekDismissed, onboardStep, topInsight, userHidden, briefing]);

  // ── Automatic reaction to live monitor events — the mascot speaks up on its
  // own the moment a cable fails or maintenance completes (no manual trigger). ──
  useEffect(() => {
    if (!event || userHidden || onboardStep !== null || open) return;
    const info = event === 'cable_failure'
      ? { accent: T.red, scope: 'Live alert', title: 'Cable failure detected', sub: 'A link just dropped — tap for status' }
      : { accent: T.green, scope: 'Live', title: 'Maintenance complete', sub: 'Redundancy restored — all clear' };
    setPeek({ kind: 'context', ...info });
    // Wave at the alert; point calmly when all-clear.
    pointAt('alerts', event === 'cable_failure' ? 'wave' : 'point', info.accent);
    if (event === 'cable_failure') shakeBriefly();   // a quick attention shake
  }, [event]);

  // ── Notification behaviour (Step 14): when the network crosses into a new
  // severity tier, Exi delivers an emotive one-liner that auto-dismisses. ──
  useEffect(() => {
    if (notifyLevel === lastLevelRef.current) return;
    lastLevelRef.current = notifyLevel;
    const s = stateRef.current;
    if (s.open || s.userHidden || s.hidden || s.onboardStep !== null) return;
    if (Date.now() - lastNotifyAt.current < 12000) return;   // avoid flapping at a threshold
    lastNotifyAt.current = Date.now();
    const n = NOTIFY[notifyLevel](s.live);
    setPeek({ kind: 'notify', emotion: n.emotion, accent: n.accent, text: n.text });
    if (notifyLevel === 'critical') shakeBriefly();   // grab attention on critical
  }, [notifyLevel]);

  // ── Proactive guidance — Exi speaks up on its own, occasionally. ──
  // A rate-limited cadence: pick a relevant one-liner and float it as a speech
  // bubble, but only when idle, never stacked, never the same twice, and never
  // often enough to nag.
  useEffect(() => {
    if (userHidden) return;
    let stop = false;
    const maybeNudge = () => {
      const s = stateRef.current;
      if (s.open || s.userHidden || s.hidden || s.onboardStep !== null || s.peek) return;
      if (Date.now() - lastNudgeAt.current < 26000) return;   // cooldown — don't nag
      const pool = collectNudges(s.ctx, s.live, s.trend).filter(n => n.id !== lastNudgeId.current);
      if (!pool.length) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      lastNudgeId.current = pick.id;
      lastNudgeAt.current = Date.now();
      setPeek({ kind: 'nudge', nudge: pick });
      pointAt(targetForNudge(pick.id), 'point', pick.accent);   // gesture toward what it's about
    };
    const schedule = (delay: number) => {
      nudgeTimer.current = setTimeout(() => {
        if (stop) return;
        maybeNudge();
        schedule(32000 + Math.random() * 26000);   // then every ~32–58s
      }, delay);
    };
    schedule(15000);   // first, ~15s after settling in
    return () => { stop = true; clearTimeout(nudgeTimer.current); };
  }, [userHidden]);

  // Auto-hide the peek after a while (a touch longer for actionable nudges).
  useEffect(() => {
    if (!peek) return;
    const t = setTimeout(() => setPeek(null), peek.kind === 'nudge' ? 11000 : peek.kind === 'notify' ? 6500 : 9000);
    return () => clearTimeout(t);
  }, [peek]);

  // Keep the thread scrolled to the newest message.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking, open]);

  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(peekTimer.current); clearTimeout(ctxTimer.current); clearTimeout(pointTimer.current); clearTimeout(talkTimer.current); clearTimeout(shakeTimer.current); }, []);

  // Escape closes the expanded panel (keyboard-accessible).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Focus management: move focus into the panel on open, restore to the FAB on close.
  useEffect(() => {
    if (open) { openedRef.current = true; requestAnimationFrame(() => panelRef.current?.focus()); }
    else if (openedRef.current) { openedRef.current = false; fabRef.current?.focus(); }
  }, [open]);

  const hideAssistant = () => { setOpen(false); setPeek(null); setUserHidden(true); localStorage.setItem(HIDDEN_KEY, '1'); };
  const showAssistant = () => { setUserHidden(false); localStorage.removeItem(HIDDEN_KEY); };

  // ── Motion-state gestures (Step 16) ──
  const talkBriefly = () => { setTalking(true); clearTimeout(talkTimer.current); talkTimer.current = setTimeout(() => setTalking(false), 1100); };
  const shakeBriefly = () => { setShake(true); clearTimeout(shakeTimer.current); shakeTimer.current = setTimeout(() => setShake(false), 560); };
  // Exi "talks" (a soft nod) whenever it surfaces a message bubble.
  useEffect(() => { if (peek) { talkBriefly(); speak(liveMessage); } /* eslint-disable-next-line */ }, [peek]);

  // ── Persist chat history + recent recommendations across reloads ──
  useEffect(() => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-40))); } catch {} }, [messages]);
  useEffect(() => { try { localStorage.setItem(RECS_KEY, JSON.stringify(recentRecs)); } catch {} }, [recentRecs]);
  const clearChat = () => { setMessages([]); localStorage.removeItem(CHAT_KEY); };

  // Remember a recommendation set Exi surfaced, so it's revisitable (deduped by subject).
  const pushRecent = (subject: string, recs?: Recommendation[]) => {
    if (!recs?.length) return;
    setRecentRecs(prev => (prev[0]?.subject === subject || prev.some(r => r.subject === subject))
      ? prev
      : [{ id: `${Date.now()}`, subject, recs }, ...prev].slice(0, 3));
  };

  // When the context briefing surfaces a playbook (a selected entity has an
  // issue), file it under "recent recommendations".
  useEffect(() => {
    if (briefing?.recommendations?.length) pushRecent(briefing.title, briefing.recommendations);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [briefing?.title, !!briefing?.recommendations]);

  const finishOnboarding = () => {
    localStorage.setItem(SEEN_KEY, '1');
    setOnboardStep(null);
    // A little burst of celebration to greet the newly-onboarded user.
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 2800);
  };

  const send = (text: string) => {
    const q = text.trim();
    if (!q) return;
    const uid = `${Date.now()}`;
    setMessages(prev => [...prev, { id: `u-${uid}`, role: 'user', text: q }]);
    setDraft('');
    setThinking(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const reply = resolveAnswer(q, ctx, live, selection);   // capabilities first, then core
      setMessages(prev => [...prev, { id: `a-${uid}`, role: 'ai', reply }]);
      if (reply.recommendations?.length) pushRecent(q, reply.recommendations);
      setThinking(false);
      talkBriefly();          // nod while delivering the answer
      speak(reply.text[0]);   // speech synthesis, if a voice adapter is registered
    }, 520);
  };

  const runAction = (a: AssistantAction) => {
    // Capability actions are handled inside the mascot module (Step 20) — a
    // future feature owns its own dispatch without the host page changing.
    if (a.kind === 'capability') { runCapabilityAction(a); return; }
    // AI Mode takes over the screen — close the panel so it isn't stacked under.
    if (a.kind === 'enterAIMode') setOpen(false);
    onAction(a);
  };

  const openFromPeek = () => { setPeek(null); setPeekDismissed(true); setOpen(true); };

  // ── Suppressed: a full-screen modal (AI Mode) owns the screen. ──
  if (hidden) return null;

  // Bottom-right corner is now clear on both pages (dashboard zoom control moved
  // to top-right, map legend to the right edge), so the mascot sits at the corner.
  const fabBottom = 24;

  // ── Hidden state (optional 3rd state): the user tucked Exi away. Leave a
  // slim, non-blocking edge tab so it's still always recoverable. ──
  if (userHidden) {
    return (
      <motion.button
        onClick={showAssistant}
        initial={{ x: 30, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        whileHover={{ x: -3 }}
        className="fixed z-[55] flex items-center justify-center"
        style={{
          right: 0, bottom: fabBottom, width: 34, height: 46,
          background: T.surface, borderTopLeftRadius: 14, borderBottomLeftRadius: 14,
          border: `1px solid ${T.border}`, borderRight: 'none', boxShadow: T.shadowMd,
        }}
        title={`Show ${PERSONA.name}`}
      >
        <AssistantAvatar size={26} emotion="neutral" animated={false} />
      </motion.button>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* a11y: focus-visible rings, high-contrast (forced-colors), SR-only utility */}
      <style>{`
        [data-exi-root] :is(button,input,a,[tabindex]):focus-visible{ outline:2px solid ${T.cyan}; outline-offset:2px; }
        .exi-sr-only{ position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; border:0; }
        @media (forced-colors: active){
          [data-exi-root] [role="dialog"], [data-exi-root] > button{ border:1px solid CanvasText !important; }
          [data-exi-root] :is(button,input):focus-visible{ outline-color:Highlight; }
        }
      `}</style>

      {/* Screen-reader announcements for proactive messages */}
      <div className="exi-sr-only" role="status" aria-live="polite" aria-atomic="true">{liveMessage}</div>

      {/* ── Pointing overlay — Exi gestures toward the interface ── */}
      <AnimatePresence>{pointer && !open && <PointerOverlay pointer={pointer} />}</AnimatePresence>

      <div data-exi-root className="fixed z-[55]" style={{ right: 20, bottom: fabBottom, maxWidth: 'calc(100vw - 40px)' }}>
      {/* ── Expanded panel ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className="absolute bottom-16 right-0 flex flex-col rounded-2xl overflow-hidden"
            style={{
              width: 'min(384px, calc(100vw - 32px))',
              height: 'min(600px, calc(100vh - 132px))',
              background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg,
            }}
            role="dialog" aria-modal={false} aria-label={`${PERSONA.name}, ${PERSONA.role}`}
            ref={panelRef} tabIndex={-1}
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3" style={{ background: T.ink }}>
              <motion.div animate={reduceMotion || !talking ? {} : { y: [0, -2, 0, -2, 0] }} transition={{ duration: 0.9, ease: 'easeInOut' }}>
                <AssistantAvatar size={38} emotion={emotion} />
              </motion.div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white text-[15px]">{PERSONA.name}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.14)', color: 'rgba(255,255,255,0.85)' }}>
                    {PERSONA.role}
                  </span>
                </div>
                <div className="text-[11px] truncate" style={{ color: 'rgba(255,255,255,0.55)' }}>{PERSONA.tagline}</div>
              </div>
              <button onClick={hideAssistant} className="p-1 rounded-lg hover:bg-white/10 transition-colors" title={`Hide ${PERSONA.name}`}>
                <EyeOff size={17} color="rgba(255,255,255,0.7)" />
              </button>
              <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-white/10 transition-colors" title="Collapse">
                <X size={18} color="rgba(255,255,255,0.8)" />
              </button>
            </div>

            {/* Body */}
            {onboardStep !== null ? (
              <Onboarding
                step={onboardStep}
                onNext={() => setOnboardStep(s => (s! < ONBOARDING_STEPS.length - 1 ? s! + 1 : s))}
                onBack={() => setOnboardStep(s => (s! > 0 ? s! - 1 : s))}
                onFinish={finishOnboarding}
                onAction={runAction}
              />
            ) : (
              <>
                <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 custom-scrollbar" style={{ background: T.surfaceAlt }}>
                  {/* Health strip */}
                  <HealthStrip health={live} event={event} />

                  {/* Greeting */}
                  <div className="mb-3.5 text-[13px] leading-relaxed" style={{ color: T.text2 }}>
                    <Rich text={greeting(ctx, live)} />
                  </div>

                  {/* Context briefing — auto-updates as the user navigates */}
                  {messages.length === 0 && briefing && (
                    <>
                      <SectionLabel icon={MapPin}>Where you are</SectionLabel>
                      <div className="mb-4"><ContextCard briefing={briefing} onAction={runAction} /></div>
                    </>
                  )}

                  {/* Proactive conditions */}
                  {messages.length === 0 && (
                    <>
                      <SectionLabel icon={Activity}>What I'm watching</SectionLabel>
                      <div className="flex flex-col gap-2 mb-4">
                        {insights.slice(0, 4).map(i => (
                          <InsightCard key={i.id} insight={i} onAction={runAction} />
                        ))}
                      </div>
                    </>
                  )}

                  {/* Recent recommendations — revisit past advice */}
                  {messages.length === 0 && recentRecs.length > 0 && (
                    <>
                      <SectionLabel icon={Lightbulb}>Recent recommendations</SectionLabel>
                      <div className="flex flex-col gap-2 mb-4">
                        {recentRecs.map(r => <RecentRecCard key={r.id} rec={r} onAction={runAction} />)}
                      </div>
                    </>
                  )}

                  {/* Conversation header + clear */}
                  {messages.length > 0 && (
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide flex items-center gap-1.5" style={{ color: T.text3 }}>
                        <MessageSquare size={13} /> Conversation
                      </span>
                      <button onClick={clearChat} className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md transition-colors hover:bg-black/5" style={{ color: T.text3 }} title="Clear history">
                        <Trash2 size={12} /> Clear
                      </button>
                    </div>
                  )}

                  {/* Chat thread */}
                  {messages.map(m =>
                    m.role === 'user' ? (
                      <div key={m.id} className="flex justify-end mb-2.5">
                        <div className="max-w-[80%] px-3 py-2 rounded-2xl rounded-br-sm text-[13px]" style={{ background: T.primary, color: '#fff' }}>
                          {m.text}
                        </div>
                      </div>
                    ) : (
                      <div key={m.id} className="mb-3.5">
                        <div className="max-w-[92%] px-3 py-2.5 rounded-2xl rounded-bl-sm text-[13px] leading-relaxed" style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.text2 }}>
                          {m.reply!.text.map((t, i) => (
                            <div key={i} className={i > 0 ? 'mt-2' : ''}><Rich text={t} /></div>
                          ))}
                        </div>
                        {m.reply!.insights && (
                          <div className="flex flex-col gap-2 mt-2">
                            {m.reply!.insights.map(i => <InsightCard key={i.id} insight={i} onAction={runAction} />)}
                          </div>
                        )}
                        {m.reply!.recommendations && (
                          <div className="mt-2"><RecommendationList recs={m.reply!.recommendations} onAction={runAction} /></div>
                        )}
                        {m.reply!.action && (
                          <button onClick={() => runAction(m.reply!.action!)} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all hover:brightness-95" style={{ background: T.primary, color: '#fff' }}>
                            {m.reply!.actionLabel} <ChevronRight size={14} />
                          </button>
                        )}
                        {m.reply!.followups && (
                          <div className="flex flex-wrap gap-1.5 mt-2.5">
                            {m.reply!.followups.map(f => <Chip key={f} label={f} onClick={() => send(f)} />)}
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {thinking && (
                    <div className="flex items-center gap-2 text-[12px] mb-2" style={{ color: T.text3 }}>
                      <span className="flex gap-1">
                        {[0, 1, 2].map(i => (
                          <motion.span key={i} className="w-1.5 h-1.5 rounded-full" style={{ background: T.text3 }}
                            animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                        ))}
                      </span>
                      {PERSONA.name} is checking the network…
                    </div>
                  )}

                  {/* Suggested prompts when idle */}
                  {messages.length === 0 && !thinking && (
                    <>
                      <SectionLabel icon={Sparkles}>Ask me</SectionLabel>
                      <div className="flex flex-wrap gap-1.5">
                        {collectPrompts(ctx, live).map(p => <Chip key={p} label={p} onClick={() => send(p)} />)}
                      </div>
                    </>
                  )}
                </div>

                {/* Composer */}
                <div className="flex items-center gap-2 px-3 py-2.5" style={{ borderTop: `1px solid ${T.border}`, background: T.surface }}>
                  <input
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') send(draft); }}
                    placeholder={`Ask ${PERSONA.name} about the network…`}
                    aria-label={`Ask ${PERSONA.name} about the network`}
                    className="flex-1 text-[13px] px-3 py-2 rounded-xl outline-none"
                    style={{ background: T.surfaceAlt, border: `1px solid ${T.border}`, color: T.text1 }}
                  />
                  <button
                    onClick={() => send(draft)}
                    disabled={!draft.trim()}
                    className="p-2 rounded-xl transition-all disabled:opacity-40"
                    style={{ background: T.primary }}
                    title="Send"
                  >
                    <Send size={16} color="#fff" />
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Proactive peek / speech bubble ── */}
      <AnimatePresence>
        {peek && !open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="absolute bottom-16 right-0 rounded-2xl rounded-br-sm"
            style={{ width: 272, maxWidth: 'calc(100vw - 40px)', background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}
          >
            {peek.kind === 'notify' ? (
              /* Emotive notification — Exi's face + a line, auto-dismissing (Step 14) */
              <div className="relative">
                <button onClick={openFromPeek} className="flex items-center gap-2.5 px-3 py-2.5 text-left w-full">
                  <div className="shrink-0 rounded-full" style={{ background: `${peek.accent}14` }}>
                    <AssistantAvatar size={34} emotion={peek.emotion} animated={false} />
                  </div>
                  <div className="min-w-0 pr-4">
                    <div className="text-[10px] font-semibold uppercase tracking-wide mb-0.5" style={{ color: peek.accent }}>{PERSONA.name}</div>
                    <div className="text-[13px] leading-snug" style={{ color: T.text1 }}>{peek.text}</div>
                  </div>
                </button>
                <button onClick={() => setPeek(null)} className="absolute top-1.5 right-1.5 p-1 rounded-lg hover:bg-black/5 transition-colors" title="Dismiss">
                  <X size={13} style={{ color: T.text3 }} />
                </button>
              </div>
            ) : peek.kind === 'nudge' ? (
              /* Proactive speech bubble — text + optional action + dismiss */
              <div className="relative px-3.5 py-2.5">
                <button onClick={() => setPeek(null)} className="absolute top-1.5 right-1.5 p-1 rounded-lg hover:bg-black/5 transition-colors" title="Dismiss">
                  <X size={13} style={{ color: T.text3 }} />
                </button>
                <div className="flex items-center gap-1.5 mb-1 pr-5">
                  <span className="w-2 h-2 rounded-full" style={{ background: peek.nudge.accent }} />
                  <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: peek.nudge.accent }}>{PERSONA.name}</span>
                </div>
                <button onClick={openFromPeek} className="text-left text-[13px] leading-snug" style={{ color: T.text1 }}>{peek.nudge.text}</button>
                {peek.nudge.action && (
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => { runAction(peek.nudge.action!); setPeek(null); }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium transition-all hover:brightness-95"
                      style={{ background: `${peek.nudge.accent}1F`, color: peek.nudge.accent }}
                    >
                      {peek.nudge.actionLabel} <ChevronRight size={12} />
                    </button>
                    <button onClick={() => setPeek(null)} className="px-1.5 py-1 text-[11.5px]" style={{ color: T.text3 }}>Not now</button>
                  </div>
                )}
              </div>
            ) : (
              /* Condition / context nudge — tap to open */
              <button onClick={openFromPeek} className="text-left w-full rounded-2xl rounded-br-sm px-3.5 py-2.5">
                {(() => {
                  const accent = peek.kind === 'insight' ? SEV[peek.insight.severity].color : peek.accent;
                  const eyebrow = peek.kind === 'insight'
                    ? (peek.insight.severity === 'critical' ? 'Needs attention' : 'Heads up')
                    : peek.scope;
                  const title = peek.kind === 'insight' ? peek.insight.title : peek.title;
                  const sub = peek.kind === 'insight' ? `Tap to see what ${PERSONA.name} found →` : peek.sub;
                  return (
                    <>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full" style={{ background: accent }} />
                        <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: accent }}>{eyebrow}</span>
                      </div>
                      <div className="text-[13px] font-semibold mb-0.5" style={{ color: T.text1 }}>{title}</div>
                      <div className="text-[12px]" style={{ color: T.text2 }}>{sub}</div>
                    </>
                  );
                })()}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── The mascot FAB ── */}
      <motion.button
        ref={fabRef}
        onClick={() => { setOpen(o => !o); setPeek(null); setPeekDismissed(true); setPointer(null); }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 400, damping: 26 }}
        className="relative flex items-center justify-center rounded-full"
        style={{ width: 60, height: 60, background: T.surface, border: `1px solid ${T.borderStrong}`, boxShadow: T.shadowLg }}
        title={`${PERSONA.name} — ${PERSONA.role}`}
        aria-label={open ? `Collapse ${PERSONA.name}` : `Open ${PERSONA.name}, ${PERSONA.role}${live.attentionCount > 0 ? ` — ${live.attentionCount} conditions need attention` : ''}`}
        aria-expanded={open}
      >
        {/* gentle live pulse when there are conditions */}
        {!open && live.attentionCount > 0 && (
          <motion.span
            className="absolute inset-0 rounded-full"
            style={{ border: `2px solid ${SEV[live.band === 'critical' ? 'critical' : 'warning'].color}` }}
            animate={{ opacity: [0.55, 0, 0.55], scale: [1, 1.14, 1] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
        <motion.div
          style={{ display: 'flex' }}   // removes the inline-baseline gap so the orb sits truly centred
          animate={
            reduceMotion ? undefined
            : shake ? { x: [0, -3, 3, -2, 2, 0] }
            : pointer ? (pointer.gesture === 'wave' ? { rotate: [0, -11, 7, -9, 0], y: -3 } : { rotate: -10, y: -4 })
            : talking ? { y: [0, -2.5, 0, -2.5, 0] }
            : { y: [0, -2.5, 0] }
          }
          transition={
            shake ? { duration: 0.55, ease: 'easeInOut' }
            : pointer ? (pointer.gesture === 'wave'
                ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 190, damping: 18 })   // settles softly toward the target
            : talking ? { duration: 0.9, ease: 'easeInOut' }
            : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          <AssistantAvatar size={54} emotion={emotion} />
        </motion.div>
        {/* attention badge */}
        {!open && live.attentionCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 flex items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ background: live.band === 'critical' ? T.red : T.amber, border: `2px solid ${T.surface}` }}
          >
            {live.attentionCount}
          </span>
        )}
      </motion.button>
      </div>
    </MotionConfig>
  );
}
