import { useState, useMemo, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  MapPin, Clock, Activity, Building2, Users,
  FileText, ChevronRight, TrendingUp, AlertCircle, CheckCircle,
  AlertTriangle, XCircle, Package, Cpu, X, TrendingDown,
} from 'lucide-react';
import {
  ComposedChart, Bar, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import { CountryData, StateData, CityData, LocationStatus, countries } from '../data/mapData';
import { NetworkSite, NETWORK_SITES, ROUTES_GEOJSON, DUCTS_GEOJSON } from '../data/geoCoordinates';
import { MapViewType } from '../types';
import { T, UTIL, utilPct } from '../theme';
import { QuickFilters } from '../filters';
import type { RouteProps } from './MapboxMap';
import {
  ArrowRight, Zap, Info, Cable, Radio,
  ArrowUp, ArrowDown, ArrowUpDown, Table as TableIcon, Columns3, LayoutGrid,
  Search, Filter as FilterIcon, ListFilter, Check, ChevronLeft, ChevronsLeft, ChevronsRight,
} from 'lucide-react';

const AMBER = '#F59E0B';

const ROUTES_FOR_LIST: RouteProps[] = ROUTES_GEOJSON.features.map(f => f.properties as unknown as RouteProps);
const DUCTS_FOR_LIST = DUCTS_GEOJSON.features.map(f => f.properties as { name: string; type: string; capacity: string });

// ── Sales view: customer tiers + services (realistic data) ──────────
type SalesTier = 'premium' | 'gold' | 'silver' | 'pipeline';
const SALES_TIERS: { id: SalesTier; label: string }[] = [
  { id: 'premium',  label: 'Premium'  },
  { id: 'gold',     label: 'Gold'     },
  { id: 'silver',   label: 'Silver'   },
  { id: 'pipeline', label: 'Pipeline' },
];
const SALES_DATA: Record<SalesTier, { name: string; services: number }[]> = {
  premium: [
    { name: 'Deutsche Telekom', services: 102 },
    { name: 'Vodafone Germany', services: 57 },
    { name: 'O2 Telefónica',    services: 45 },
    { name: '1&1 Versatel',     services: 23 },
    { name: 'Deutsche Bank',    services: 22 },
    { name: 'BMW Group',        services: 15 },
    { name: 'SAP SE',           services: 9  },
    { name: 'Allianz SE',       services: 4  },
  ],
  gold: [
    { name: 'Siemens AG',        services: 38 },
    { name: 'Lufthansa Systems', services: 29 },
    { name: 'Bosch Connected',   services: 24 },
    { name: 'Commerzbank',       services: 18 },
    { name: 'Henkel AG',         services: 12 },
    { name: 'Adidas AG',         services: 8  },
    { name: 'Zalando SE',        services: 6  },
  ],
  silver: [
    { name: 'TeamViewer',    services: 14 },
    { name: 'Delivery Hero', services: 11 },
    { name: 'HelloFresh',    services: 9  },
    { name: 'Trivago',       services: 7  },
    { name: 'N26 Bank',      services: 5  },
    { name: 'About You',     services: 3  },
  ],
  pipeline: [
    { name: 'Celonis',          services: 4 },
    { name: 'Personio',         services: 3 },
    { name: 'Wefox Group',      services: 2 },
    { name: 'GetYourGuide',     services: 2 },
    { name: 'Forto Logistics',  services: 1 },
  ],
};

// ── Design tokens (from shared theme) ────────────────────────────
const PRIMARY    = T.primary;
const DARK_CARD  = T.navy;
const SURFACE    = T.surface;
const BG         = T.bg;
const TEXT1      = T.text1;
const TEXT2      = T.text2;
const TEXT3      = T.text3;
const GREEN      = T.green;
const RED        = T.red;
const BORDER     = T.border;
const SHADOW     = T.shadowCard;

// ── Interfaces ────────────────────────────────────────────────────
interface BreadcrumbItem { label: string; onClick: () => void; }
interface LeftPanelProps {
  focus: MapViewType;
  selectedCountry: CountryData | null;
  selectedState: StateData | null;
  selectedCity: CityData | null;
  selectedRoute: RouteProps | null;
  selectedSite: NetworkSite | null;
  quick: QuickFilters;
  department?: string;
  breadcrumbs: BreadcrumbItem[];
  onClose?: () => void;
  /** 'list' = full-width list view (gets the Table/Board/Cards redesign);
   *  'map'  = narrow map side-panel (keeps the legacy compact cards). */
  layout?: 'map' | 'list';
  mapView?: MapViewType;
  onCountrySelect?: (c: CountryData | null) => void;
  onRouteSelect?: (r: RouteProps | null) => void;
  onSiteSelect?: (s: NetworkSite | null) => void;
}

// ── Helpers ────────────────────────────────────────────────────────
function getSparklineData(seed: string, len = 8): number[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
  return Array.from({ length: len }, (_, i) => {
    const n = (Math.sin(Math.abs(h) * (i + 1) * 0.47 + i) * 0.5 + 0.5);
    return 15 + n * 65;
  });
}

function Sparkline({ data, color = PRIMARY, width = 64, height = 24 }: {
  data: number[]; color?: string; width?: number; height?: number;
}) {
  if (data.length < 2) return null;
  const max = Math.max(...data), min = Math.min(...data), range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - 2 - ((v - min) / range) * (height - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const STATUS_DOT_COLOR: Record<LocationStatus, string> = {
  active: GREEN, inactive: TEXT3, warning: '#F59E0B', alert: RED,
};
const STATUS_ICON: Record<LocationStatus, React.ReactNode> = {
  active:   <CheckCircle size={11} color={GREEN} />,
  inactive: <XCircle size={11} color={TEXT3} />,
  warning:  <AlertTriangle size={11} color="#F59E0B" />,
  alert:    <AlertCircle size={11} color={RED} />,
};
const STATUS_LABEL: Record<LocationStatus, string> = {
  active: 'Active', inactive: 'Inactive', warning: 'Warning', alert: 'Alert',
};

// ── Locations triage helpers (Table / Board / Cards) ───────────────
// Synthetic-but-stable trend Δ% derived from the same seed the (now removed)
// sparkline used, so existing figures are unchanged — just no decorative line.
function trendPct(id: string): number {
  const d = getSparklineData(id);
  return ((d[d.length - 1] - d[0]) / d[0]) * 100;
}
function parseRevenueM(rev: string): number {
  const n = parseFloat(rev.replace(/[^0-9.]/g, ''));
  return isNaN(n) ? 0 : n;
}
// Alert → Warning → Active → Inactive (most severe first).
const SEVERITY_ORDER: Record<LocationStatus, number> = { alert: 0, warning: 1, active: 2, inactive: 3 };

type LocView = 'table' | 'board' | 'cards';
const LIST_VIEW_KEY = 'exa_list_view';   // shared across Locations / Routes / Sites / Ducts
function useListView(): [LocView, (v: LocView) => void] {
  const [v, setV] = useState<LocView>(() => {
    const s = typeof localStorage !== 'undefined' ? localStorage.getItem(LIST_VIEW_KEY) : null;
    return s === 'board' || s === 'cards' || s === 'table' ? s : 'table';
  });
  const set = (nv: LocView) => { setV(nv); try { localStorage.setItem(LIST_VIEW_KEY, nv); } catch {} };
  return [v, set];
}

// Inline trend: small arrow + %, replaces the sparkline.
function TrendDelta({ id, onDark }: { id: string; onDark?: boolean }) {
  const v = trendPct(id); const pos = v >= 0;
  const color = onDark ? 'rgba(255,255,255,0.8)' : pos ? GREEN : RED;
  return (
    <span className="inline-flex items-center gap-0.5 shrink-0" style={{ color, fontSize: 11, fontWeight: 700 }}>
      {pos ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{Math.abs(v).toFixed(1)}%
    </span>
  );
}

// Status as a coloured dot (+ optional label) — not a heavy pill.
function StatusDot({ status, showLabel = true }: { status: LocationStatus; showLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: STATUS_DOT_COLOR[status] }} />
      {showLabel && <span style={{ fontSize: 12, color: TEXT2, fontWeight: 500 }}>{STATUS_LABEL[status]}</span>}
    </span>
  );
}

// Summary strip: total · active · warning · alert · revenue (filtered set).
function LocationsSummary({ list }: { list: CountryData[] }) {
  const count = (s: LocationStatus) => list.filter(c => c.status === s).length;
  const revenue = list.reduce((s, c) => s + parseRevenueM(c.kpis.revenue), 0);
  const items: { label: string; value: string; color: string; dot?: string }[] = [
    { label: 'Countries', value: String(list.length), color: TEXT1 },
    { label: 'Active',    value: String(count('active')),  color: GREEN, dot: GREEN },
    { label: 'Warning',   value: String(count('warning')), color: AMBER, dot: AMBER },
    { label: 'Alert',     value: String(count('alert')),   color: RED,   dot: RED },
    { label: 'Revenue',   value: `$${Math.round(revenue)}M`, color: PRIMARY },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      {items.map(it => (
        <div key={it.label} className="flex items-baseline gap-1.5">
          {it.dot && <span className="rounded-full self-center" style={{ width: 7, height: 7, background: it.dot }} />}
          <span style={{ fontSize: 16, fontWeight: 800, color: it.color, lineHeight: 1 }}>{it.value}</span>
          <span style={{ fontSize: 11, color: TEXT3 }}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

// Segmented Table / Board / Cards control.
function ModeToggle({ value, onChange }: { value: LocView; onChange: (v: LocView) => void }) {
  const opts: { id: LocView; icon: typeof TableIcon; label: string }[] = [
    { id: 'table', icon: TableIcon, label: 'Table' },
    { id: 'board', icon: Columns3, label: 'Board' },
    { id: 'cards', icon: LayoutGrid, label: 'Cards' },
  ];
  return (
    <div className="flex items-center gap-0.5 rounded-full p-1 shrink-0" style={{ background: BG, border: `1px solid ${BORDER}` }}>
      {opts.map(o => {
        const active = value === o.id; const Icon = o.icon;
        return (
          <button key={o.id} onClick={() => onChange(o.id)} title={`${o.label} view`}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-all"
            style={{ background: active ? PRIMARY : 'transparent', color: active ? '#fff' : TEXT2, fontSize: 11.5, fontWeight: active ? 600 : 500 }}>
            <Icon size={13} /> {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Table view ─────────────────────────────────────────────────────
function LocationsTable({ list, selectedId, onSelect }: {
  list: CountryData[]; selectedId?: string; onSelect: (c: CountryData) => void;
}) {
  const columns: TriColumn<CountryData>[] = [
    { key: 'name', label: 'Country', text: c => c.name, cmp: (a, b) => a.name.localeCompare(b.name),
      render: c => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1, whiteSpace: 'nowrap' }}>{c.name}</span> },
    { key: 'continent', label: 'Region', cls: 'hidden md:table-cell', text: c => c.continent,
      cmp: (a, b) => a.continent.localeCompare(b.continent) || b.kpis.facilities - a.kpis.facilities,
      render: c => <span style={{ fontSize: 12, color: TEXT2, whiteSpace: 'nowrap' }}>{c.continent}</span> },
    { key: 'status', label: 'Status', text: c => STATUS_LABEL[c.status],
      cmp: (a, b) => (SEVERITY_ORDER[a.status] - SEVERITY_ORDER[b.status]) || (b.kpis.facilities - a.kpis.facilities),
      render: c => <StatusDot status={c.status} /> },
    { key: 'facilities', label: 'Facilities', align: 'right', text: c => String(c.kpis.facilities),
      cmp: (a, b) => a.kpis.facilities - b.kpis.facilities,
      render: c => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1 }}>{c.kpis.facilities}</span> },
    { key: 'revenue', label: 'Revenue', align: 'right', cls: 'hidden sm:table-cell', text: c => c.kpis.revenue,
      cmp: (a, b) => parseRevenueM(a.kpis.revenue) - parseRevenueM(b.kpis.revenue),
      render: c => <span style={{ fontSize: 13, fontWeight: 700, color: PRIMARY }}>{c.kpis.revenue}</span> },
    { key: 'trend', label: 'Trend Δ%', align: 'right', text: c => `${trendPct(c.id).toFixed(1)}%`,
      cmp: (a, b) => trendPct(a.id) - trendPct(b.id),
      render: c => <TrendDelta id={c.id} /> },
  ];
  return (
    <TriageTable rows={list} idOf={c => c.id} columns={columns}
      defaultSort={{ key: 'status', dir: 'asc' }} selectedId={selectedId} onSelect={onSelect} />
  );
}

// ── Board view (read-only status buckets — not draggable lanes) ────
function BoardCard({ c, selected, onClick }: { c: CountryData; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full text-left rounded-xl transition-all hover:-translate-y-px"
      style={{ background: selected ? DARK_CARD : SURFACE, border: selected ? 'none' : `1px solid ${BORDER}`, boxShadow: SHADOW, padding: '10px 12px' }}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate" style={{ fontSize: 12.5, fontWeight: 700, color: selected ? '#fff' : TEXT1 }}>{c.name}</span>
        <TrendDelta id={c.id} onDark={selected} />
      </div>
      <div className="flex items-center gap-3 mt-1.5">
        <span style={{ fontSize: 11, color: selected ? 'rgba(255,255,255,0.65)' : TEXT3 }}>{c.kpis.facilities} facilities</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: selected ? 'rgba(255,255,255,0.85)' : PRIMARY }}>{c.kpis.revenue}</span>
      </div>
    </button>
  );
}

function LocationsBoard({ list, selectedId, onSelect }: {
  list: CountryData[]; selectedId?: string; onSelect: (c: CountryData) => void;
}) {
  const [activeSort, setActiveSort] = useState<'facilities' | 'revenue'>('facilities');
  // Severe columns first so the eye hits problems on the left.
  const cols: { id: LocationStatus; label: string; color: string }[] = [
    { id: 'alert',   label: 'Alert',   color: RED },
    { id: 'warning', label: 'Warning', color: AMBER },
    { id: 'active',  label: 'Active',  color: GREEN },
  ];
  const bucket = (id: LocationStatus) => {
    const items = list.filter(c => c.status === id);
    if (id === 'active')
      items.sort((a, b) => activeSort === 'revenue'
        ? parseRevenueM(b.kpis.revenue) - parseRevenueM(a.kpis.revenue)
        : b.kpis.facilities - a.kpis.facilities);
    else items.sort((a, b) => b.kpis.facilities - a.kpis.facilities);
    return items;
  };

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2.5" style={{ fontSize: 11, color: TEXT3 }}>
        <Info size={12} /> Read-only status buckets — select a country to inspect it.
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', alignItems: 'start' }}>
        {cols.map(col => {
          const items = bucket(col.id);
          return (
            <div key={col.id} className="rounded-xl flex flex-col min-w-0" style={{ background: BG, border: `1px solid ${BORDER}` }}>
              {/* column header */}
              <div className="flex items-center justify-between px-3 py-2.5" style={{ borderBottom: `1px solid ${BORDER}` }}>
                <div className="flex items-center gap-2">
                  <span className="rounded-full" style={{ width: 8, height: 8, background: col.color }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: TEXT1, letterSpacing: '0.02em' }}>{col.label}</span>
                  <span className="rounded-full px-1.5" style={{ fontSize: 10, fontWeight: 700, background: `${col.color}1A`, color: col.color }}>{items.length}</span>
                </div>
                {col.id === 'active' && items.length > 1 && (
                  <button onClick={() => setActiveSort(s => s === 'facilities' ? 'revenue' : 'facilities')}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-slate-100 transition-colors"
                    title="Toggle sort" style={{ fontSize: 10, fontWeight: 600, color: TEXT2, border: `1px solid ${BORDER}` }}>
                    <ArrowUpDown size={10} /> {activeSort === 'facilities' ? 'Facilities' : 'Revenue'}
                  </button>
                )}
              </div>
              {/* column body */}
              <div className="flex flex-col gap-2 p-2.5">
                {items.length === 0
                  ? <div className="text-center py-4" style={{ fontSize: 11, color: TEXT3 }}>None</div>
                  : items.map(c => <BoardCard key={c.id} c={c} selected={c.id === selectedId} onClick={() => onSelect(c)} />)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const PIE_COLORS = [PRIMARY, GREEN, '#F59E0B', '#8B5CF6', RED, '#06B6D4'];

const CHART_TOOLTIP = {
  contentStyle: { background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 11, color: TEXT1 },
  cursor: { fill: 'rgba(43,126,246,0.06)' },
};

function getMonthlyData(facilities: number, revenue: string) {
  const baseRev = parseFloat(revenue.replace(/[$M]/g, '')) || 5;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return months.map((month, i) => ({
    month,
    facilities: Math.round(facilities * (0.85 + Math.sin(i * 0.5) * 0.12)),
    revenue: parseFloat((baseRev * (0.78 + Math.sin(i * 0.6 + 0.5) * 0.22)).toFixed(1)),
  }));
}

// ── Shared list-view primitives (Routes / Sites / Ducts) ──────────
function SummaryStrip({ items }: { items: { label: string; value: string; color: string; dot?: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
      {items.map(it => (
        <div key={it.label} className="flex items-baseline gap-1.5">
          {it.dot && <span className="rounded-full self-center" style={{ width: 7, height: 7, background: it.dot }} />}
          <span style={{ fontSize: 16, fontWeight: 800, color: it.color, lineHeight: 1 }}>{it.value}</span>
          <span style={{ fontSize: 11, color: TEXT3 }}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

function FilterChips({ tabs, value, onChange }: { tabs: { id: string; label: string; count: number }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1">
      {tabs.map(tab => {
        const a = value === tab.id;
        return (
          <button key={tab.id} onClick={() => onChange(tab.id)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1 transition-all"
            style={{ background: a ? PRIMARY : 'transparent', color: a ? '#fff' : TEXT2, fontSize: 11, fontWeight: a ? 600 : 400, border: a ? 'none' : `1px solid ${BORDER}` }}>
            {tab.label}
            <span className="rounded-full px-1.5" style={{ fontSize: 9, fontWeight: 700, background: a ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.06)', color: a ? '#fff' : TEXT3 }}>{tab.count}</span>
          </button>
        );
      })}
    </div>
  );
}

interface TriColumn<T> {
  key: string; label: string; align?: 'left' | 'right'; cls?: string;
  render: (t: T) => React.ReactNode;
  cmp?: (a: T, b: T) => number;
  /** Plain-text accessor — enables the global search + per-column filter row. */
  text?: (t: T) => string;
}

// ── DataGrid pager (DevExtreme-style) ──────────────────────────────
const PAGE_SIZES = [20, 50, 100];
function GridPager({ page, pageCount, total, pageSize, start, end, onPage, onPageSize }: {
  page: number; pageCount: number; total: number; pageSize: number;
  start: number; end: number; onPage: (p: number) => void; onPageSize: (s: number) => void;
}) {
  // Windowed page numbers (max 5 visible).
  let s = Math.max(0, page - 2);
  const e = Math.min(pageCount, s + 5);
  s = Math.max(0, e - 5);
  const nums: number[] = [];
  for (let i = s; i < e; i++) nums.push(i);

  const navBtn = (disabled: boolean, onClick: () => void, child: React.ReactNode, label: string) => (
    <button onClick={onClick} disabled={disabled} title={label} aria-label={label}
      className="flex items-center justify-center rounded-md transition-colors"
      style={{ width: 26, height: 26, color: disabled ? TEXT3 : TEXT2, background: 'transparent',
        border: `1px solid ${BORDER}`, opacity: disabled ? 0.45 : 1, cursor: disabled ? 'default' : 'pointer' }}>
      {child}
    </button>
  );

  return (
    <div className="flex items-center justify-between gap-3 mt-2.5 flex-wrap">
      <div className="flex items-center gap-2">
        <span style={{ fontSize: 11, color: TEXT3 }}>Page size</span>
        <div className="flex items-center gap-0.5 rounded-md p-0.5" style={{ background: BG, border: `1px solid ${BORDER}` }}>
          {PAGE_SIZES.map(sz => {
            const on = sz === pageSize;
            return (
              <button key={sz} onClick={() => onPageSize(sz)}
                className="rounded px-1.5 py-0.5 transition-colors"
                style={{ fontSize: 11, fontWeight: on ? 700 : 500, background: on ? PRIMARY : 'transparent', color: on ? '#fff' : TEXT2 }}>
                {sz}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span style={{ fontSize: 11, color: TEXT3, whiteSpace: 'nowrap' }}>
          {total === 0 ? '0' : `${start + 1}–${end}`} of {total}
        </span>
        <div className="flex items-center gap-1">
          {navBtn(page <= 0, () => onPage(0), <ChevronsLeft size={14} />, 'First page')}
          {navBtn(page <= 0, () => onPage(page - 1), <ChevronLeft size={14} />, 'Previous page')}
          {nums.map(n => {
            const on = n === page;
            return (
              <button key={n} onClick={() => onPage(n)}
                className="flex items-center justify-center rounded-md transition-colors"
                style={{ minWidth: 26, height: 26, padding: '0 6px', fontSize: 11.5, fontWeight: on ? 700 : 500,
                  background: on ? PRIMARY : 'transparent', color: on ? '#fff' : TEXT2,
                  border: `1px solid ${on ? PRIMARY : BORDER}`, cursor: 'pointer' }}>
                {n + 1}
              </button>
            );
          })}
          {navBtn(page >= pageCount - 1, () => onPage(page + 1), <ChevronRight size={14} />, 'Next page')}
          {navBtn(page >= pageCount - 1, () => onPage(pageCount - 1), <ChevronsRight size={14} />, 'Last page')}
        </div>
      </div>
    </div>
  );
}

// ── Header filter (DevExtreme-style value picker) ──────────────────
// Funnel icon in each column header → popover with "Select All" + a
// checkbox list of the distinct values found in that column's data.
function HeaderFilter<T>({ col, rows, value, onChange }: {
  col: TriColumn<T>; rows: T[]; value?: string[]; onChange: (v: string[] | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Distinct, sorted values pulled straight from the column's data.
  const values = useMemo(() => {
    const set = new Set<string>();
    rows.forEach(r => { const v = col.text!(r).trim(); if (v) set.add(v); });
    const arr = [...set];
    const allNum = arr.length > 0 && arr.every(v => !isNaN(parseFloat(v)));
    arr.sort((a, b) => (allNum ? parseFloat(a) - parseFloat(b) : a.localeCompare(b)));
    return arr;
  }, [rows, col]);

  const [draft, setDraft] = useState<Set<string>>(new Set());
  const openMenu = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const W = 230;
      setPos({ left: Math.min(r.left, window.innerWidth - W - 8), top: r.bottom + 4 });
    }
    setDraft(new Set(value ?? values));
    setOpen(true);
  };

  const allOn = draft.size === values.length;
  const toggle = (v: string) => setDraft(d => { const n = new Set(d); n.has(v) ? n.delete(v) : n.add(v); return n; });
  const toggleAll = () => setDraft(allOn ? new Set() : new Set(values));
  const apply = () => {
    onChange(draft.size === values.length ? undefined : [...draft]);
    setOpen(false);
  };

  const active = value !== undefined;

  return (
    <>
      <button ref={btnRef} onClick={e => { e.stopPropagation(); openMenu(); }} title="Filter values"
        className="flex items-center justify-center rounded transition-colors hover:bg-slate-100"
        style={{ width: 18, height: 18, color: active ? PRIMARY : TEXT3, flexShrink: 0 }}>
        <ListFilter size={12} strokeWidth={active ? 2.5 : 2} />
      </button>
      {open && pos && createPortal(
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 1000 }} />
          <div className="rounded-xl flex flex-col"
            style={{ position: 'fixed', left: pos.left, top: pos.top, width: 230, maxHeight: 320, zIndex: 1001,
              background: SURFACE, border: `1px solid ${BORDER}`, boxShadow: '0 12px 32px rgba(15,23,42,0.18)' }}>
            <button onClick={toggleAll} className="flex items-center gap-2 px-3 py-2.5 hover:bg-slate-50 transition-colors text-left"
              style={{ borderBottom: `1px solid ${BORDER}` }}>
              <Box checked={allOn} indeterminate={!allOn && draft.size > 0} />
              <span style={{ fontSize: 12.5, fontWeight: 600, color: TEXT1 }}>Select All</span>
            </button>
            <div className="flex-1 overflow-y-auto custom-scrollbar py-1">
              {values.length === 0 ? (
                <div className="px-3 py-3 text-center" style={{ fontSize: 11, color: TEXT3 }}>No values</div>
              ) : values.map(v => (
                <button key={v} onClick={() => toggle(v)} className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 transition-colors text-left">
                  <Box checked={draft.has(v)} />
                  <span className="truncate" style={{ fontSize: 12, color: TEXT1 }}>{v}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-end gap-1 px-2 py-2" style={{ borderTop: `1px solid ${BORDER}` }}>
              <button onClick={apply} className="rounded-lg px-3 py-1.5 transition-colors" style={{ fontSize: 12, fontWeight: 600, color: '#fff', background: PRIMARY }}>OK</button>
              <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 transition-colors hover:bg-slate-100" style={{ fontSize: 12, fontWeight: 600, color: TEXT2 }}>Cancel</button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

// Small checkbox glyph for the header-filter list.
function Box({ checked, indeterminate }: { checked: boolean; indeterminate?: boolean }) {
  return (
    <span className="flex items-center justify-center rounded shrink-0" style={{
      width: 16, height: 16,
      border: `1.5px solid ${checked || indeterminate ? PRIMARY : BORDER}`,
      background: checked || indeterminate ? PRIMARY : 'transparent',
    }}>
      {checked ? <Check size={11} color="#fff" strokeWidth={3} /> : indeterminate ? <span style={{ width: 8, height: 2, background: '#fff', borderRadius: 1 }} /> : null}
    </span>
  );
}

function TriageTable<T>({ rows, idOf, columns, defaultSort, selectedId, onSelect, pageSize: initialPageSize = 20 }: {
  rows: T[]; idOf: (t: T) => string; columns: TriColumn<T>[];
  defaultSort: { key: string; dir: 'asc' | 'desc' };
  selectedId?: string; onSelect?: (t: T) => void; pageSize?: number;
}) {
  const [sort, setSort] = useState(defaultSort);
  const [query, setQuery] = useState('');
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [headerFilters, setHeaderFilters] = useState<Record<string, string[]>>({});
  const [showFilterRow, setShowFilterRow] = useState(false);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [page, setPage] = useState(0);

  const searchable = columns.some(c => c.text);
  const click = (c: TriColumn<T>) => {
    if (!c.cmp) return;
    setSort(s => s.key === c.key ? { key: c.key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: c.key, dir: c.align === 'right' ? 'desc' : 'asc' });
  };

  // ── Filtering: global search + per-column filter row + header value filters ──
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = Object.entries(colFilters).filter(([, v]) => v.trim() !== '');
    const heads = Object.entries(headerFilters).filter(([, v]) => v && v.length > 0);
    if (!q && active.length === 0 && heads.length === 0) return rows;
    return rows.filter(r => {
      if (q && !columns.some(c => c.text && c.text(r).toLowerCase().includes(q))) return false;
      for (const [k, v] of active) {
        const col = columns.find(c => c.key === k);
        if (col?.text && !col.text(r).toLowerCase().includes(v.trim().toLowerCase())) return false;
      }
      for (const [k, vals] of heads) {
        const col = columns.find(c => c.key === k);
        if (col?.text && !vals.includes(col.text(r).trim())) return false;
      }
      return true;
    });
  }, [rows, columns, query, colFilters, headerFilters]);

  // ── Sorting ──
  const activeCol = columns.find(c => c.key === sort.key);
  const sorted = useMemo(
    () => (activeCol?.cmp ? [...filtered].sort((a, b) => activeCol.cmp!(a, b) * (sort.dir === 'asc' ? 1 : -1)) : filtered),
    [filtered, activeCol, sort],
  );

  // ── Pagination ──
  const total = sorted.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { setPage(0); }, [query, colFilters, headerFilters, pageSize]);
  useEffect(() => { if (page > pageCount - 1) setPage(pageCount - 1); }, [page, pageCount]);
  const start = page * pageSize;
  const end = Math.min(start + pageSize, total);
  const pageRows = sorted.slice(start, end);

  // Keep the filter row stuck right beneath the (also-sticky) header row.
  const headRef = useRef<HTMLTableRowElement>(null);
  const [headH, setHeadH] = useState(34);
  useLayoutEffect(() => {
    if (headRef.current) setHeadH(headRef.current.offsetHeight);
  }, [showFilterRow, columns.length]);

  const activeFilterCount = Object.values(colFilters).filter(v => v.trim() !== '').length
    + Object.values(headerFilters).filter(v => v && v.length > 0).length;
  const setHeaderFilter = (key: string, vals: string[] | undefined) =>
    setHeaderFilters(f => { const n = { ...f }; if (vals) n[key] = vals; else delete n[key]; return n; });

  return (
    <div className="flex flex-col" style={{ maxHeight: '100%' }}>
      {/* Toolbar: filter toggle (left) + search box (right) — DevExtreme style */}
      {searchable && (
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <button onClick={() => setShowFilterRow(s => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors"
            style={{ fontSize: 11.5, fontWeight: 600, border: `1px solid ${showFilterRow ? PRIMARY : BORDER}`,
              background: showFilterRow ? `${PRIMARY}0D` : SURFACE, color: showFilterRow ? PRIMARY : TEXT2 }}>
            <FilterIcon size={13} /> Filter
            {activeFilterCount > 0 && (
              <span className="rounded-full px-1.5" style={{ fontSize: 9, fontWeight: 700, background: PRIMARY, color: '#fff' }}>{activeFilterCount}</span>
            )}
          </button>
          <div className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5" style={{ background: SURFACE, border: `1px solid ${BORDER}`, minWidth: 180 }}>
            <Search size={14} style={{ color: TEXT3, flexShrink: 0 }} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search…"
              className="flex-1 bg-transparent outline-none" style={{ fontSize: 12, color: TEXT1, minWidth: 0 }} />
            {query && (
              <button onClick={() => setQuery('')} title="Clear" className="flex items-center hover:opacity-70">
                <X size={13} style={{ color: TEXT3 }} />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="overflow-auto custom-scrollbar rounded-xl flex-1 min-h-0" style={{ border: `1px solid ${BORDER}`, background: SURFACE }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 520 }}>
          <thead>
            <tr ref={headRef}>
              {columns.map(c => {
                const on = sort.key === c.key;
                return (
                  <th key={c.key} className={c.cls} style={{ textAlign: c.align ?? 'left', padding: '8px 12px', position: 'sticky', top: 0, background: SURFACE, zIndex: 3, borderBottom: `1px solid ${BORDER}` }}>
                    <div className="inline-flex items-center gap-1" style={{ flexDirection: c.align === 'right' ? 'row-reverse' : 'row' }}>
                      <button onClick={() => click(c)} className="inline-flex items-center gap-1 hover:opacity-70 transition-opacity"
                        style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: on ? TEXT1 : TEXT3, flexDirection: c.align === 'right' ? 'row-reverse' : 'row', cursor: c.cmp ? 'pointer' : 'default' }}>
                        {c.label}
                        {c.cmp && (on ? (sort.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />) : <ArrowUpDown size={10} style={{ opacity: 0.5 }} />)}
                      </button>
                      {c.text && <HeaderFilter col={c} rows={rows} value={headerFilters[c.key]} onChange={v => setHeaderFilter(c.key, v)} />}
                    </div>
                  </th>
                );
              })}
            </tr>
            {showFilterRow && (
              <tr>
                {columns.map(c => (
                  <th key={c.key} className={c.cls} style={{ padding: '5px 8px', position: 'sticky', top: headH, background: SURFACE, zIndex: 3, borderBottom: `1px solid ${BORDER}` }}>
                    {c.text ? (
                      <input value={colFilters[c.key] ?? ''} onChange={e => setColFilters(f => ({ ...f, [c.key]: e.target.value }))}
                        placeholder="Filter…" className="w-full bg-transparent outline-none rounded-md"
                        style={{ fontSize: 11, color: TEXT1, padding: '3px 7px', border: `1px solid ${BORDER}`, textAlign: c.align ?? 'left' }} />
                    ) : null}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ padding: '28px 12px', textAlign: 'center', fontSize: 12, color: TEXT3 }}>
                  No matching records
                </td>
              </tr>
            ) : pageRows.map(t => {
              const id = idOf(t); const sel = id === selectedId;
              return (
                <tr key={id} onClick={() => onSelect?.(t)} className={`transition-colors ${onSelect ? 'cursor-pointer hover:bg-slate-50' : ''}`}
                  style={{ background: sel ? `${PRIMARY}0D` : 'transparent', borderBottom: `1px solid ${BORDER}` }}>
                  {columns.map(c => (
                    <td key={c.key} className={c.cls} style={{ padding: '9px 12px', textAlign: c.align ?? 'left' }}>{c.render(t)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <GridPager page={page} pageCount={pageCount} total={total} pageSize={pageSize}
        start={start} end={end} onPage={setPage} onPageSize={setPageSize} />
    </div>
  );
}

function TriageBoard<T>({ rows, idOf, buckets, bucketOf, sorts, card, selectedId, onSelect }: {
  rows: T[]; idOf: (t: T) => string;
  buckets: { key: string; label: string; color: string }[]; bucketOf: (t: T) => string;
  sorts?: { label: string; cmp: (a: T, b: T) => number }[];
  card: (t: T, selected: boolean) => React.ReactNode;
  selectedId?: string; onSelect?: (t: T) => void;
}) {
  const [si, setSi] = useState(0);
  const cmp = sorts && sorts[si] ? sorts[si].cmp : undefined;
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2.5" style={{ fontSize: 11, color: TEXT3 }}>
        <Info size={12} /> Read-only buckets — select an item to inspect it.
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', alignItems: 'start' }}>
        {buckets.map(b => {
          let items = rows.filter(r => bucketOf(r) === b.key);
          if (cmp) items = [...items].sort(cmp);
          return (
            <div key={b.key} className="rounded-xl flex flex-col min-w-0" style={{ background: BG, border: `1px solid ${BORDER}` }}>
              <div className="flex items-center justify-between px-3 py-2.5" style={{ borderBottom: `1px solid ${BORDER}` }}>
                <div className="flex items-center gap-2">
                  <span className="rounded-full" style={{ width: 8, height: 8, background: b.color }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: TEXT1 }}>{b.label}</span>
                  <span className="rounded-full px-1.5" style={{ fontSize: 10, fontWeight: 700, background: `${b.color}1A`, color: b.color }}>{items.length}</span>
                </div>
                {sorts && sorts.length > 1 && items.length > 3 && (
                  <button onClick={() => setSi(i => (i + 1) % sorts.length)} title="Toggle sort"
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-slate-100 transition-colors"
                    style={{ fontSize: 10, fontWeight: 600, color: TEXT2, border: `1px solid ${BORDER}` }}>
                    <ArrowUpDown size={10} /> {sorts[si].label}
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2 p-2.5">
                {items.length === 0
                  ? <div className="text-center py-4" style={{ fontSize: 11, color: TEXT3 }}>None</div>
                  : items.map(t => (
                    <button key={idOf(t)} onClick={() => onSelect?.(t)} className={`w-full text-left ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}>
                      {card(t, idOf(t) === selectedId)}
                    </button>
                  ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ListWorkspace({ title, count, noun, onClose, summary, chips, table, board, cards }: {
  title: string; count: number; noun: string; onClose?: () => void;
  summary?: React.ReactNode; chips?: React.ReactNode;
  table: React.ReactNode; board: React.ReactNode; cards: React.ReactNode;
}) {
  const [view, setView] = useListView();
  return (
    <div className="flex flex-col h-full" style={{ background: BG }}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
        <div className="min-w-0">
          <div style={{ fontSize: 15, fontWeight: 700, color: TEXT1 }}>{title}</div>
          <div style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{count} {noun}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ModeToggle value={view} onChange={setView} />
          {onClose && (
            <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
              <X size={13} style={{ color: TEXT3 }} />
            </button>
          )}
        </div>
      </div>
      {summary && <div className="px-4 py-2.5" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>{summary}</div>}
      {chips && <div className="px-4 py-2.5" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>{chips}</div>}
      <div className="flex-1 min-h-0 flex flex-col px-4 pt-3 pb-4">
        {view === 'table'
          ? table
          : <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">{view === 'board' ? board : cards}</div>}
      </div>
    </div>
  );
}

// ── Routes triage list (list view) ─────────────────────────────────
function RoutesList({ quick, onSelect, onClose }: { quick: QuickFilters; onSelect: (r: RouteProps) => void; onClose?: () => void }) {
  const rows = ROUTES_FOR_LIST.filter(r => quick.capacity === 'all' || r.utilization === quick.capacity);
  const pct = (r: RouteProps) => utilPct(r.utilization, r.name);
  const colOf = (r: RouteProps) => ((UTIL as any)[r.utilization] || UTIL.low).color;
  const n = (b: string) => rows.filter(r => r.utilization === b).length;

  const columns: TriColumn<RouteProps>[] = [
    { key: 'name', label: 'Route', text: r => r.name, render: r => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1, whiteSpace: 'nowrap' }}>{r.name}</span>, cmp: (a, b) => a.name.localeCompare(b.name) },
    { key: 'az', label: 'A → Z', cls: 'hidden lg:table-cell', text: r => `${r.aEnd} → ${r.zEnd}`, render: r => <span style={{ fontSize: 12, color: TEXT2, whiteSpace: 'nowrap' }}>{r.aEnd} → {r.zEnd}</span> },
    { key: 'type', label: 'Type', cls: 'hidden md:table-cell', text: r => r.type === 'primary' ? 'Backbone' : 'Secondary', render: r => <span style={{ fontSize: 12, color: TEXT2 }}>{r.type === 'primary' ? 'Backbone' : 'Secondary'}</span>, cmp: (a, b) => a.type.localeCompare(b.type) },
    { key: 'util', label: 'Utilisation', align: 'right', cmp: (a, b) => pct(a) - pct(b), text: r => `${pct(r)}%`,
      render: r => <span className="inline-flex items-center gap-1.5"><span className="rounded-full" style={{ width: 7, height: 7, background: colOf(r) }} /><span style={{ fontSize: 13, fontWeight: 700, color: TEXT1 }}>{pct(r)}%</span></span> },
    { key: 'capacity', label: 'Capacity', align: 'right', cls: 'hidden sm:table-cell', text: r => r.capacity, render: r => <span style={{ fontSize: 12, color: TEXT2 }}>{r.capacity}</span> },
    { key: 'length', label: 'Length', align: 'right', cls: 'hidden lg:table-cell', text: r => r.length, render: r => <span style={{ fontSize: 12, color: TEXT2 }}>{r.length}</span>, cmp: (a, b) => parseFloat(a.length) - parseFloat(b.length) },
  ];
  const boardCard = (r: RouteProps, sel: boolean) => (
    <div className="rounded-xl px-3 py-2.5" style={{ background: sel ? DARK_CARD : SURFACE, border: sel ? 'none' : `1px solid ${BORDER}`, boxShadow: SHADOW }}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate" style={{ fontSize: 12.5, fontWeight: 700, color: sel ? '#fff' : TEXT1 }}>{r.name}</span>
        <span style={{ fontSize: 12, fontWeight: 800, color: colOf(r) }}>{pct(r)}%</span>
      </div>
      <div className="truncate" style={{ fontSize: 11, color: sel ? 'rgba(255,255,255,0.65)' : TEXT3, marginTop: 2 }}>{r.aEnd} → {r.zEnd} · {r.length}</div>
    </div>
  );
  const cards = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
      {rows.map((r, i) => { const u = (UTIL as any)[r.utilization] || UTIL.low; return (
        <ListCard key={i} icon={<Zap size={18} color="#fff" />} iconBg={u.color} title={r.name} sub={`${r.aEnd} → ${r.zEnd} · ${r.length}`}
          metricLabel="Utilised" metricValue={`${pct(r)}%`} metricColor={u.color} pct={pct(r)} onClick={() => onSelect(r)} />
      ); })}
    </div>
  );
  return (
    <ListWorkspace title="Network Routes" count={rows.length} noun="routes" onClose={onClose}
      summary={<SummaryStrip items={[
        { label: 'Routes', value: String(rows.length), color: TEXT1 },
        { label: '>70%', value: String(n('high')), color: RED, dot: RED },
        { label: '30–70%', value: String(n('medium')), color: AMBER, dot: AMBER },
        { label: '<30%', value: String(n('low')), color: GREEN, dot: GREEN },
        { label: 'Build', value: String(n('build_in_progress')), color: T.cyan, dot: T.cyan },
      ]} />}
      table={<TriageTable rows={rows} idOf={r => r.name} columns={columns} defaultSort={{ key: 'util', dir: 'desc' }} onSelect={onSelect} />}
      board={<TriageBoard rows={rows} idOf={r => r.name}
        buckets={[{ key: 'high', label: '>70%', color: RED }, { key: 'medium', label: '30–70%', color: AMBER }, { key: 'build_in_progress', label: 'Build', color: T.cyan }, { key: 'low', label: '<30%', color: GREEN }]}
        bucketOf={r => r.utilization}
        sorts={[{ label: 'Utilisation', cmp: (a, b) => pct(b) - pct(a) }, { label: 'Length', cmp: (a, b) => parseFloat(b.length) - parseFloat(a.length) }]}
        card={boardCard} onSelect={onSelect} />}
      cards={cards} />
  );
}

// ── Sites triage list (list view) ──────────────────────────────────
const SITE_STATUS_COLOR: Record<string, string> = { Connected: GREEN, Maintenance: AMBER, Offline: RED };
const SITE_STATUS_SEV: Record<string, number> = { Offline: 0, Maintenance: 1, Connected: 2 };
const NETWORK_LABEL: Record<string, string> = { exa: 'EXA', aqua: 'Aqua', partner: 'Partner' };

function SitesList({ onSelect, onClose }: { onSelect: (s: NetworkSite) => void; onClose?: () => void }) {
  const [status, setStatus] = useState<string>('all');
  const all = NETWORK_SITES;
  const rows = all.filter(s => status === 'all' || s.status === status);
  const used = (s: NetworkSite) => s.capacity?.usedPercent ?? -1;
  const cust = (s: NetworkSite) => s.customers ?? -1;
  const cnt = (st: string) => all.filter(s => s.status === st).length;

  const columns: TriColumn<NetworkSite>[] = [
    { key: 'name', label: 'Site', text: s => s.name, render: s => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1, whiteSpace: 'nowrap' }}>{s.name}</span>, cmp: (a, b) => a.name.localeCompare(b.name) },
    { key: 'pop', label: 'PoP type', cls: 'hidden md:table-cell', text: s => s.popType, render: s => <span style={{ fontSize: 12, color: TEXT2 }}>{s.popType}</span>, cmp: (a, b) => a.popType.localeCompare(b.popType) },
    { key: 'status', label: 'Status', text: s => s.status, cmp: (a, b) => (SITE_STATUS_SEV[a.status] - SITE_STATUS_SEV[b.status]) || (used(b) - used(a)),
      render: s => <span className="inline-flex items-center gap-1.5"><span className="rounded-full" style={{ width: 7, height: 7, background: SITE_STATUS_COLOR[s.status] }} /><span style={{ fontSize: 12, color: TEXT2 }}>{s.status}</span></span> },
    { key: 'used', label: 'Used %', align: 'right', cmp: (a, b) => used(a) - used(b), text: s => used(s) < 0 ? '' : `${used(s)}%`,
      render: s => used(s) < 0 ? <span style={{ fontSize: 12, color: TEXT3 }}>—</span> : <span style={{ fontSize: 13, fontWeight: 700, color: used(s) >= 80 ? RED : used(s) >= 60 ? AMBER : TEXT1 }}>{used(s)}%</span> },
    { key: 'cust', label: 'Customers', align: 'right', cls: 'hidden sm:table-cell', cmp: (a, b) => cust(a) - cust(b), text: s => cust(s) < 0 ? '' : String(cust(s)),
      render: s => <span style={{ fontSize: 12, color: TEXT2 }}>{cust(s) < 0 ? '—' : cust(s)}</span> },
    { key: 'net', label: 'Network', cls: 'hidden lg:table-cell', text: s => NETWORK_LABEL[s.network] ?? s.network, render: s => <span style={{ fontSize: 12, color: TEXT2 }}>{NETWORK_LABEL[s.network] ?? s.network}</span> },
  ];
  const boardCard = (s: NetworkSite, sel: boolean) => (
    <div className="rounded-xl px-3 py-2.5" style={{ background: sel ? DARK_CARD : SURFACE, border: sel ? 'none' : `1px solid ${BORDER}`, boxShadow: SHADOW }}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate" style={{ fontSize: 12.5, fontWeight: 700, color: sel ? '#fff' : TEXT1 }}>{s.name}</span>
        {used(s) >= 0 && <span style={{ fontSize: 12, fontWeight: 800, color: used(s) >= 80 ? RED : sel ? '#fff' : PRIMARY }}>{used(s)}%</span>}
      </div>
      <div className="truncate" style={{ fontSize: 11, color: sel ? 'rgba(255,255,255,0.65)' : TEXT3, marginTop: 2 }}>
        {s.popType}{cust(s) >= 0 ? ` · ${cust(s)} customers` : ''}
      </div>
    </div>
  );
  const cards = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
      {rows.map(s => { const isPop = s.type === 'POP'; const u = s.capacity?.usedPercent; return (
        <ListCard key={s.id} icon={<Radio size={18} color="#fff" />} iconBg={isPop ? PRIMARY : T.orange} title={s.name} sub={`${s.popType} · ${s.address.split(',')[0]}`}
          metricLabel={u !== undefined ? 'Used' : 'Type'} metricValue={u !== undefined ? `${u}%` : s.type} metricColor={isPop ? PRIMARY : T.orange} pct={u} onClick={() => onSelect(s)} />
      ); })}
    </div>
  );
  return (
    <ListWorkspace title="Network Sites" count={rows.length} noun="sites" onClose={onClose}
      summary={<SummaryStrip items={[
        { label: 'Sites', value: String(all.length), color: TEXT1 },
        { label: 'Connected', value: String(cnt('Connected')), color: GREEN, dot: GREEN },
        { label: 'Maintenance', value: String(cnt('Maintenance')), color: AMBER, dot: AMBER },
        { label: 'Offline', value: String(cnt('Offline')), color: RED, dot: RED },
        { label: 'Customers', value: String(all.reduce((a, s) => a + (s.customers ?? 0), 0)), color: PRIMARY },
      ]} />}
      chips={<FilterChips value={status} onChange={setStatus} tabs={[
        { id: 'all', label: 'All', count: all.length },
        { id: 'Connected', label: 'Connected', count: cnt('Connected') },
        { id: 'Maintenance', label: 'Maintenance', count: cnt('Maintenance') },
        { id: 'Offline', label: 'Offline', count: cnt('Offline') },
      ]} />}
      table={<TriageTable rows={rows} idOf={s => s.id} columns={columns} defaultSort={{ key: 'status', dir: 'asc' }} onSelect={onSelect} />}
      board={<TriageBoard rows={rows} idOf={s => s.id}
        buckets={[{ key: 'Offline', label: 'Offline', color: RED }, { key: 'Maintenance', label: 'Maintenance', color: AMBER }, { key: 'Connected', label: 'Connected', color: GREEN }]}
        bucketOf={s => s.status}
        sorts={[{ label: 'Used %', cmp: (a, b) => used(b) - used(a) }, { label: 'Customers', cmp: (a, b) => cust(b) - cust(a) }]}
        card={boardCard} onSelect={onSelect} />}
      cards={cards} />
  );
}

// ── Ducts triage list (list view) ──────────────────────────────────
function DuctsList({ onClose }: { onClose?: () => void }) {
  const rows = DUCTS_FOR_LIST;
  const colOf = (t: string) => t === 'submarine' ? T.amber : RED;
  const cap = (c: string) => parseFloat(c) || 0;
  const cnt = (t: string) => rows.filter(d => d.type === t).length;
  const label = (t: string) => t === 'submarine' ? 'Submarine' : 'Terrestrial';

  const columns: TriColumn<typeof rows[number]>[] = [
    { key: 'name', label: 'Cable', text: d => d.name, render: d => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1, whiteSpace: 'nowrap' }}>{d.name}</span>, cmp: (a, b) => a.name.localeCompare(b.name) },
    { key: 'type', label: 'Type', text: d => label(d.type), cmp: (a, b) => a.type.localeCompare(b.type),
      render: d => <span className="inline-flex items-center gap-1.5"><span className="rounded-full" style={{ width: 7, height: 7, background: colOf(d.type) }} /><span style={{ fontSize: 12, color: TEXT2 }}>{label(d.type)}</span></span> },
    { key: 'capacity', label: 'Capacity', align: 'right', text: d => d.capacity, cmp: (a, b) => cap(a.capacity) - cap(b.capacity), render: d => <span style={{ fontSize: 13, fontWeight: 700, color: TEXT1 }}>{d.capacity}</span> },
  ];
  const boardCard = (d: typeof rows[number]) => (
    <div className="rounded-xl px-3 py-2.5" style={{ background: SURFACE, border: `1px solid ${BORDER}`, boxShadow: SHADOW }}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate" style={{ fontSize: 12.5, fontWeight: 700, color: TEXT1 }}>{d.name}</span>
        <span style={{ fontSize: 12, fontWeight: 800, color: colOf(d.type) }}>{d.capacity}</span>
      </div>
    </div>
  );
  const cards = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
      {rows.map((d, i) => { const submarine = d.type === 'submarine'; const col = submarine ? T.amber : RED; return (
        <ListCard key={i} icon={<Cable size={18} color="#fff" />} iconBg={col} title={d.name} sub={submarine ? 'Submarine cable' : 'Terrestrial cable'}
          metricLabel="Capacity" metricValue={d.capacity} metricColor={col} onClick={() => {}} />
      ); })}
    </div>
  );
  return (
    <ListWorkspace title="Cable Ducts" count={rows.length} noun="cables" onClose={onClose}
      summary={<SummaryStrip items={[
        { label: 'Cables', value: String(rows.length), color: TEXT1 },
        { label: 'Submarine', value: String(cnt('submarine')), color: T.amber, dot: T.amber },
        { label: 'Terrestrial', value: String(cnt('terrestrial')), color: RED, dot: RED },
      ]} />}
      table={<TriageTable rows={rows} idOf={d => d.name} columns={columns} defaultSort={{ key: 'capacity', dir: 'desc' }} />}
      board={<TriageBoard rows={rows} idOf={d => d.name}
        buckets={[{ key: 'submarine', label: 'Submarine', color: T.amber }, { key: 'terrestrial', label: 'Terrestrial', color: RED }]}
        bucketOf={d => d.type}
        sorts={[{ label: 'Capacity', cmp: (a, b) => cap(b.capacity) - cap(a.capacity) }, { label: 'Name', cmp: (a, b) => a.name.localeCompare(b.name) }]}
        card={boardCard} />}
      cards={cards} />
  );
}

// ── Country card (card list) ───────────────────────────────────────
function CountryCard({
  country, isSelected, onClick, hideSpark,
}: { country: CountryData; isSelected: boolean; onClick: () => void; hideSpark?: boolean }) {
  const spark = getSparklineData(country.id);
  const growthVal = ((spark[spark.length - 1] - spark[0]) / spark[0] * 100);
  const isPos = growthVal >= 0;
  const sel = isSelected;

  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-2xl transition-all duration-200"
      style={{
        background: sel ? DARK_CARD : SURFACE,
        border: sel ? 'none' : `1px solid ${BORDER}`,
        boxShadow: sel ? '0 8px 32px rgba(27,58,107,0.28)' : SHADOW,
        padding: '14px 16px',
        transform: sel ? 'translateY(-1px)' : 'none',
      }}
    >
      {/* Row 1: name + status dot */}
      <div className="flex items-start justify-between mb-1">
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: sel ? '#FFFFFF' : TEXT1, lineHeight: 1.3 }}>
            {country.name}
          </div>
          <div style={{ fontSize: 11, color: sel ? 'rgba(255,255,255,0.55)' : TEXT3, marginTop: 2 }}>
            {country.continent}
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-full px-2 py-0.5 mt-0.5"
          style={{ background: sel ? 'rgba(255,255,255,0.1)' : `${STATUS_DOT_COLOR[country.status]}18` }}>
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_DOT_COLOR[country.status] }} />
          <span style={{ fontSize: 10, fontWeight: 600, color: sel ? 'rgba(255,255,255,0.75)' : STATUS_DOT_COLOR[country.status] }}>
            {STATUS_LABEL[country.status]}
          </span>
        </div>
      </div>

      {/* Row 2: KPIs + sparkline */}
      <div className="flex items-end justify-between mt-3">
        <div className="flex gap-4">
          <div>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: sel ? 'rgba(255,255,255,0.4)' : TEXT3, marginBottom: 2 }}>
              Facilities
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: sel ? '#FFFFFF' : TEXT1, lineHeight: 1 }}>
              {country.kpis.facilities}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: sel ? 'rgba(255,255,255,0.4)' : TEXT3, marginBottom: 2 }}>
              Revenue
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: sel ? PRIMARY : PRIMARY, lineHeight: 1 }}>
              {country.kpis.revenue}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {!hideSpark && <Sparkline data={spark} color={sel ? 'rgba(255,255,255,0.75)' : PRIMARY} />}
          <div className="flex items-center gap-0.5" style={{ color: sel ? 'rgba(255,255,255,0.8)' : isPos ? GREEN : RED, fontSize: 11, fontWeight: 700 }}>
            {isPos ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {Math.abs(growthVal).toFixed(1)}%
          </div>
        </div>
      </div>
    </button>
  );
}

// ── Country card list (empty state) ──────────────────────────────
function CountryCardList({
  selectedCountry, onCountrySelect, onClose, quick, layout = 'list',
}: {
  selectedCountry: CountryData | null;
  onCountrySelect: (c: CountryData | null) => void;
  onClose?: () => void;
  quick?: QuickFilters;
  layout?: 'map' | 'list';
}) {
  const [filter, setFilter] = useState<'all' | 'active' | 'warning' | 'alert'>('all');
  const [view, setView] = useListView();

  // Region (continent) + global status come from the shared filter bar; the
  // in-panel chips add a status quick-filter. (Capacity/Advanced/Department
  // have no country-level meaning, so they don't touch these rows.)
  const region = quick?.continent ?? 'all';
  const globalStatus = quick?.status ?? 'all';
  const regionList = countries.filter(c =>
    (region === 'all' || c.continent === region) &&
    (globalStatus === 'all' || c.status === globalStatus));
  const list = regionList.filter(c => filter === 'all' || c.status === filter);

  const filterTabs = [
    { id: 'all', label: 'All', count: regionList.length },
    { id: 'active', label: 'Active', count: regionList.filter(c => c.status === 'active').length },
    { id: 'warning', label: 'Warning', count: regionList.filter(c => c.status === 'warning').length },
    { id: 'alert', label: 'Alert', count: regionList.filter(c => c.status === 'alert').length },
  ] as const;

  const selectCountry = (c: CountryData) => onCountrySelect(selectedCountry?.id === c.id ? null : c);

  // Status filter chips — shared by every layout.
  const StatusTabs = (
    <div className="flex flex-wrap gap-1">
      {filterTabs.map(tab => {
        const isActive = filter === tab.id;
        return (
          <button key={tab.id} onClick={() => setFilter(tab.id)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1 transition-all"
            style={{
              background: isActive ? PRIMARY : 'transparent',
              color: isActive ? '#FFFFFF' : TEXT2,
              fontSize: 11, fontWeight: isActive ? 600 : 400,
              border: isActive ? 'none' : `1px solid ${BORDER}`,
            }}>
            {tab.label}
            <span className="rounded-full px-1.5" style={{ fontSize: 9, fontWeight: 700, background: isActive ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.06)', color: isActive ? '#fff' : TEXT3 }}>
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );

  // ── Narrow map side-panel: keep the legacy compact card list ──
  if (layout === 'map') {
    const sorted = [...list].sort((a, b) => b.kpis.facilities - a.kpis.facilities);
    return (
      <div className="flex flex-col h-full" style={{ background: BG }}>
        <div className="flex items-center justify-between px-4 pt-4 pb-3" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: TEXT1 }}>Network Locations</div>
            <div style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{regionList.length} countries</div>
          </div>
          {onClose && (
            <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
              <X size={13} style={{ color: TEXT3 }} />
            </button>
          )}
        </div>
        <div className="px-3 py-2.5" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>{StatusTabs}</div>
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pt-3 pb-4">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
            {sorted.map(country => (
              <CountryCard key={country.id} country={country} isSelected={selectedCountry?.id === country.id} onClick={() => selectCountry(country)} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Full-width list view: Table / Board / Cards ──
  const cardsSorted = [...list].sort((a, b) =>
    (SEVERITY_ORDER[a.status] - SEVERITY_ORDER[b.status]) || (b.kpis.facilities - a.kpis.facilities));

  return (
    <div className="flex flex-col h-full" style={{ background: BG }}>
      {/* Header: title + mode toggle */}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
        <div className="min-w-0">
          <div style={{ fontSize: 15, fontWeight: 700, color: TEXT1 }}>Network Locations</div>
          <div style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{regionList.length} countries{region !== 'all' ? ` · ${region}` : ''}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ModeToggle value={view} onChange={setView} />
          {onClose && (
            <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
              <X size={13} style={{ color: TEXT3 }} />
            </button>
          )}
        </div>
      </div>

      {/* Summary strip — reflects the region set so the status breakdown stays
          meaningful even while a status chip narrows the table below. */}
      <div className="px-4 py-2.5" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
        <LocationsSummary list={regionList} />
      </div>

      {/* Status filter chips */}
      <div className="px-4 py-2.5" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>{StatusTabs}</div>

      {/* Content */}
      <div className="flex-1 min-h-0 flex flex-col px-4 pt-3 pb-4">
        {view === 'table' && <LocationsTable list={list} selectedId={selectedCountry?.id} onSelect={selectCountry} />}
        {view === 'board' && (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <LocationsBoard list={list} selectedId={selectedCountry?.id} onSelect={selectCountry} />
          </div>
        )}
        {view === 'cards' && (
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
              {cardsSorted.map(country => (
                <CountryCard key={country.id} country={country} isSelected={selectedCountry?.id === country.id} hideSpark onClick={() => selectCountry(country)} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Tab content components ────────────────────────────────────────
function OverviewTab({ timezone, description, kpis }: {
  name: string; timezone?: string; description: string;
  kpis: { facilities: number; employees: number; projects: number; revenue: string }; status: LocationStatus;
}) {
  const data = getMonthlyData(kpis.facilities, kpis.revenue);
  return (
    <div className="space-y-3">
      <div className="rounded-xl p-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
        <p style={{ fontSize: 12, color: TEXT2, lineHeight: 1.6 }}>{description}</p>
      </div>
      <div>
        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: TEXT3, marginBottom: 8, fontWeight: 600 }}>Monthly Facilities</div>
        <ResponsiveContainer width="100%" height={90}>
          <ComposedChart data={data.filter((_, i) => i % 2 === 0)} margin={{ top: 2, right: 0, left: -22, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fontSize: 9, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 9, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_TOOLTIP} />
            <Bar name="Facilities" dataKey="facilities" fill={PRIMARY} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div>
        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: TEXT3, marginBottom: 6, fontWeight: 600 }}>Revenue Trend</div>
        <div className="flex items-end gap-0.5 h-10">
          {data.filter((_, i) => i % 2 === 0).map((d, i, arr) => {
            const max = Math.max(...arr.map(x => x.revenue));
            const pct = max > 0 ? (d.revenue / max) * 100 : 50;
            return (
              <div key={d.month} className="flex-1 flex flex-col justify-end">
                <div className="w-full rounded-t-sm" style={{ height: `${pct}%`, background: GREEN, opacity: 0.75, minHeight: 3 }} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Time Zone', value: timezone || 'UTC' },
          { label: 'Utilization', value: '87%' },
          { label: 'Growth', value: '+12% YoY' },
          { label: 'Top Region', value: 'Metro Area' },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl px-3 py-2" style={{ background: BG, border: `1px solid ${BORDER}` }}>
            <div style={{ fontSize: 9, color: TEXT3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
            <div style={{ fontSize: 12, color: TEXT1, fontWeight: 600, marginTop: 2 }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AssetsTab({ kpis }: { kpis: { facilities: number } }) {
  const assets = [
    { name: 'Office Buildings', count: Math.round(kpis.facilities * 0.45), value: '$12.4M', ok: true },
    { name: 'Warehouses', count: Math.round(kpis.facilities * 0.25), value: '$8.2M', ok: true },
    { name: 'Data Centers', count: Math.round(kpis.facilities * 0.12), value: '$22.5M', ok: true },
    { name: 'Research Labs', count: Math.round(kpis.facilities * 0.08), value: '$5.1M', ok: false },
    { name: 'Vehicle Fleet', count: Math.round(kpis.facilities * 0.1) * 8, value: '$3.8M', ok: true },
    { name: 'IT Equipment', count: Math.round(kpis.facilities * 0.1) * 50, value: '$7.9M', ok: true },
  ];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { icon: Building2, label: 'Buildings', value: Math.round(kpis.facilities * 0.7) },
          { icon: Package, label: 'Equipment', value: Math.round(kpis.facilities * 12) },
          { icon: Cpu, label: 'IT Assets', value: Math.round(kpis.facilities * 28) },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl p-2.5 text-center" style={{ background: `${PRIMARY}0F`, border: `1px solid ${PRIMARY}22` }}>
            <Icon size={14} color={PRIMARY} className="mx-auto mb-1" />
            <div style={{ fontSize: 14, color: TEXT1, fontWeight: 700 }}>{value.toLocaleString()}</div>
            <div style={{ fontSize: 9, color: TEXT3, fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>
      {assets.map(asset => (
        <div key={asset.name} className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer" style={{ border: `1px solid ${BORDER}` }}>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-6 rounded-full" style={{ background: asset.ok ? GREEN : '#F59E0B' }} />
            <span style={{ fontSize: 12, color: TEXT1 }}>{asset.name}</span>
          </div>
          <div className="flex items-center gap-3">
            <span style={{ fontSize: 11, color: TEXT3 }}>{asset.count.toLocaleString()} units</span>
            <span style={{ fontSize: 12, color: GREEN, fontWeight: 600 }}>{asset.value}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function FacilitiesTab({ facilities }: { facilities: { name: string; type: string; status: string }[] }) {
  if (!facilities || facilities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10" style={{ color: TEXT3 }}>
        <Building2 size={26} className="mb-2 opacity-40" />
        <p style={{ fontSize: 13 }}>No facility data</p>
        <p style={{ fontSize: 11, marginTop: 2 }}>Select a city to view</p>
      </div>
    );
  }
  const typeColors: Record<string, string> = { Office: PRIMARY, Campus: GREEN, 'Data Center': '#8B5CF6', Warehouse: '#F59E0B', 'R&D': '#06B6D4', Studio: '#EC4899' };
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2 mb-3">
        {[
          { label: 'Total', value: facilities.length, color: PRIMARY },
          { label: 'Active', value: facilities.filter(f => f.status === 'Active').length, color: GREEN },
          { label: 'Alert', value: facilities.filter(f => f.status !== 'Active').length, color: RED },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl px-3 py-2 text-center" style={{ background: BG, border: `1px solid ${BORDER}` }}>
            <div style={{ fontSize: 18, color, fontWeight: 800 }}>{value}</div>
            <div style={{ fontSize: 9, color: TEXT3, fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>
      {facilities.map((f, i) => (
        <div key={i} className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer" style={{ border: `1px solid ${BORDER}` }}>
          <div className="flex items-center gap-2.5">
            <div className="w-1.5 h-7 rounded-full" style={{ background: typeColors[f.type] || TEXT3 }} />
            <div>
              <div style={{ fontSize: 12, color: TEXT1 }}>{f.name}</div>
              <div style={{ fontSize: 10, color: TEXT3 }}>{f.type}</div>
            </div>
          </div>
          <span className="rounded-full px-2 py-0.5" style={{ fontSize: 10, fontWeight: 600, background: f.status === 'Active' ? `${GREEN}18` : `${RED}18`, color: f.status === 'Active' ? GREEN : f.status === 'Alert' ? RED : '#F59E0B' }}>
            {f.status}
          </span>
        </div>
      ))}
    </div>
  );
}

function EmployeesTab({ employees, total }: { employees: { department: string; count: number }[]; total: number }) {
  if (!employees || employees.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10" style={{ color: TEXT3 }}>
        <Users size={26} className="mb-2 opacity-40" />
        <p style={{ fontSize: 13 }}>No employee data</p>
        <p style={{ fontSize: 11, marginTop: 2 }}>Select a city to view</p>
      </div>
    );
  }
  const chartData = employees.map((e, i) => ({ name: e.department, value: e.count, color: PIE_COLORS[i % PIE_COLORS.length] }));
  return (
    <div className="space-y-3">
      <ResponsiveContainer width="100%" height={140}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={40} outerRadius={62} paddingAngle={2} dataKey="value" isAnimationActive={false}>
            {chartData.map((_, i) => <Cell key={`pc-${i}`} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
          </Pie>
          <Tooltip contentStyle={{ background: SURFACE, border: `1px solid ${BORDER}`, borderRadius: 8, fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="space-y-2">
        {employees.map((dept, i) => {
          const pct = total > 0 ? Math.round((dept.count / total) * 100) : 0;
          return (
            <div key={dept.department} className="flex items-center gap-2.5">
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
              <div className="flex-1">
                <div className="flex justify-between mb-0.5">
                  <span style={{ fontSize: 11, color: TEXT2 }}>{dept.department}</span>
                  <span style={{ fontSize: 11, color: TEXT1, fontWeight: 600 }}>{dept.count.toLocaleString()}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.07)' }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: PIE_COLORS[i % PIE_COLORS.length] }} />
                </div>
              </div>
              <span style={{ fontSize: 10, color: TEXT3, width: 28, textAlign: 'right' }}>{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReportsTab({ locationName }: { locationName: string }) {
  const reports = [
    { name: 'Q2 2026 Operations Report', date: 'Jun 15, 2026', type: 'Operations', size: '2.4 MB' },
    { name: 'Annual Facility Audit 2025', date: 'Jan 30, 2026', type: 'Audit', size: '5.8 MB' },
    { name: 'Employee Performance Review', date: 'Mar 20, 2026', type: 'HR', size: '1.2 MB' },
    { name: 'Regional Compliance Report', date: 'Apr 5, 2026', type: 'Compliance', size: '3.1 MB' },
    { name: 'Logistics Efficiency Analysis', date: 'May 12, 2026', type: 'Logistics', size: '4.5 MB' },
  ];
  const tc: Record<string, string> = { Operations: PRIMARY, Audit: '#8B5CF6', HR: '#EC4899', Compliance: '#F59E0B', Logistics: RED };
  return (
    <div className="space-y-2">
      <div style={{ fontSize: 11, color: TEXT3, marginBottom: 8 }}>{reports.length} reports for {locationName}</div>
      {reports.map((r, i) => (
        <div key={i} className="flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors" style={{ border: `1px solid ${BORDER}` }}>
          <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5" style={{ background: `${tc[r.type]}18` }}>
            <FileText size={12} color={tc[r.type]} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="truncate" style={{ fontSize: 12, color: TEXT1 }}>{r.name}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="rounded px-1.5 py-0.5" style={{ fontSize: 9, fontWeight: 700, background: `${tc[r.type]}18`, color: tc[r.type] }}>{r.type}</span>
              <span style={{ fontSize: 10, color: TEXT3 }}>{r.date}</span>
              <span style={{ fontSize: 10, color: TEXT3, opacity: 0.6 }}>{r.size}</span>
            </div>
          </div>
          <ChevronRight size={12} style={{ color: TEXT3 }} className="shrink-0 mt-1" />
        </div>
      ))}
    </div>
  );
}

function AnalyticsTab({ kpis, employees }: {
  kpis: { facilities: number; employees: number; projects: number; revenue: string };
  employees: { department: string; count: number }[];
}) {
  const [chart, setChart] = useState<'revenue' | 'dept'>('revenue');
  const monthlyData = getMonthlyData(kpis.facilities, kpis.revenue);
  const last6 = monthlyData.slice(-6);
  const deptData = employees.length > 0
    ? employees.map((e, i) => ({ name: e.department, count: e.count, fill: PIE_COLORS[i % PIE_COLORS.length] }))
    : [
        { name: 'Engineering', count: Math.round(kpis.employees * 0.38), fill: PRIMARY },
        { name: 'Operations', count: Math.round(kpis.employees * 0.22), fill: GREEN },
        { name: 'Sales', count: Math.round(kpis.employees * 0.20), fill: '#F59E0B' },
        { name: 'Finance', count: Math.round(kpis.employees * 0.12), fill: '#8B5CF6' },
        { name: 'HR', count: Math.round(kpis.employees * 0.08), fill: RED },
      ];
  const perf = [
    { metric: 'Occupancy', value: 87, target: 85 },
    { metric: 'Uptime', value: 99.2, target: 99 },
    { metric: 'Satisfaction', value: 91, target: 90 },
    { metric: 'Efficiency', value: 82, target: 80 },
  ];
  return (
    <div className="space-y-3">
      <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${BORDER}` }}>
        {(['revenue', 'dept'] as const).map(t => (
          <button key={t} onClick={() => setChart(t)} className="flex-1 py-1.5 transition-colors"
            style={{ fontSize: 11, fontWeight: chart === t ? 700 : 400, background: chart === t ? PRIMARY : BG, color: chart === t ? '#FFF' : TEXT2 }}>
            {t === 'revenue' ? 'Revenue' : 'Departments'}
          </button>
        ))}
      </div>
      {chart === 'revenue' ? (
        <ResponsiveContainer width="100%" height={100}>
          <ComposedChart data={last6} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fontSize: 9, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 9, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_TOOLTIP} />
            <Line name="Revenue" type="monotone" dataKey="revenue" stroke={PRIMARY} strokeWidth={2.5} dot={{ r: 3, fill: PRIMARY, strokeWidth: 0 }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer width="100%" height={100}>
          <ComposedChart data={deptData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fontSize: 8, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 9, fill: TEXT3 }} tickLine={false} axisLine={false} />
            <Tooltip {...CHART_TOOLTIP} />
            <Bar name="Headcount" dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {deptData.map((e, i) => <Cell key={`dc-${i}`} fill={e.fill} />)}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
      )}
      <div className="space-y-2">
        {perf.map(({ metric, value, target }) => (
          <div key={metric}>
            <div className="flex justify-between mb-1">
              <span style={{ fontSize: 11, color: TEXT2 }}>{metric}</span>
              <div className="flex items-center gap-2">
                <span style={{ fontSize: 10, color: TEXT3 }}>Target {target}%</span>
                <span style={{ fontSize: 11, color: TEXT1, fontWeight: 700 }}>{value}%</span>
              </div>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.07)' }}>
              <div className="h-full rounded-full" style={{ width: `${value}%`, background: value >= target ? GREEN : '#F59E0B' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Routes panels (compact, themed) ──────────────────────────────
const CAPACITY_ROWS = [
  { color: '#FF9800', free: '300G', total: '300G', sites: 25 },
  { color: '#2B7EF6', free: '150G', total: '700G', sites: 8  },
  { color: '#00C48C', free: '200G', total: '500G', sites: 14 },
  { color: '#00BCD4', free: '420G', total: '500G', sites: 14 },
];

function RoutesOverallPanel({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex flex-col h-full" style={{ background: SURFACE }}>
      <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: TEXT1 }}>Statistical — Overall</div>
          <div style={{ fontSize: 10, color: TEXT3, marginTop: 1 }}>Routes network overview</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
            <X size={13} style={{ color: TEXT3 }} />
          </button>
        )}
      </div>
      <div className="px-3 py-3 space-y-3 overflow-y-auto custom-scrollbar flex-1">
        {/* Capacity rows */}
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${BORDER}` }}>
          <div className="grid gap-x-3 px-3 py-2" style={{ gridTemplateColumns: '20px 1fr 32px', background: BG }}>
            <span /><span style={{ fontSize: 9, color: TEXT3, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Free / Total</span>
            <span style={{ fontSize: 9, color: TEXT3, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right' }}>Sites</span>
          </div>
          {CAPACITY_ROWS.map((row, i) => (
            <div key={i} className="grid items-center gap-x-3 px-3 py-2" style={{ gridTemplateColumns: '20px 1fr 32px', borderTop: `1px solid ${BORDER}` }}>
              <div className="h-3 w-3 rounded" style={{ background: row.color }} />
              <span style={{ fontSize: 12, color: TEXT1, fontWeight: 600 }}>{row.free}/{row.total}</span>
              <span style={{ fontSize: 13, color: TEXT1, fontWeight: 800, textAlign: 'right' }}>{String(row.sites).padStart(2, '0')}</span>
            </div>
          ))}
        </div>
        {/* Cable info */}
        <div className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: BG, border: `1px solid ${BORDER}` }}>
          <div><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700 }}>CABLE TYPE</div><div style={{ fontSize: 12, color: TEXT1, fontWeight: 700, marginTop: 1 }}>G.655 LEAF</div></div>
          <div style={{ width: 1, height: 24, background: BORDER }} />
          <div><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700 }}>LENGTH</div><div style={{ fontSize: 12, color: TEXT1, fontWeight: 700, marginTop: 1 }}>7 km</div></div>
        </div>
        {/* Statistics */}
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${BORDER}` }}>
          <div className="px-3 py-2" style={{ background: BG, borderBottom: `1px solid ${BORDER}` }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: TEXT1 }}>Statistics — Selection</span>
          </div>
          <div className="px-3 py-3 space-y-2.5">
            {[
              { label: 'Fiber', items: [{ color: PRIMARY, value: '12', pct: '30%' }, { color: GREEN, value: '09', pct: '65%' }] },
              { label: 'Capacity', items: [{ color: '#F59E0B', value: '228G', pct: '18%' }, { color: PRIMARY, value: '4800G', pct: '82%' }] },
            ].map(row => (
              <div key={row.label} className="flex items-center justify-between">
                <span style={{ fontSize: 10, color: TEXT2 }}>{row.label}</span>
                <div className="flex gap-1">
                  {row.items.map((it, j) => (
                    <div key={j} className="rounded-lg px-2 py-1 text-center" style={{ background: it.color, minWidth: 46 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#fff' }}>{it.value}</div>
                      <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.75)' }}>{it.pct}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <span style={{ fontSize: 10, color: TEXT2 }}>Customers</span>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold" style={{ background: '#F97316', fontSize: 12 }}>26</div>
            </div>
            <div>
              <span style={{ fontSize: 10, color: TEXT2, display: 'block', marginBottom: 6 }}>Services</span>
              <div className="flex gap-2">
                {[{ label: 'POP', count: 26, color: PRIMARY }, { label: 'ILA', count: 278, color: '#F97316' }].map(s => (
                  <div key={s.label} className="flex-1 flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: `${s.color}12`, border: `1px solid ${s.color}25` }}>
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-white font-bold" style={{ background: s.color, fontSize: 10 }}>{s.count}</div>
                    <span style={{ fontSize: 10, color: s.color, fontWeight: 700 }}>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RoutesSelectionPanel({ country, onClose }: { country: CountryData; onClose?: () => void }) {
  const totalG = Math.round(country.kpis.facilities * 4);
  const usedPct = Math.min(95, 40 + Math.round(country.kpis.employees / 200));
  const freePct = 100 - usedPct;
  return (
    <div className="flex flex-col h-full" style={{ background: SURFACE }}>
      <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: TEXT1 }}>Statistics — Selection</div>
          <div style={{ fontSize: 10, color: TEXT3, marginTop: 1 }}>{country.name}</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
            <X size={13} style={{ color: TEXT3 }} />
          </button>
        )}
      </div>
      <div className="px-3 py-3 space-y-3 overflow-y-auto custom-scrollbar flex-1">
        <div className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: BG, border: `1px solid ${BORDER}` }}>
          <div className="flex-1"><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700 }}>CABLE TYPE</div><div style={{ fontSize: 12, color: TEXT1, fontWeight: 700, marginTop: 1 }}>G.655 LEAF</div></div>
          <div style={{ width: 1, height: 24, background: BORDER }} />
          <div><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700 }}>LENGTH</div><div style={{ fontSize: 12, color: TEXT1, fontWeight: 700, marginTop: 1 }}>7 km</div></div>
        </div>
        <div className="rounded-xl px-3 py-2.5" style={{ background: BG, border: `1px solid ${BORDER}` }}>
          <div className="flex items-center gap-2">
            <div className="flex-1"><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700, marginBottom: 4 }}>A — END</div>
              <div className="rounded-lg px-2 py-1 text-center font-bold" style={{ background: PRIMARY, color: '#fff', fontSize: 12 }}>CPZ001</div></div>
            <div style={{ color: TEXT3, fontSize: 16 }}>→</div>
            <div className="flex-1"><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700, marginBottom: 4, textAlign: 'right' }}>Z — END</div>
              <div className="rounded-lg px-2 py-1 text-center font-bold" style={{ background: PRIMARY, color: '#fff', fontSize: 12 }}>KLN001</div></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[{ label: 'Customers', value: country.kpis.projects, color: '#F97316' }, { label: 'Services', value: country.kpis.employees, color: PRIMARY }].map(s => (
            <div key={s.label} className="rounded-xl p-3 text-center" style={{ background: `${s.color}10`, border: `1px solid ${s.color}22` }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.value.toLocaleString()}</div>
              <div style={{ fontSize: 10, color: s.color, fontWeight: 600 }}>{s.label}</div>
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontSize: 10, color: TEXT2, fontWeight: 600, marginBottom: 8 }}>CAPACITY</div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Total', val: `${totalG}G`, bg: BG, color: TEXT1, border: BORDER },
              { label: 'Free', val: `${Math.round(totalG * freePct / 100)}G`, sub: `${freePct}%`, bg: `${GREEN}14`, color: GREEN, border: `${GREEN}28` },
              { label: 'Used', val: `${Math.round(totalG * usedPct / 100)}G`, sub: `${usedPct}%`, bg: '#FEF3C7', color: '#D97706', border: '#FDE68A' },
            ].map(c => (
              <div key={c.label} className="rounded-xl p-2.5 text-center" style={{ background: c.bg, border: `1px solid ${c.border}` }}>
                <div style={{ fontSize: 9, color: TEXT3, fontWeight: 700, marginBottom: 2 }}>{c.label}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: c.color }}>{c.val}</div>
                {c.sub && <div style={{ fontSize: 9, color: c.color, opacity: 0.8 }}>{c.sub}</div>}
              </div>
            ))}
          </div>
          <div className="mt-2 h-2 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.08)' }}>
            <div className="h-full rounded-full" style={{ width: `${usedPct}%`, background: `linear-gradient(90deg, ${GREEN}, #F59E0B)` }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[{ label: 'POP', count: Math.max(1, Math.round(country.kpis.facilities / 8)), color: PRIMARY }, { label: 'ILA', count: Math.max(1, Math.round(country.kpis.facilities / 12)), color: '#F97316' }].map(n => (
            <div key={n.label} className="rounded-xl p-3 flex items-center gap-2" style={{ background: `${n.color}10`, border: `1px solid ${n.color}22` }}>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold" style={{ background: n.color, fontSize: 13 }}>{n.count}</div>
              <span style={{ fontSize: 11, color: n.color, fontWeight: 700 }}>{n.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Shared panel header ──────────────────────────────────────────
function PanelHead({ title, sub, onClose, onBack }: { title: string; sub?: string; onClose?: () => void; onBack?: () => void }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
      <div className="flex items-center gap-2 min-w-0">
        {onBack && (
          <button onClick={onBack} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors shrink-0">
            <ChevronRight size={14} style={{ color: TEXT2, transform: 'rotate(180deg)' }} />
          </button>
        )}
        <div className="min-w-0">
          <div className="truncate" style={{ fontSize: 14.5, fontWeight: 700, color: TEXT1 }}>{title}</div>
          {sub && <div className="truncate" style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{sub}</div>}
        </div>
      </div>
      {onClose && (
        <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors shrink-0">
          <X size={14} style={{ color: TEXT3 }} />
        </button>
      )}
    </div>
  );
}

// ── Route deep-dive (Level-2) ────────────────────────────────────
function RouteDetailPanel({ route, onClose, onBack }: { route: RouteProps; onClose?: () => void; onBack?: () => void }) {
  const u = (UTIL as any)[route.utilization] || UTIL.low;
  const pct = utilPct(route.utilization, route.name);
  const [free, total] = route.capacity.includes('/') ? route.capacity.split('/') : ['—', route.capacity];
  // Derived inventory (deterministic from name length so it feels stable)
  const fibres = 8 + (route.name.length % 8);
  const customers = 6 + (route.name.length % 20);
  const services = ['Wavelength 100G', 'Ethernet', 'Colocation', 'Fibre'].slice(0, 2 + (route.name.length % 3));
  const reasons = pct >= 70
    ? [`${pct}% capacity utilised`, `${Math.max(1, customers % 5)} high-priority services`, 'Limited spare fibre pairs']
    : pct >= 30 ? [`${pct}% capacity utilised`, 'Healthy headroom remaining'] : [`Only ${pct}% utilised`, 'Plenty of spare capacity'];

  return (
    <div className="flex flex-col h-full" style={{ background: SURFACE }}>
      <PanelHead title={route.name} sub={`${route.type} route · ${route.length}`} onClose={onClose} onBack={onBack} />
      <div className="px-3 py-3 space-y-3 overflow-y-auto custom-scrollbar flex-1">
        {/* Hero capacity card */}
        <div className="rounded-2xl p-4" style={{ background: DARK_CARD }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="rounded-md px-2 py-0.5" style={{ background: u.color, color: '#fff', fontSize: 10, fontWeight: 700 }}>{u.short}</span>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>{route.type}</span>
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, color: '#fff' }}>{pct}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden mb-1.5" style={{ background: 'rgba(255,255,255,0.15)' }}>
            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: u.color }} />
          </div>
          <div className="flex justify-between" style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>
            <span>Free {free}</span><span>Total {total}</span>
          </div>
        </div>

        {/* A → Z */}
        <div className="rounded-xl px-3 py-3" style={{ background: BG, border: `1px solid ${BORDER}` }}>
          <div className="flex items-center gap-2">
            <div className="flex-1"><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700, marginBottom: 4 }}>A — END</div>
              <div className="rounded-lg px-2 py-1.5 text-center font-bold" style={{ background: PRIMARY, color: '#fff', fontSize: 12 }}>{route.aEnd}</div></div>
            <ArrowRight size={16} style={{ color: TEXT3 }} />
            <div className="flex-1"><div style={{ fontSize: 9, color: TEXT3, fontWeight: 700, marginBottom: 4, textAlign: 'right' }}>Z — END</div>
              <div className="rounded-lg px-2 py-1.5 text-center font-bold" style={{ background: PRIMARY, color: '#fff', fontSize: 12 }}>{route.zEnd}</div></div>
          </div>
        </div>

        {/* Inventory */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Fibres', value: fibres, color: PRIMARY },
            { label: 'Customers', value: customers, color: T.orange },
            { label: 'Length', value: route.length, color: GREEN },
          ].map(s => (
            <div key={s.label} className="rounded-xl p-2.5 text-center" style={{ background: `${s.color}10`, border: `1px solid ${s.color}22` }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 9, color: TEXT3, fontWeight: 600 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Services */}
        <div>
          <div style={{ fontSize: 10, color: TEXT2, fontWeight: 700, marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Services on route</div>
          <div className="flex flex-wrap gap-1.5">
            {services.map((svc, i) => (
              <span key={i} className="rounded-md px-2.5 py-1 text-white" style={{ fontSize: 11, fontWeight: 500, background: i === 0 ? T.green : i === 1 ? T.cyan : T.purple }}>{svc}</span>
            ))}
          </div>
        </div>

        {/* Explainability */}
        <div className="rounded-xl p-3" style={{ background: u.soft, border: `1px solid ${u.color}33` }}>
          <div className="flex items-center gap-1.5 mb-2">
            <Info size={13} style={{ color: u.color }} />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: u.color }}>Quick insights</span>
          </div>
          <ul className="space-y-1">
            {reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-1.5" style={{ fontSize: 11.5, color: TEXT2 }}>
                <span className="mt-1.5 w-1 h-1 rounded-full shrink-0" style={{ background: u.color }} />{r}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ── Site deep-dive (Level-2) ─────────────────────────────────────
function SiteDetailPanel({ site, onClose, onBack }: { site: NetworkSite; onClose?: () => void; onBack?: () => void }) {
  const statusColor = site.status === 'Connected' ? GREEN : site.status === 'Maintenance' ? T.amber : RED;
  return (
    <div className="flex flex-col h-full" style={{ background: SURFACE }}>
      <PanelHead title={site.name} sub={site.address} onClose={onClose} onBack={onBack} />
      <div className="px-3 py-3 space-y-3 overflow-y-auto custom-scrollbar flex-1">
        <div className="flex items-center gap-2">
          <span className="rounded-md px-2 py-0.5" style={{ background: site.type === 'POP' ? T.primarySoft : '#FFEDD5', color: site.type === 'POP' ? PRIMARY : T.orange, fontSize: 11, fontWeight: 700 }}>{site.type}</span>
          <span className="rounded-md px-2 py-0.5 flex items-center gap-1.5" style={{ background: `${statusColor}1A`, color: statusColor, fontSize: 11, fontWeight: 600 }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: statusColor }} />{site.status}
          </span>
          <span className="ml-auto" style={{ fontSize: 11, color: TEXT3 }}>{site.popType}</span>
        </div>

        {site.capacity && (
          <div className="rounded-2xl p-4" style={{ background: DARK_CARD }}>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Capacity</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Total', value: site.capacity.total, color: '#fff' },
                { label: `Free ${site.capacity.freePercent}%`, value: site.capacity.free, color: T.green },
                { label: `Used ${site.capacity.usedPercent}%`, value: site.capacity.used, color: T.amber },
              ].map(c => (
                <div key={c.label} className="rounded-xl p-2.5 text-center" style={{ background: 'rgba(255,255,255,0.07)' }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: c.color }}>{c.value}</div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.6)' }}>{c.label}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.15)' }}>
              <div className="h-full rounded-full" style={{ width: `${site.capacity.usedPercent}%`, background: `linear-gradient(90deg, ${T.green}, ${T.amber})` }} />
            </div>
          </div>
        )}

        {site.customers !== undefined && (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl p-3 text-center" style={{ background: `${T.orange}10`, border: `1px solid ${T.orange}22` }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: T.orange }}>{site.customers}</div>
              <div style={{ fontSize: 10, color: TEXT3, fontWeight: 600 }}>Customers</div>
            </div>
            <div className="rounded-xl p-3 text-center" style={{ background: `${PRIMARY}10`, border: `1px solid ${PRIMARY}22` }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: PRIMARY }}>{site.services.length}</div>
              <div style={{ fontSize: 10, color: TEXT3, fontWeight: 600 }}>Services</div>
            </div>
          </div>
        )}

        <div>
          <div style={{ fontSize: 10, color: TEXT2, fontWeight: 700, marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Services</div>
          <div className="flex flex-wrap gap-1.5">
            {site.services.map((svc, i) => (
              <span key={i} className="rounded-md px-2.5 py-1 text-white" style={{ fontSize: 11, fontWeight: 500, background: [T.green, T.cyan, T.purple, PRIMARY][i % 4] }}>{svc}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Image #2 style cards ─────────────────────────────────────────
function ListCard({ icon, iconBg, title, sub, metricLabel, metricValue, metricColor, pct, spark, onClick }: {
  icon: React.ReactNode; iconBg: string; title: string; sub: string;
  metricLabel: string; metricValue: string; metricColor: string; pct?: number; spark?: number[]; onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="w-full text-left rounded-2xl transition-all duration-150 hover:-translate-y-0.5"
      style={{ background: SURFACE, border: `1px solid ${BORDER}`, boxShadow: SHADOW, padding: '13px 14px' }}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: iconBg }}>{icon}</div>
        <div className="flex-1 min-w-0">
          <div className="truncate" style={{ fontSize: 13.5, fontWeight: 700, color: TEXT1 }}>{title}</div>
          <div className="truncate" style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{sub}</div>
        </div>
        {spark && <div className="shrink-0"><Sparkline data={spark} color={metricColor} /></div>}
      </div>
      <div className="flex items-center gap-3 mt-3">
        {pct !== undefined && (
          <div className="flex-1">
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#EAEEF5' }}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: metricColor }} />
            </div>
          </div>
        )}
        <div className="text-right shrink-0">
          <div style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: TEXT3 }}>{metricLabel}</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: metricColor, lineHeight: 1.1 }}>{metricValue}</div>
        </div>
      </div>
    </button>
  );
}

function ListShell({ title, count, noun, onClose, children }: { title: string; count: number; noun: string; onClose?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-full" style={{ background: BG }}>
      <div className="flex items-center justify-between px-4 pt-4 pb-3" style={{ background: SURFACE, borderBottom: `1px solid ${BORDER}` }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: TEXT1 }}>{title}</div>
          <div style={{ fontSize: 11, color: TEXT3, marginTop: 1 }}>{count} {noun}</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
            <X size={13} style={{ color: TEXT3 }} />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pt-3 pb-4">
        {/* Responsive grid: 1 column in the narrow side panel, packs more
            columns as the container widens (full-width list view). */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, alignItems: 'start' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

// ── Main LeftPanel ─────────────────────────────────────────────────
const TABS = ['Overview', 'Assets', 'Facilities', 'Employees', 'Reports', 'Analytics'];

export function LeftPanel({
  focus, selectedCountry, selectedState, selectedCity,
  selectedRoute, selectedSite, quick, department,
  breadcrumbs, onClose, layout = 'list', mapView, onCountrySelect, onRouteSelect, onSiteSelect,
}: LeftPanelProps) {
  const [activeTab, setActiveTab] = useState('Overview');
  const [salesTier, setSalesTier] = useState<SalesTier>('premium');

  // ── Deep dives (Level-2) take priority ──
  if (selectedRoute) return <RouteDetailPanel route={selectedRoute} onClose={onClose} onBack={() => onRouteSelect?.(null)} />;
  if (selectedSite) return <SiteDetailPanel site={selectedSite} onClose={onClose} onBack={() => onSiteSelect?.(null)} />;

  // ── Focus-aware card lists when nothing is selected ──
  if (!selectedCountry && !selectedState && !selectedCity) {
    if (focus === 'routes') {
      const all = ROUTES_FOR_LIST;
      const list = all.filter(r => quick.capacity === 'all' || r.utilization === quick.capacity);
      // Full-width list view → operations triage (Table / Board / Cards).
      if (layout === 'list')
        return <RoutesList quick={quick} onSelect={r => onRouteSelect?.(r)} onClose={onClose} />;
      return (
        <ListShell title="Network Routes" count={list.length} noun="routes" onClose={onClose}>
          {list.map((r, i) => {
            const u = (UTIL as any)[r.utilization] || UTIL.low; const pct = utilPct(r.utilization, r.name);
            return <ListCard key={i} icon={<Zap size={18} color="#fff" />} iconBg={u.color} title={r.name} sub={`${r.aEnd} → ${r.zEnd} · ${r.length}`}
              metricLabel="Utilised" metricValue={`${pct}%`} metricColor={u.color} pct={pct} onClick={() => onRouteSelect?.(r)} />;
          })}
        </ListShell>
      );
    }
    if (focus === 'sites') {
      const list = NETWORK_SITES;
      if (layout === 'list')
        return <SitesList onSelect={s => onSiteSelect?.(s)} onClose={onClose} />;
      return (
        <ListShell title="Network Sites" count={list.length} noun="sites" onClose={onClose}>
          {list.map(s => {
            const isPop = s.type === 'POP'; const used = s.capacity?.usedPercent;
            return <ListCard key={s.id} icon={<Radio size={18} color="#fff" />} iconBg={isPop ? PRIMARY : T.orange} title={s.name} sub={`${s.popType} · ${s.address.split(',')[0]}`}
              metricLabel={used !== undefined ? 'Used' : 'Type'} metricValue={used !== undefined ? `${used}%` : s.type} metricColor={isPop ? PRIMARY : T.orange} pct={used} onClick={() => onSiteSelect?.(s)} />;
          })}
        </ListShell>
      );
    }
    if (focus === 'ducts') {
      const list = DUCTS_FOR_LIST;
      if (layout === 'list')
        return <DuctsList onClose={onClose} />;
      return (
        <ListShell title="Cable Ducts" count={list.length} noun="cables" onClose={onClose}>
          {list.map((d, i) => {
            const submarine = d.type === 'submarine'; const col = submarine ? T.amber : RED;
            return <ListCard key={i} icon={<Cable size={18} color="#fff" />} iconBg={col} title={d.name} sub={submarine ? 'Submarine cable' : 'Terrestrial cable'}
              metricLabel="Capacity" metricValue={d.capacity} metricColor={col} onClick={() => {}} />;
          })}
        </ListShell>
      );
    }
    return (
      <CountryCardList
        selectedCountry={selectedCountry}
        onCountrySelect={onCountrySelect || (() => {})}
        onClose={onClose}
        quick={quick}
        layout={layout}
      />
    );
  }

  // Location selected
  const name = selectedCity?.name || selectedState?.name || selectedCountry?.name || '';
  const countryName = selectedCountry?.name || name;

  // ── Sales department: customer tiers + services table ──
  if (department === 'sales') {
    const rows = SALES_DATA[salesTier];
    return (
      <div className="flex flex-col h-full overflow-hidden" style={{ background: SURFACE }}>
        <PanelHead title={countryName} sub="Sales — customer tiers" onBack={onCountrySelect ? () => onCountrySelect(null) : undefined} onClose={onClose} />
        <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 flex flex-col">
          {/* Section title (orange-accent, consistent with the stats view) */}
          <div className="flex items-center gap-2 mb-3">
            <span style={{ width: 3, height: 14, background: '#E07B3C', borderRadius: 2 }} />
            <span style={{ fontSize: 14, fontWeight: 800, color: TEXT1, letterSpacing: '-0.01em' }}>Customer Accounts</span>
          </div>

          {/* Tier chips */}
          <div className="flex gap-1.5 mb-3.5">
            {SALES_TIERS.map(t => {
              const active = salesTier === t.id;
              return (
                <button key={t.id} onClick={() => setSalesTier(t.id)}
                  className="rounded-full transition-all flex-1"
                  style={{
                    padding: '6px 8px', fontSize: 12, fontWeight: active ? 700 : 600,
                    background: active ? GREEN : '#EAF1EA',
                    color: active ? '#FFFFFF' : '#5E7A60',
                    boxShadow: active ? '0 2px 6px rgba(22,192,152,0.32)' : 'none',
                  }}>
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between mb-2 px-0.5">
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: TEXT3 }}>Account · No. of services</span>
            <span style={{ fontSize: 11, color: TEXT3 }}>{rows.length} accounts</span>
          </div>

          {/* Account tiles — responsive grid: 1 column in the side panel,
              flows into multiple columns to fill the wide list view. */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, alignContent: 'start' }}>
            {rows.map((r, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg px-3.5" style={{ background: BG, border: `1px solid ${BORDER}`, minHeight: 56, paddingTop: 12, paddingBottom: 12 }}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 rounded-full" style={{ width: 6, height: 6, background: GREEN }} />
                  <span className="truncate" style={{ fontSize: 13, color: TEXT1 }}>{r.name}</span>
                </div>
                <span className="shrink-0 ml-2" style={{ fontSize: 14, fontWeight: 800, color: TEXT1 }}>{String(r.services).padStart(2, '0')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Operations / default: statistics panel (Overall + Selection) ──
  const C = {
    blue:   { text: '#2E6E94', bg: '#EBF3F9', border: '#CFE1ED' },
    orange: { text: '#C9743F', bg: '#FBEEE3', border: '#F1D9C6' },
    green:  { text: '#357A39', bg: '#E8F3E9', border: '#CFE6D1' },
  };
  const networkStats = [
    { label: 'Critical',              value: 26,  c: C.blue },
    { label: 'Service Impacting',     value: 26,  c: C.blue },
    { label: 'Warning',               value: 278, c: C.orange },
    { label: 'Non-Service Impacting', value: 278, c: C.orange },
  ];

  // Compact severity row (list view): dot-coloured, Overall prominent with the
  // Selection figure inline as a deliberate comparison — replaces the 8 tiles.
  const severity: { label: string; overall: number; selection: number; dot: string }[] = [
    { label: 'Critical',              overall: 26,  selection: 26,  dot: RED },
    { label: 'Service Impacting',     overall: 26,  selection: 26,  dot: T.orange },
    { label: 'Warning',               overall: 278, selection: 278, dot: AMBER },
    { label: 'Non-Service Impacting', overall: 278, selection: 278, dot: TEXT3 },
  ];

  const StatBox = (s: { label: string; value: number; c: { text: string; bg: string; border: string } }, i: number) => (
    <div key={i} className="rounded-xl px-2.5 py-2 flex flex-col justify-between" style={{ background: s.c.bg, border: `1px solid ${s.c.border}` }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: TEXT2, lineHeight: 1.2 }}>{s.label}</div>
      <div style={{ fontSize: 19, fontWeight: 800, color: s.c.text, marginTop: 4, lineHeight: 1 }}>{s.value}</div>
    </div>
  );

  const endBox = (text: string) => (
    <div className="rounded-lg text-center text-white shrink-0" style={{ background: T.ink, padding: '7px 12px', fontSize: 12, fontWeight: 800, letterSpacing: '0.03em', boxShadow: '0 2px 6px rgba(11,11,15,0.22)' }}>{text}</div>
  );

  const sectionTitle = (t: string) => (
    <div className="flex items-center gap-2 mb-2.5">
      <span style={{ width: 3, height: 14, background: '#E07B3C', borderRadius: 2 }} />
      <span className="whitespace-nowrap" style={{ fontSize: 14, fontWeight: 800, color: TEXT1, letterSpacing: '-0.01em' }}>{t}</span>
    </div>
  );

  // Stat boxes stretch to fill the column's height (grid-auto-rows: 1fr),
  // so the sections consume the full panel height with no bottom gap.
  const statGrid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(104px, 1fr))', gridAutoRows: 'minmax(56px, 1fr)', gap: 8, flex: 1 };

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: SURFACE }}>
      <PanelHead title={countryName} sub="Network statistics" onBack={onCountrySelect ? () => onCountrySelect(null) : undefined} onClose={onClose} />
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 flex flex-col">
        {/* ── A ↔ Z connection (full-width header) ── */}
        <div className="mb-4 pb-4" style={{ borderBottom: `1px solid ${BORDER}` }}>
          {sectionTitle('A ↔ Z Connection')}
          <div className="flex items-center gap-1.5 mb-3">
            <span style={{ fontSize: 11.5, color: TEXT2 }}>Cable Type:</span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: TEXT1 }}>G.655 LEAF</span>
            <Info size={12} style={{ color: TEXT3 }} />
          </div>
          <div className="flex items-center justify-between mb-1.5">
            <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em', color: TEXT3 }}>A‑END</span>
            <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '0.08em', color: TEXT3 }}>Z‑END</span>
          </div>
          <div className="flex items-center">
            {endBox('CPZ001')}
            <div className="flex-1 flex items-center px-1.5">
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: T.ink, flexShrink: 0 }} />
              <div className="flex-1" style={{ height: 2, background: 'repeating-linear-gradient(90deg, #C2C7D2 0 5px, transparent 5px 9px)' }} />
              <span style={{ width: 0, height: 0, borderTop: '4px solid transparent', borderBottom: '4px solid transparent', borderLeft: `6px solid ${T.ink}`, flexShrink: 0 }} />
            </div>
            {endBox('KLN001')}
          </div>
        </div>

        {layout === 'list' ? (
          /* ── Severity KPI band + proportion bar ── */
          (() => {
            const total = severity.reduce((s, x) => s + x.overall, 0);
            return (
              <section>
                <div className="flex items-center justify-between mb-2.5">
                  {sectionTitle('Network statistics')}
                  <span style={{ fontSize: 10.5, color: TEXT3, fontWeight: 600 }}>Overall · <span style={{ color: TEXT2 }}>Selection</span> shown per item</span>
                </div>

                {/* KPI cells — big Overall numbers, dot + left accent (no pastel fill) */}
                <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                  {severity.map(s => (
                    <div key={s.label} className="rounded-xl p-3.5 flex flex-col gap-2"
                      style={{ background: SURFACE, border: `1px solid ${BORDER}`, borderLeft: `3px solid ${s.dot}` }}>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: s.dot }} />
                        <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: TEXT3 }}>{s.label}</span>
                      </div>
                      <div style={{ fontSize: 30, fontWeight: 800, color: TEXT1, lineHeight: 1, letterSpacing: '-0.02em' }}>{s.overall}</div>
                      <div style={{ fontSize: 11, color: TEXT3 }}>Selection <span style={{ fontWeight: 700, color: TEXT2 }}>{s.selection}</span></div>
                    </div>
                  ))}
                  {/* Tickets — distinct ring accent + neutral framing */}
                  <div className="rounded-xl p-3.5 flex flex-col gap-2" style={{ background: SURFACE, border: `1px solid ${BORDER}`, borderLeft: `3px solid ${GREEN}` }}>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full shrink-0" style={{ width: 8, height: 8, border: `2px solid ${GREEN}`, boxSizing: 'border-box' }} />
                      <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: TEXT3 }}>Tickets</span>
                    </div>
                    <div style={{ fontSize: 30, fontWeight: 800, color: TEXT1, lineHeight: 1, letterSpacing: '-0.02em' }}>16</div>
                    <div style={{ fontSize: 11, color: TEXT3 }}>Open</div>
                  </div>
                </div>

                {/* Severity proportion bar — relative magnitude at a glance */}
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: TEXT3 }}>Severity distribution</span>
                    <span style={{ fontSize: 11, color: TEXT3 }}>{total} events</span>
                  </div>
                  <div className="flex w-full rounded-full overflow-hidden" style={{ height: 8, background: BG }}>
                    {severity.map(s => (
                      <div key={s.label} title={`${s.label}: ${s.overall}`} style={{ width: `${(s.overall / total) * 100}%`, background: s.dot }} />
                    ))}
                  </div>
                </div>
              </section>
            );
          })()
        ) : (
          /* ── Narrow side panel: keep the existing two stat sections ── */
          <div className="flex-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gridAutoRows: 'minmax(0, 1fr)', gap: 16, minHeight: 0 }}>
            <section className="flex flex-col min-h-0">
              {sectionTitle('Statistical — Overall')}
              <div style={statGrid}>{networkStats.map(StatBox)}</div>
            </section>
            <section className="flex flex-col min-h-0">
              {sectionTitle('Statistics — Selection')}
              <div style={statGrid}>
                {networkStats.map(StatBox)}
                {StatBox({ label: 'Tickets', value: 16, c: C.green }, 99)}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
