import { useState, useRef, useEffect } from 'react';
import {
  ChevronDown, X, User, Settings, LogOut, Bell,
  Sparkles, Loader2, CornerDownLeft, Lightbulb, ArrowRight,
  AlertTriangle, Activity, CheckCircle2, LayoutDashboard, Map as MapIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { searchLocations } from '../data/mapData';
import { ExaLogo } from './ExaLogo';
import { T } from '../theme';
import { AISearchState, AIChip, AIResult } from '../aiSearch';

// ── Notifications (demo data) ─────────────────────────────────────
type NotifSeverity = 'alert' | 'warning' | 'ok';
interface NotifItem { id: string; severity: NotifSeverity; title: string; detail: string; time: string; unread: boolean; }

const NOTIFICATIONS: NotifItem[] = [
  { id: 'n1', severity: 'alert',   title: '>70% utilised — London–Frankfurt', detail: 'Utilisation exceeded 90% on a backbone route.', time: '2m ago',  unread: true },
  { id: 'n2', severity: 'warning', title: 'Maintenance scheduled — ILA Dortmund',  detail: 'Planned window tonight 23:00–02:00 UTC.',     time: '18m ago', unread: true },
  { id: 'n3', severity: 'alert',   title: 'Site offline — Vienna Internet Exchange', detail: 'Connectivity lost; failover engaged.',      time: '1h ago',  unread: true },
  { id: 'n4', severity: 'warning', title: 'Utilisation rising — Berlin–Bangalore',  detail: 'Trending toward warning threshold (68%).',   time: '3h ago',  unread: false },
  { id: 'n5', severity: 'ok',      title: 'Build complete — San Francisco–Tokyo',   detail: 'New 200G path is now in service.',           time: '5h ago',  unread: false },
];

const NOTIF_META: Record<NotifSeverity, { color: string; soft: string; icon: typeof AlertTriangle }> = {
  alert:   { color: T.red,   soft: T.redSoft,   icon: AlertTriangle },
  warning: { color: T.amber, soft: T.amberSoft, icon: Activity },
  ok:      { color: T.green, soft: T.greenSoft, icon: CheckCircle2 },
};

const AI_GRADIENT = `linear-gradient(135deg, ${T.purple} 0%, #6366F1 50%, ${T.cyan} 100%)`;

type Page = 'dashboard' | 'map' | 'ask';

interface HeaderProps {
  onSearchNavigate?: (path: string[]) => void;
  onSignOut?: () => void;
  // ── Dashboard / Map navigation ──
  page: Page;
  onPageChange: (p: Page) => void;
  // ── Inline AI-enabled search (interprets NL → existing filters) ──
  ai: AISearchState;
  onAISearch: (query: string) => void;
  onAIChipRemove: (chip: AIChip) => void;
  onAIResultSelect: (r: AIResult) => void;
  onAIClear: () => void;
  onAIDismiss: () => void;
  onClearSearch: () => void;
  aiResultNoun: string;
  // ── AI Mode (full-page conversational workspace) ──
  aiModeOn: boolean;
  onToggleAIMode: (seed?: string) => void;
}

export function Header({
  onSearchNavigate, onSignOut,
  page, onPageChange,
  ai, onAISearch, onAIChipRemove, onAIResultSelect, onAIClear, onAIDismiss, onClearSearch,
  aiResultNoun, aiModeOn, onToggleAIMode,
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const unreadCount = NOTIFICATIONS.filter(n => n.unread).length;

  const searchResults = searchLocations(searchQuery);
  // The AI panel and the location-suggestions dropdown are mutually exclusive.
  const showLocations = showSearchResults && !ai.open && searchResults.length > 0;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSearchResults(false);
      setShowUserMenu(false);
      setShowNotifications(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const submitAI = () => {
    const q = searchQuery.trim();
    if (!q) return;
    setShowSearchResults(false);
    onAISearch(q);
  };

  const runRefinement = (q: string) => { setSearchQuery(q); onAISearch(q); };

  const clearSearch = () => {
    setSearchQuery('');
    setShowSearchResults(false);
    onClearSearch();
  };

  // Escalate to full AI Mode, seeding any text the user already typed.
  const enterAIMode = () => onToggleAIMode(searchQuery.trim() || undefined);

  return (
    <header
      className="w-full flex items-center shrink-0 relative z-40"
      style={{ background: T.surface, borderBottom: `1px solid ${T.border}`, height: 68, padding: '0 20px', gap: 0 }}
    >
      {/* Brand + primary navigation now live in the Sidebar. */}

      {/* ── Search (left) — AI-enabled natural-language bar ── */}
      <div ref={searchRef} className="relative w-full" style={{ maxWidth: 640 }}>
        <div
          className="flex items-center gap-2.5 rounded-full pl-2 pr-4"
          style={{
            height: 48,
            background: T.bg,
            border: `1.5px solid ${ai.open || showLocations ? T.primary : T.borderStrong}`,
            boxShadow: ai.open || showLocations ? `0 0 0 4px ${T.primarySoft}, ${T.shadowMd}` : T.shadowSm,
            transition: 'border-color .15s, box-shadow .15s',
          }}
        >
          {/* AI badge — gradient pill signalling the bar is AI-enabled */}
          <span
            className="flex items-center gap-1 rounded-full shrink-0 self-center"
            style={{
              padding: '6px 10px', background: AI_GRADIENT,
              color: '#fff', fontSize: 11.5, fontWeight: 700, letterSpacing: '0.03em',
              boxShadow: '0 2px 8px rgba(99,102,241,0.35)',
            }}
          >
            <Sparkles size={13} className={ai.loading ? 'animate-pulse' : undefined} />
            AI
          </span>
          <input
            type="text"
            placeholder="Search routes, sites… or ask in natural language"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setShowSearchResults(e.target.value.length >= 2);
              if (ai.open) onAIDismiss();
            }}
            onFocus={() => searchQuery.length >= 2 && !ai.open && setShowSearchResults(true)}
            onKeyDown={e => { if (e.key === 'Enter') submitAI(); }}
            className="flex-1 bg-transparent outline-none"
            style={{ fontSize: 14.5, color: T.text1 }}
          />
          {ai.loading ? (
            <Loader2 size={16} className="animate-spin shrink-0" style={{ color: T.primary }} />
          ) : searchQuery ? (
            <button onClick={clearSearch} title="Clear" className="shrink-0">
              <X size={15} style={{ color: T.text3 }} />
            </button>
          ) : (
            <kbd className="hidden md:flex items-center gap-1 rounded px-2 py-1 shrink-0"
              style={{ fontSize: 10.5, color: T.text2, background: T.surface, border: `1px solid ${T.border}` }}>
              <CornerDownLeft size={11} /> Ask
            </kbd>
          )}
        </div>

        {/* ── Location suggestions (keyword search) ── */}
        <AnimatePresence>
          {showLocations && (
            <motion.div
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}
              className="absolute top-full left-0 right-0 mt-2 rounded-2xl overflow-hidden z-50"
              style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}
            >
              {searchResults.map((result, i) => (
                <button key={i}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-50 transition-colors text-left"
                  onClick={() => { if (onSearchNavigate) onSearchNavigate(result.path); setShowSearchResults(false); setSearchQuery(''); }}>
                  <span className="rounded-full px-2 py-0.5 text-white shrink-0"
                    style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.04em',
                      background: result.type === 'Country' ? T.primary : result.type === 'State' ? T.purple : result.type === 'City' ? T.green : T.amber }}>
                    {result.type.toUpperCase()}
                  </span>
                  <div>
                    <div style={{ fontSize: 13, color: T.text1, fontWeight: 500 }}>{result.name}</div>
                    <div style={{ fontSize: 11, color: T.text3 }}>{result.path.join(' › ')}</div>
                  </div>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Inline AI assistant panel (chips · summary · refinements) ── */}
        <AnimatePresence>
          {ai.open && (
            <motion.div
              initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}
              className="absolute top-full left-0 right-0 mt-2 rounded-2xl z-50 overflow-hidden"
              style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}
            >
              <AIPanel
                ai={ai}
                resultNoun={aiResultNoun}
                onChipRemove={onAIChipRemove}
                onResultSelect={onAIResultSelect}
                onClear={onAIClear}
                onDismiss={onAIDismiss}
                onRefine={runRefinement}
                onEnterAIMode={enterAIMode}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── AI Mode toggle — one step up to the full conversational page ── */}
      <button
        onClick={enterAIMode}
        title="Open AI Mode — full conversational workspace"
        className="flex items-center gap-1.5 rounded-full shrink-0 ml-3 self-center transition-all hover:-translate-y-px"
        style={{
          padding: '9px 14px', height: 40,
          background: aiModeOn ? T.primary : AI_GRADIENT,
          color: '#fff', fontSize: 12.5, fontWeight: 700, letterSpacing: '0.01em',
          boxShadow: '0 4px 14px rgba(99,102,241,0.32)',
        }}
      >
        <Sparkles size={14} />
        AI Mode
        <ArrowRight size={13} className="opacity-80" />
      </button>

      <div className="flex-1" />

      {/* ── Notifications ────────────────────────────── */}
      <div className="relative shrink-0 mr-2">
        <button
          onClick={e => { e.stopPropagation(); setShowNotifications(v => !v); setShowUserMenu(false); }}
          className="relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-slate-50 transition-colors"
          style={{ border: `1.5px solid ${showNotifications ? T.primary : T.borderStrong}` }}
        >
          <Bell size={16} style={{ color: showNotifications ? T.primary : T.text2 }} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 rounded-full flex items-center justify-center text-white"
              style={{ background: T.red, fontSize: 9, fontWeight: 700, minWidth: 16, height: 16, padding: '0 3px', border: `2px solid ${T.surface}` }}>
              {unreadCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {showNotifications && (
            <motion.div
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}
              className="absolute top-full right-0 mt-2 rounded-2xl overflow-hidden z-50"
              style={{ width: 360, background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}
              onClick={e => e.stopPropagation()}
            >
              {/* header */}
              <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: T.border }}>
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 13, fontWeight: 700, color: T.text1 }}>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full px-1.5 text-white" style={{ background: T.red, fontSize: 10, fontWeight: 700 }}>{unreadCount} new</span>
                  )}
                </div>
                <button className="hover:underline" style={{ fontSize: 11.5, color: T.text2, fontWeight: 600 }}>Mark all read</button>
              </div>

              {/* list */}
              <div className="max-h-80 overflow-y-auto custom-scrollbar">
                {NOTIFICATIONS.map(n => {
                  const m = NOTIF_META[n.severity];
                  const Icon = m.icon;
                  return (
                    <button key={n.id}
                      className="w-full flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b last:border-b-0"
                      style={{ borderColor: T.border, background: n.unread ? T.surfaceAlt : T.surface }}>
                      <span className="shrink-0 rounded-lg flex items-center justify-center mt-0.5" style={{ width: 30, height: 30, background: m.soft }}>
                        <Icon size={15} style={{ color: m.color }} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: T.text1, lineHeight: 1.3 }}>{n.title}</div>
                        <div className="truncate" style={{ fontSize: 11.5, color: T.text3, marginTop: 1 }}>{n.detail}</div>
                        <div style={{ fontSize: 10.5, color: T.text3, marginTop: 3 }}>{n.time}</div>
                      </div>
                      {n.unread && <span className="shrink-0 rounded-full mt-1.5" style={{ width: 7, height: 7, background: T.primary }} />}
                    </button>
                  );
                })}
              </div>

              {/* footer */}
              <button className="w-full text-center py-2.5 hover:bg-slate-50 transition-colors border-t"
                style={{ borderColor: T.border, fontSize: 12.5, fontWeight: 600, color: T.primary }}>
                View all notifications
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── User avatar ──────────────────────────────── */}
      <div className="relative shrink-0">
        <button
          onClick={e => { e.stopPropagation(); setShowUserMenu(!showUserMenu); setShowNotifications(false); }}
          className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-slate-50 transition-colors"
        >
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold"
            style={{ background: `linear-gradient(135deg, #2A2D36, ${T.ink})`, fontSize: 12 }}
          >
            AJ
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <div style={{ fontSize: 12.5, fontWeight: 600, color: T.text1 }}>Alex Johnson</div>
            <div style={{ fontSize: 10.5, color: T.text3 }}>Network Admin</div>
          </div>
          <ChevronDown size={12} style={{ color: T.text3 }} />
        </button>

        <AnimatePresence>
          {showUserMenu && (
            <motion.div
              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}
              className="absolute top-full right-0 mt-2 rounded-2xl overflow-hidden z-50 w-48"
              style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}
              onClick={e => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b" style={{ borderColor: T.border }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.text1 }}>Alex Johnson</div>
                <div style={{ fontSize: 11, color: T.text3 }}>alex@exa.com</div>
              </div>
              {[{ icon: User, label: 'Profile' }, { icon: Settings, label: 'Settings' }].map(({ icon: Icon, label }) => (
                <button key={label} className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left">
                  <Icon size={14} style={{ color: T.text3 }} />
                  <span style={{ fontSize: 13, color: T.text1 }}>{label}</span>
                </button>
              ))}
              <div className="border-t" style={{ borderColor: T.border }}>
                <button onClick={() => { setShowUserMenu(false); onSignOut?.(); }} className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-red-50 transition-colors text-left">
                  <LogOut size={14} style={{ color: T.red }} />
                  <span style={{ fontSize: 13, color: T.red }}>Sign out</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────
//  Inline AI assistant panel — anchored beneath the search box. Purely
//  a view over AISearchState; all mutations go back through callbacks.
// ─────────────────────────────────────────────────────────────────
const EXAMPLES = [
  'Show routes above 80% utilisation',
  'Find available fibre near Chennai',
  'Display congested ducts',
  'Routes requiring immediate attention',
];

function AIChipPill({ label, onRemove }: { label: string; onRemove?: () => void }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 shrink-0"
      style={{ background: T.primarySoft, color: T.primaryDark, fontSize: 11.5, fontWeight: 600 }}>
      {label}
      {onRemove && (
        <button onClick={onRemove} className="rounded-full hover:bg-black/10 transition-colors" title="Remove filter">
          <X size={11} />
        </button>
      )}
    </span>
  );
}

