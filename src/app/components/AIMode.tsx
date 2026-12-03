import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft, Sparkles, Mic, ArrowUp, Map as MapIcon,
  Lightbulb, Database, CornerDownLeft,
} from 'lucide-react';
import { T } from '../theme';
import { AITurn, InsightCard, Suggestion, CardTone, ONBOARDING } from '../aiConversation';

const TONE: Record<CardTone, { color: string; soft: string }> = {
  good: { color: T.green, soft: T.greenSoft },
  warn: { color: T.amber, soft: T.amberSoft },
  bad: { color: T.red, soft: T.redSoft },
  neutral: { color: T.primary, soft: T.primarySoft },
};

const AI_GRADIENT = `linear-gradient(135deg, ${T.purple} 0%, #6366F1 50%, ${T.cyan} 100%)`;

interface AIModeProps {
  conversation: AITurn[];
  loading: boolean;
  seedInput?: string;
  onSend: (q: string) => void;
  onClose: () => void;       // Back to Map — keeps applied filters
  onViewMap: () => void;     // exit to the live, filtered map
}

export function AIMode({ conversation, loading, seedInput, onSend, onClose, onViewMap }: AIModeProps) {
  const [input, setInput] = useState(seedInput ?? '');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Keep the latest turn in view and the composer focused.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [conversation.length, loading]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const submit = () => {
    const q = input.trim();
    if (!q || loading) return;
    onSend(q);
    setInput('');
  };

  const empty = conversation.length === 0;

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      style={{ background: T.bg }}
    >
      {/* soft ambient wash so the takeover feels like a distinct space */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: `radial-gradient(1100px 520px at 50% -8%, rgba(139,92,246,0.10), transparent 60%),
                     radial-gradient(900px 480px at 90% 0%, rgba(22,181,197,0.08), transparent 55%)`,
      }} />

      {/* ── Top bar ─────────────────────────────────────── */}
      <div className="relative shrink-0 flex items-center gap-3 px-5" style={{ height: 64, borderBottom: `1px solid ${T.border}`, background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(10px)' }}>
        <button
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-full pl-2 pr-3.5 py-1.5 hover:bg-slate-100 transition-colors"
          style={{ border: `1px solid ${T.borderStrong}`, background: T.surface }}
        >
          <ArrowLeft size={15} style={{ color: T.text2 }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: T.text2 }}>Back to Map</span>
        </button>
        <div className="flex items-center gap-2 ml-1">
          <span className="flex items-center justify-center rounded-full" style={{ width: 26, height: 26, background: AI_GRADIENT, boxShadow: '0 2px 8px rgba(99,102,241,0.35)' }}>
            <Sparkles size={14} color="#fff" />
          </span>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.text1, letterSpacing: '-0.01em' }}>AI Network Search</span>
        </div>
        <span className="ml-auto hidden sm:inline" style={{ fontSize: 11.5, color: T.text3 }}>
          Network Operations Analyst · grounded in live network data
        </span>
      </div>

      {/* ── Conversation ────────────────────────────────── */}
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto custom-scrollbar">
        <div className="mx-auto w-full px-5 py-6" style={{ maxWidth: 760 }}>
          {empty ? (
            <EmptyState onPick={onSend} />
          ) : (
            <div className="flex flex-col gap-5">
              {conversation.map(turn => (
                <Turn key={turn.id} turn={turn} onPick={onSend} onViewMap={onViewMap} />
              ))}
            </div>
          )}
          {loading && <Thinking />}
        </div>
      </div>

      {/* ── Composer ────────────────────────────────────── */}
      <div className="relative shrink-0 px-5 pb-5 pt-2">
        <div className="mx-auto w-full" style={{ maxWidth: 760 }}>
          <div className="flex items-end gap-2 rounded-3xl pl-4 pr-2 py-2"
            style={{ background: T.surface, border: `1.5px solid ${T.borderStrong}`, boxShadow: T.shadowMd }}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
              placeholder="Ask anything about your network…"
              className="flex-1 bg-transparent outline-none resize-none py-1.5 max-h-32"
              style={{ fontSize: 14.5, color: T.text1, lineHeight: 1.5 }}
            />
            <button title="Voice input" className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors self-center">
              <Mic size={16} style={{ color: T.text3 }} />
            </button>
            <button
              onClick={submit}
              disabled={!input.trim() || loading}
              title="Send"
              className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-all self-center disabled:opacity-40"
              style={{ background: input.trim() && !loading ? T.primary : T.primarySoft }}
            >
              <ArrowUp size={17} style={{ color: input.trim() && !loading ? '#fff' : T.text3 }} />
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-2" style={{ fontSize: 11, color: T.text3 }}>
            <CornerDownLeft size={11} /> to send · Shift+Enter for a new line · AI responses are grounded in network data
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Empty / onboarding ────────────────────────────────────────────
function EmptyState({ onPick }: { onPick: (q: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
      className="flex flex-col items-center text-center pt-10">
      <span className="flex items-center justify-center rounded-2xl mb-4" style={{ width: 56, height: 56, background: AI_GRADIENT, boxShadow: '0 8px 24px rgba(99,102,241,0.35)' }}>
        <Sparkles size={28} color="#fff" />
      </span>
      <h2 style={{ fontSize: 24, fontWeight: 700, color: T.text1, letterSpacing: '-0.02em' }}>
        Ask anything about your network
      </h2>
      <p className="mt-2 mb-7" style={{ fontSize: 14, color: T.text2, maxWidth: 460, lineHeight: 1.55 }}>
        I'm your network operations analyst. Describe what you want to investigate in plain language —
        I'll find it, summarise it, and sync it to the map.
      </p>
      <div className="w-full grid sm:grid-cols-2 gap-2.5" style={{ maxWidth: 620 }}>
        {ONBOARDING.map(s => (
          <button key={s.query} onClick={() => onPick(s.query)}
            className="flex items-center gap-3 text-left rounded-2xl px-4 py-3.5 hover:-translate-y-0.5 transition-all"
            style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowCard }}>
            <span className="shrink-0 w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: T.primarySoft }}>
              <Lightbulb size={15} style={{ color: T.primary }} />
            </span>
            <span style={{ fontSize: 13.5, color: T.text1, fontWeight: 500, lineHeight: 1.35 }}>{s.label}</span>
          </button>
        ))}
      </div>
    </motion.div>
  );
}

