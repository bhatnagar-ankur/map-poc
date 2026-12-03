import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SlidersHorizontal, ChevronDown, X, Layers as LayersIcon,
  Map as MapIcon, List, Globe, Radio, Network, Check,
} from 'lucide-react';
import { T } from '../theme';
import { MapViewType } from '../types';
import {
  QuickFilters, AdvancedFilters, CapacityBand, FilterItem,
  advancedActiveCount,
} from '../filters';
import { countries, departments } from '../data/mapData';

export type LayerKey = 'sites' | 'routes' | 'ducts';
export type ViewMode = 'map' | 'list';

interface FilterBarProps {
  focus: MapViewType;
  quick: QuickFilters;
  onQuickChange: (q: QuickFilters) => void;
  advanced: AdvancedFilters;
  onAdvancedChange: (a: AdvancedFilters) => void;
  layers: Record<LayerKey, boolean>;
  onLayersChange: (l: Record<LayerKey, boolean>) => void;
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  selectedDepartment: string;
  onDepartmentChange: (id: string) => void;
  resultCount: number;
  totalCount: number;
  resultNoun: string;
}

const CAP_CHIPS: { id: CapacityBand; label: string; color: string }[] = [
  { id: 'all',    label: 'All Utilisation', color: T.text2 },
  { id: 'high',   label: '> 70%',   color: T.red   },
  { id: 'medium', label: '30–70%',  color: T.amber },
  { id: 'low',    label: '< 30%',   color: T.green },
];

const LAYER_META: { id: LayerKey; label: string; icon: typeof Radio; color: string }[] = [
  { id: 'sites',  label: 'Sites / PoPs',  icon: Radio,   color: T.primary },
  { id: 'routes', label: 'Routes',        icon: MapIcon, color: T.green   },
  { id: 'ducts',  label: 'Ducts / Cables', icon: Network, color: T.amber  },
];