function SuggestPill({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="rounded-full px-2.5 py-1 shrink-0 hover:bg-slate-100 transition-colors"
      style={{ border: `1px solid ${T.border}`, background: T.surface, color: T.text2, fontSize: 11.5, fontWeight: 500 }}>
      {label}
    </button>
  );
}

const RESULT_BADGE: Record<AIResult['kind'], string> = {
  route: T.green, site: T.primary, country: T.primary, duct: T.amber,
};

function AIPanel({
  ai, resultNoun, onChipRemove, onResultSelect, onClear, onDismiss, onRefine, onEnterAIMode,
}: {
  ai: AISearchState;
  resultNoun: string;
  onChipRemove: (chip: AIChip) => void;
  onResultSelect: (r: AIResult) => void;
  onClear: () => void;
  onDismiss: () => void;
  onRefine: (q: string) => void;
  onEnterAIMode: () => void;
}) {
  const MAX_RESULTS = 6;
  // The result list is built with the same predicates as the map/count, so its
  // length is the authoritative match count (and works for A→B route queries).
  const resultCount = ai.results.length;
  const handleSuggestion = (text: string) => {
    if (/clear/i.test(text)) return onClear();
    if (/utilisation|utilization|capacity/i.test(text)) {
      const c = ai.chips.find(c => c.dim.type === 'capacity'); if (c) return onChipRemove(c);
    }
    if (/area|region|expand/i.test(text)) {
      const c = ai.chips.find(c => c.dim.type === 'continent'); if (c) return onChipRemove(c);
    }
    onClear();
  };

  return (
    <div>
      {/* header */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2 border-b" style={{ borderColor: T.border }}>
        <Sparkles size={14} style={{ color: T.primary }} />
        <span style={{ fontSize: 12, fontWeight: 700, color: T.text1, letterSpacing: '0.01em' }}>
          {ai.loading ? 'Interpreting your request…'
            : ai.mode === 'clarify' ? 'Did you mean…'
            : ai.mode === 'empty' ? 'AI Search'
            : 'AI understood your request as'}
        </span>
        <button onClick={onDismiss} className="ml-auto rounded-full p-0.5 hover:bg-slate-100 transition-colors" title="Dismiss">
          <X size={13} style={{ color: T.text3 }} />
        </button>
      </div>

      {/* loading */}
      {ai.loading && (
        <div className="px-4 py-4 flex flex-col gap-2">
          {[0, 1].map(i => (
            <div key={i} className="rounded-full" style={{ height: 10, width: i ? '55%' : '80%', background: T.bg }} />
          ))}
        </div>
      )}

      {/* clarify (ambiguous) */}
      {!ai.loading && ai.mode === 'clarify' && (
        <div className="py-1.5">
          <div className="px-4 pt-1 pb-1" style={{ fontSize: 11, color: T.text3 }}>
            “{ai.query}” could mean a few things:
          </div>
          {ai.clarify.map((c, i) => (
            <button key={i} onClick={() => onRefine(c.query)}
              className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 transition-colors text-left">
              <Lightbulb size={13} style={{ color: T.amber, flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: T.text1 }}>{c.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* empty (not understood) */}
      {!ai.loading && ai.mode === 'empty' && (
        <div className="px-4 py-3">
          <div style={{ fontSize: 12.5, color: T.text2, lineHeight: 1.5 }}>
            I couldn’t translate that into filters. Try describing what you want to see — for example:
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {EXAMPLES.map(ex => <SuggestPill key={ex} label={ex} onClick={() => onRefine(ex)} />)}
          </div>
        </div>
      )}

      {/* resolved result */}
      {!ai.loading && ai.mode === 'result' && (
        <div className="px-4 py-3">
          {/* interpretation summary */}
          <div className="flex flex-col gap-1">
            {ai.summary.map((s, i) => (
              <div key={i} className="flex items-baseline gap-1.5" style={{ fontSize: 12.5 }}>
                <span style={{ color: T.text3, minWidth: 78 }}>{s.label}</span>
                <span style={{ color: T.text1, fontWeight: 600 }}>{s.value}</span>
              </div>
            ))}
          </div>

          {/* count / no-results */}
          {resultCount > 0 ? (
            <div className="mt-2.5 rounded-lg px-3 py-2" style={{ background: T.primarySoft, fontSize: 12.5, color: T.text1 }}>
              Showing <span style={{ fontWeight: 700 }}>{resultCount}</span> matching {resultNoun}.
            </div>
          ) : (
            <div className="mt-2.5 rounded-lg px-3 py-2.5" style={{ background: T.redSoft }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: T.text1 }}>No matching {resultNoun} found.</div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {ai.noResultSuggestions.map(s => <SuggestPill key={s} label={s} onClick={() => handleSuggestion(s)} />)}
              </div>
            </div>
          )}

          {/* Tappable results — jump straight to a match */}
          {resultCount > 0 && ai.results.length > 0 && (
            <div className="mt-3">
              <span style={{ fontSize: 10, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Results
              </span>
              <div className="mt-1.5 flex flex-col gap-1 max-h-56 overflow-y-auto custom-scrollbar">
                {ai.results.slice(0, MAX_RESULTS).map(r => (
                  <button key={`${r.kind}-${r.id}`} onClick={() => onResultSelect(r)}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-slate-50 transition-colors text-left"
                    style={{ border: `1px solid ${T.border}` }}>
                    <span className="rounded-full px-2 py-0.5 text-white shrink-0"
                      style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.04em', background: RESULT_BADGE[r.kind] }}>
                      {r.kind.toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate" style={{ fontSize: 12.5, fontWeight: 600, color: T.text1 }}>{r.title}</div>
                      <div className="truncate" style={{ fontSize: 11, color: T.text3 }}>{r.sub}</div>
                    </div>
                  </button>
                ))}
              </div>
              {ai.results.length > MAX_RESULTS && (
                <div className="mt-1" style={{ fontSize: 11, color: T.text3 }}>
                  +{ai.results.length - MAX_RESULTS} more shown on the map
                </div>
              )}
            </div>
          )}

          {/* AI-applied filter chips */}
          {ai.chips.length > 0 && (
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span style={{ fontSize: 10, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  AI-applied filters
                </span>
                <button onClick={onClear} style={{ fontSize: 11, color: T.text2, fontWeight: 600 }}
                  className="hover:underline">Clear AI filters</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ai.chips.map(c => <AIChipPill key={c.key} label={c.label} onRemove={() => onChipRemove(c)} />)}
              </div>
            </div>
          )}

          {/* refinement suggestions */}
          {resultCount > 0 && ai.refinements.length > 0 && (
            <div className="mt-3 pt-3 border-t" style={{ borderColor: T.border }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Refine
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {ai.refinements.map(r => <SuggestPill key={r.label} label={r.label} onClick={() => onRefine(r.query)} />)}
              </div>
            </div>
          )}

          {/* escalate to the full conversational workspace */}
          <button onClick={onEnterAIMode}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 mt-3 hover:opacity-95 transition-opacity"
            style={{ background: AI_GRADIENT, color: '#fff', fontSize: 12.5, fontWeight: 700, boxShadow: '0 4px 14px rgba(99,102,241,0.32)' }}>
            <Sparkles size={13} /> Continue in AI Mode <ArrowRight size={13} className="opacity-80" />
          </button>
        </div>
      )}
    </div>
  );
}