// ── A single conversation turn ────────────────────────────────────
function Turn({ turn, onPick, onViewMap }: { turn: AITurn; onPick: (q: string) => void; onViewMap: () => void }) {
  if (turn.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}
        className="flex justify-end">
        <div className="rounded-3xl rounded-br-lg px-4 py-2.5" style={{ background: T.primary, color: '#fff', fontSize: 14, maxWidth: '80%', lineHeight: 1.45 }}>
          {turn.text}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
      className="flex gap-3">
      <span className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-0.5" style={{ background: AI_GRADIENT, boxShadow: '0 2px 8px rgba(99,102,241,0.3)' }}>
        <Sparkles size={15} color="#fff" />
      </span>
      <div className="flex-1 min-w-0">
        {/* executive summary */}
        <div style={{ fontSize: 14.5, color: T.text1, lineHeight: 1.6 }}>{turn.text}</div>

        {/* count pill */}
        {turn.mode === 'result' && turn.count != null && (
          <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 mt-2.5"
            style={{ background: T.primarySoft, fontSize: 12, color: T.text1 }}>
            <span style={{ fontWeight: 700 }}>{turn.count}</span> matching {turn.noun}
          </div>
        )}

        {/* supporting insight cards */}
        {turn.cards && turn.cards.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
            {turn.cards.map((c, i) => <Card key={i} card={c} />)}
          </div>
        )}

        {/* primary action */}
        {turn.canViewMap && (
          <button onClick={onViewMap}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 mt-3 hover:opacity-90 transition-opacity"
            style={{ background: T.primary, color: '#fff', fontSize: 13, fontWeight: 600 }}>
            <MapIcon size={15} /> View on Map
          </button>
        )}

        {/* clarification options */}
        {turn.clarify && turn.clarify.length > 0 && (
          <div className="flex flex-col gap-1.5 mt-3">
            {turn.clarify.map(c => (
              <button key={c.query} onClick={() => onPick(c.query)}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors"
                style={{ background: T.surface, border: `1px solid ${T.border}` }}>
                <Lightbulb size={14} style={{ color: T.amber, flexShrink: 0 }} />
                <span style={{ fontSize: 13.5, color: T.text1 }}>{c.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* follow-up prompt chips */}
        {turn.followUps && turn.followUps.length > 0 && (
          <Chips title="Suggested next steps" items={turn.followUps} onPick={onPick} />
        )}

        {/* citations */}
        {turn.citations && turn.citations.length > 0 && (
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-3.5 pt-3 border-t" style={{ borderColor: T.border }}>
            <span className="flex items-center gap-1.5" style={{ fontSize: 10.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <Database size={11} /> Based on
            </span>
            {turn.citations.map(src => (
              <span key={src} className="rounded-md px-2 py-0.5" style={{ fontSize: 11, color: T.text2, background: T.surfaceAlt, border: `1px solid ${T.border}` }}>{src}</span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Card({ card }: { card: InsightCard }) {
  const t = TONE[card.tone];
  return (
    <div className="rounded-2xl px-3.5 py-3" style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowCard }}>
      <div style={{ fontSize: 10.5, fontWeight: 600, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{card.label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span style={{ fontSize: 22, fontWeight: 700, color: t.color, letterSpacing: '-0.02em' }}>{card.value}</span>
      </div>
      {card.sub && <div className="truncate mt-0.5" style={{ fontSize: 11, color: T.text3 }}>{card.sub}</div>}
    </div>
  );
}

function Chips({ title, items, onPick }: { title: string; items: Suggestion[]; onPick: (q: string) => void }) {
  return (
    <div className="mt-3.5">
      <div style={{ fontSize: 10.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {items.map(s => (
          <button key={s.query} onClick={() => onPick(s.query)}
            className="rounded-full px-3 py-1.5 hover:bg-slate-100 transition-colors"
            style={{ background: T.surface, border: `1px solid ${T.borderStrong}`, color: T.text2, fontSize: 12.5, fontWeight: 500 }}>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex gap-3 mt-5">
      <span className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center" style={{ background: AI_GRADIENT }}>
        <Sparkles size={15} color="#fff" className="animate-pulse" />
      </span>
      <div className="flex items-center gap-1.5 rounded-2xl px-4 py-3" style={{ background: T.surface, border: `1px solid ${T.border}` }}>
        {[0, 1, 2].map(i => (
          <motion.span key={i} className="rounded-full" style={{ width: 7, height: 7, background: T.text3 }}
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
        ))}
        <span className="ml-1.5" style={{ fontSize: 12.5, color: T.text3 }}>Analysing your network…</span>
      </div>
    </div>
  );
}