function Pop({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="absolute top-full right-0 mt-2 z-50 rounded-2xl overflow-hidden"
          style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg, minWidth: 240 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FilterBar({
  focus, quick, onQuickChange, advanced, onAdvancedChange,
  layers, onLayersChange, view, onViewChange,
  selectedDepartment, onDepartmentChange,
  resultCount, totalCount, resultNoun,
}: FilterBarProps) {
  const [openMenu, setOpenMenu] = useState<'geo' | 'status' | 'layers' | 'advanced' | 'dept' | null>(null);
  const activeDept = departments.find(d => d.id === selectedDepartment) || departments[0];
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const continents = Array.from(new Set(countries.map(c => c.continent))).sort();
  const advCount = advancedActiveCount(advanced);

  const toggleAdv = (group: keyof AdvancedFilters, id: string) => {
    onAdvancedChange({
      ...advanced,
      [group]: advanced[group].map(i => (i.id === id ? { ...i, checked: !i.checked } : i)),
    });
  };
  const resetAdvGroup = (group: keyof AdvancedFilters, val: boolean) => {
    onAdvancedChange({ ...advanced, [group]: advanced[group].map(i => ({ ...i, checked: val })) });
  };

  // ── Active filter chips (system-state transparency) ──────────────
  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (quick.capacity !== 'all')
    activeChips.push({ key: 'cap', label: `Capacity: ${CAP_CHIPS.find(c => c.id === quick.capacity)?.label}`, clear: () => onQuickChange({ ...quick, capacity: 'all' }) });
  if (quick.continent !== 'all')
    activeChips.push({ key: 'geo', label: `Region: ${quick.continent}`, clear: () => onQuickChange({ ...quick, continent: 'all' }) });
  if (quick.status !== 'all')
    activeChips.push({ key: 'st', label: `Status: ${quick.status}`, clear: () => onQuickChange({ ...quick, status: 'all' }) });
  if (advCount > 0)
    activeChips.push({ key: 'adv', label: `${advCount} advanced`, clear: () => onAdvancedChange(structuredClone({ ...advanced, networks: advanced.networks.map(i => ({ ...i, checked: true })), popTypes: advanced.popTypes.map(i => ({ ...i, checked: true })), services: advanced.services.map(i => ({ ...i, checked: true })) })) });

  const clearAll = () => {
    onQuickChange({ capacity: 'all', continent: 'all', status: 'all' });
    onAdvancedChange({
      networks: advanced.networks.map(i => ({ ...i, checked: true })),
      popTypes: advanced.popTypes.map(i => ({ ...i, checked: true })),
      services: advanced.services.map(i => ({ ...i, checked: true })),
    });
  };

  const chipBtn = (active: boolean): React.CSSProperties => ({
    background: active ? T.primary : T.surface,
    color: active ? '#fff' : T.text2,
    border: `1.5px solid ${active ? T.primary : T.border}`,
    boxShadow: T.shadowSm,
    fontSize: 12.5, fontWeight: active ? 600 : 500,
  });

  return (
    <div ref={barRef} className="w-full flex items-center gap-2 shrink-0 relative z-[25]" style={{ padding: '10px 20px', background: T.bg }}>
      {/* ── Capacity quick chips (segmented) ─────────────── */}
      <div className="flex items-center rounded-full p-0.5" style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowSm }}>
        {CAP_CHIPS.map(c => {
          const active = quick.capacity === c.id;
          return (
            <button key={c.id}
              onClick={() => onQuickChange({ ...quick, capacity: c.id })}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-all"
              style={{ background: active ? (c.id === 'all' ? T.text1 : c.color) : 'transparent', color: active ? '#fff' : T.text2, fontSize: 12, fontWeight: active ? 600 : 500 }}>
              {c.id !== 'all' && <span className="w-1.5 h-1.5 rounded-full" style={{ background: active ? '#fff' : c.color }} />}
              {c.label}
            </button>
          );
        })}
      </div>

      {/* ── Geography dropdown ───────────────────────────── */}
      <div className="relative">
        <button onClick={() => setOpenMenu(openMenu === 'geo' ? null : 'geo')}
          className="flex items-center gap-2 rounded-full px-3.5 py-2 transition-all"
          style={chipBtn(quick.continent !== 'all')}>
          <Globe size={13} />
          {quick.continent === 'all' ? 'Region' : quick.continent}
          <ChevronDown size={12} style={{ transform: openMenu === 'geo' ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
        <Pop open={openMenu === 'geo'}>
          <div className="py-1.5" style={{ minWidth: 200 }}>
            {['all', ...continents].map(cont => (
              <button key={cont}
                onClick={() => { onQuickChange({ ...quick, continent: cont }); setOpenMenu(null); }}
                className="w-full flex items-center justify-between px-4 py-2 hover:bg-slate-50 transition-colors text-left">
                <span style={{ fontSize: 13, color: quick.continent === cont ? T.primary : T.text1, fontWeight: quick.continent === cont ? 600 : 400 }}>
                  {cont === 'all' ? 'All regions' : cont}
                </span>
                {quick.continent === cont && <Check size={14} style={{ color: T.primary }} />}
              </button>
            ))}
          </div>
        </Pop>
      </div>

      {/* ── Advanced filters ─────────────────────────────── */}
      <div className="relative">
        <button onClick={() => setOpenMenu(openMenu === 'advanced' ? null : 'advanced')}
          className="flex items-center gap-2 rounded-full px-3.5 py-2 transition-all"
          style={chipBtn(advCount > 0)}>
          <SlidersHorizontal size={13} />
          Advanced
          {advCount > 0 && (
            <span className="rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.25)', fontSize: 10, fontWeight: 700, minWidth: 18, height: 18, padding: '0 4px' }}>{advCount}</span>
          )}
          <ChevronDown size={12} style={{ transform: openMenu === 'advanced' ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
        <Pop open={openMenu === 'advanced'}>
          <div style={{ width: 280 }} className="max-h-[60vh] overflow-y-auto custom-scrollbar">
            {([
              { key: 'networks' as const, title: 'Network' },
              { key: 'popTypes' as const, title: 'POP Type' },
              { key: 'services' as const, title: 'Service' },
            ]).map(({ key, title }) => {
              const items = advanced[key] as FilterItem[];
              const allOn = items.every(i => i.checked);
              return (
                <div key={key} className="border-b last:border-b-0" style={{ borderColor: T.border }}>
                  <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
                    <span style={{ fontSize: 11, fontWeight: 700, color: T.text2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</span>
                    <button onClick={() => resetAdvGroup(key, !allOn)} style={{ fontSize: 11, color: T.primary, fontWeight: 600 }}>
                      {allOn ? 'Clear' : 'All'}
                    </button>
                  </div>
                  <div className="px-2 pb-2">
                    {items.map(item => (
                      <label key={item.id} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                        <div onClick={() => toggleAdv(key, item.id)} className="flex items-center justify-center rounded shrink-0"
                          style={{ width: 18, height: 18, background: item.checked ? T.primary : T.surface, border: `2px solid ${item.checked ? T.primary : '#CBD5E1'}`, transition: 'all .15s' }}>
                          {item.checked && <Check size={11} color="#fff" strokeWidth={3} />}
                        </div>
                        {item.color && <span className="rounded shrink-0" style={{ width: 14, height: 14, background: item.color }} />}
                        <span style={{ fontSize: 13, color: item.checked ? T.text1 : T.text3 }}>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Pop>
      </div>

      {/* ── Active chips + count ─────────────────────────── */}
      <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-x-auto px-1">
        {activeChips.map(chip => (
          <span key={chip.key} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 shrink-0"
            style={{ background: T.primarySoft, color: T.primaryDark, fontSize: 11.5, fontWeight: 600 }}>
            {chip.label}
            <button onClick={chip.clear} className="rounded-full hover:bg-blue-200/60 transition-colors"><X size={11} /></button>
          </span>
        ))}
        {activeChips.length > 0 && (
          <button onClick={clearAll} className="shrink-0 px-2 py-1 rounded-full hover:bg-slate-200/60 transition-colors" style={{ fontSize: 11.5, color: T.text2, fontWeight: 600 }}>
            Clear all
          </button>
        )}
      </div>

      {/* ── Live count ───────────────────────────────────── */}
      <div className="shrink-0 px-2" style={{ fontSize: 12, color: T.text2 }}>
        Showing <span style={{ color: T.text1, fontWeight: 700 }}>{resultCount}</span> of {totalCount} {resultNoun}
      </div>

      {/* ── Departments ──────────────────────────────────── */}
      <div className="relative shrink-0">
        <button onClick={() => setOpenMenu(openMenu === 'dept' ? null : 'dept')}
          className="flex items-center gap-2 rounded-full px-3.5 py-2 transition-all"
          style={chipBtn(selectedDepartment !== 'all')}>
          <span className="w-2 h-2 rounded-full" style={{ background: activeDept.color }} />
          {activeDept.name}
          <ChevronDown size={12} style={{ transform: openMenu === 'dept' ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
        <Pop open={openMenu === 'dept'}>
          <div className="py-1.5" style={{ minWidth: 200 }}>
            <div className="px-4 pb-1.5 pt-1" style={{ fontSize: 10, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Department</div>
            {departments.map(dept => (
              <button key={dept.id}
                onClick={() => { onDepartmentChange(dept.id); setOpenMenu(null); }}
                className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 transition-colors text-left">
                <span className="w-2 h-2 rounded-full" style={{ background: dept.color }} />
                <span style={{ fontSize: 13, color: selectedDepartment === dept.id ? T.primary : T.text1, fontWeight: selectedDepartment === dept.id ? 600 : 400 }}>{dept.name}</span>
                {selectedDepartment === dept.id && <Check size={14} className="ml-auto" style={{ color: T.primary }} />}
              </button>
            ))}
          </div>
        </Pop>
      </div>

      {/* ── Layers control ───────────────────────────────── */}
      <div className="relative shrink-0">
        <button onClick={() => setOpenMenu(openMenu === 'layers' ? null : 'layers')}
          className="flex items-center gap-2 rounded-full px-3.5 py-2 transition-all"
          style={chipBtn(Object.values(layers).some(Boolean))}>
          <LayersIcon size={14} />
          Layers
          <ChevronDown size={12} style={{ transform: openMenu === 'layers' ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
        <Pop open={openMenu === 'layers'}>
          <div className="py-2" style={{ width: 230 }}>
            <div className="px-4 pb-1.5" style={{ fontSize: 10, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Map Layers</div>
            <div className="flex items-center gap-2.5 px-4 py-2 opacity-60">
              <Globe size={15} style={{ color: T.text2 }} />
              <span style={{ fontSize: 13, color: T.text1, flex: 1 }}>Geo base map</span>
              <span style={{ fontSize: 10, color: T.text3, fontWeight: 600 }}>Always on</span>
            </div>
            {LAYER_META.map(l => {
              const on = layers[l.id];
              const Icon = l.icon;
              return (
                <button key={l.id}
                  onClick={() => onLayersChange({ ...layers, [l.id]: !on })}
                  className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 transition-colors text-left">
                  <Icon size={15} style={{ color: on ? l.color : T.text3 }} />
                  <span style={{ fontSize: 13, color: on ? T.text1 : T.text3, flex: 1 }}>{l.label}</span>
                  <span className="rounded-full transition-all" style={{ width: 34, height: 20, background: on ? l.color : '#D7DDE8', position: 'relative' }}>
                    <span className="rounded-full" style={{ position: 'absolute', top: 2, left: on ? 16 : 2, width: 16, height: 16, background: '#fff', transition: 'left .15s', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }} />
                  </span>
                </button>
              );
            })}
          </div>
        </Pop>
      </div>

      {/* ── View toggle (map / list) ─────────────────────── */}
      <div className="flex items-center rounded-full p-0.5 shrink-0" style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowSm }}>
        {([{ id: 'map' as const, icon: MapIcon }, { id: 'list' as const, icon: List }]).map(({ id, icon: Icon }) => {
          const active = view === id;
          return (
            <button key={id} onClick={() => onViewChange(id)} className="w-8 h-8 rounded-full flex items-center justify-center transition-all"
              style={{ background: active ? T.primary : 'transparent' }}>
              <Icon size={15} style={{ color: active ? '#fff' : T.text3 }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
