import { useEffect, useRef, useState } from 'react';
import { Send, ArrowUpRight } from 'lucide-react';
import { T } from '../theme';
import { AssistantAvatar } from '../Mascot/MascotAnimator';
import { AppContext, AssistantAction, SelectionData, AssistantReply, greeting } from '../Mascot/MascotAI';
import { NetworkHealth } from '../Mascot/MascotHealth';
import { resolveAnswer, collectPrompts } from '../Mascot/MascotCapabilities';
import { Rich, RecommendationList, InsightCard, Chip } from '../Mascot/MascotChat';

interface Msg { id: string; role: 'user' | 'ai'; text?: string; reply?: AssistantReply; }

/** A dedicated full-page conversation with Exi (reuses the mascot's brain). */
export function AskExi({ ctx, health, selection, onAction }: {
  ctx: AppContext;
  health: NetworkHealth;
  selection: SelectionData;
  onAction: (a: AssistantAction) => void;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, thinking]);

  const send = (t: string) => {
    const q = t.trim(); if (!q) return;
    const id = `${Date.now()}`;
    setMessages(p => [...p, { id: `u-${id}`, role: 'user', text: q }]);
    setDraft(''); setThinking(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const reply = resolveAnswer(q, ctx, health, selection);
      setMessages(p => [...p, { id: `a-${id}`, role: 'ai', reply }]);
      setThinking(false);
    }, 500);
  };

  return (
    <div className="w-full h-full rounded-2xl overflow-hidden flex flex-col" style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowMd }}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-3.5 shrink-0" style={{ borderBottom: `1px solid ${T.border}` }}>
        <AssistantAvatar size={38} emotion="happy" />
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: T.text1 }}>Ask Exi</div>
          <div style={{ fontSize: 12, color: T.text2 }}>Your infrastructure copilot — ask anything about the network.</div>
        </div>
      </div>

      {/* Thread */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar" style={{ background: T.surfaceAlt }}>
        <div className="mx-auto w-full px-5 py-6" style={{ maxWidth: 760 }}>
          {messages.length === 0 ? (
            <div>
              <div className="text-[15px] leading-relaxed mb-6" style={{ color: T.text2 }}>
                <Rich text={greeting(ctx, health)} />
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: T.text3, marginBottom: 10 }}>Try asking</div>
              <div className="flex flex-wrap gap-2">
                {collectPrompts(ctx, health).map(p => <Chip key={p} label={p} onClick={() => send(p)} />)}
              </div>
            </div>
          ) : messages.map(m => m.role === 'user' ? (
            <div key={m.id} className="flex justify-end mb-4">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-br-md text-[14px] max-w-[80%]" style={{ background: T.primary, color: '#fff' }}>{m.text}</div>
            </div>
          ) : (
            <div key={m.id} className="flex gap-3 mb-5">
              <div className="shrink-0 mt-0.5"><AssistantAvatar size={30} emotion="neutral" animated={false} /></div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] leading-relaxed" style={{ color: T.text1 }}>
                  {m.reply!.text.map((t, i) => <div key={i} className={i ? 'mt-2' : ''}><Rich text={t} /></div>)}
                </div>
                {m.reply!.insights && <div className="flex flex-col gap-2 mt-3">{m.reply!.insights.map(i => <InsightCard key={i.id} insight={i} onAction={onAction} />)}</div>}
                {m.reply!.recommendations && <div className="mt-3"><RecommendationList recs={m.reply!.recommendations} onAction={onAction} /></div>}
                {m.reply!.action && (
                  <button onClick={() => onAction(m.reply!.action!)} className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-white transition-all hover:brightness-95" style={{ background: T.primary }}>
                    {m.reply!.actionLabel} <ArrowUpRight size={14} />
                  </button>
                )}
                {m.reply!.followups && <div className="flex flex-wrap gap-2 mt-3">{m.reply!.followups.map(f => <Chip key={f} label={f} onClick={() => send(f)} />)}</div>}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex gap-3 mb-5">
              <div className="shrink-0"><AssistantAvatar size={30} emotion="thinking" /></div>
              <div className="text-[13px] pt-1.5" style={{ color: T.text3 }}>Exi is thinking…</div>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 px-5 py-3.5" style={{ borderTop: `1px solid ${T.border}`, background: T.surface }}>
        <div className="mx-auto flex items-center gap-2.5" style={{ maxWidth: 760 }}>
          <input
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') send(draft); }}
            placeholder="Ask Exi about the network…"
            aria-label="Ask Exi about the network"
            className="flex-1 text-[14px] px-4 py-3 rounded-xl outline-none"
            style={{ background: T.surfaceAlt, border: `1px solid ${T.border}`, color: T.text1 }}
          />
          <button onClick={() => send(draft)} disabled={!draft.trim()} className="p-3 rounded-xl transition-all disabled:opacity-40" style={{ background: T.primary }} title="Send" aria-label="Send">
            <Send size={17} color="#fff" />
          </button>
        </div>
      </div>
    </div>
  );
}
