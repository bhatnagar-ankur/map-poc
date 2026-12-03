import { useState } from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard, Map as MapIcon, Bot, BarChart3, Bell, Settings,
  LogOut, PanelLeftOpen, PanelLeftClose,
} from 'lucide-react';
import { T } from '../theme';
import { ExaLogo } from './ExaLogo';

export type AppPage = 'dashboard' | 'map' | 'ask';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  page?: AppPage;     // navigable pages
  soon?: boolean;     // placeholder / future feature
}

// Config-driven so new destinations are a one-line addition (scalability).
const PRIMARY: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, page: 'dashboard' },
  { id: 'map',       label: 'Map',       icon: MapIcon,         page: 'map' },
  { id: 'ask',       label: 'Ask Exi',   icon: Bot,             page: 'ask' },
];
const SECONDARY: NavItem[] = [
  { id: 'analytics', label: 'Analytics', icon: BarChart3, soon: true },
  { id: 'alerts',    label: 'Alerts',    icon: Bell,      soon: true },
  { id: 'settings',  label: 'Settings',  icon: Settings,  soon: true },
];

const W_COLLAPSED = 64, W_EXPANDED = 220;

export function Sidebar({ page, onPageChange, onSignOut }: {
  page: AppPage;
  onPageChange: (p: AppPage) => void;
  onSignOut: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const Item = (it: NavItem) => {
    const active = !!it.page && page === it.page;
    const disabled = !!it.soon;
    return (
      <button
        key={it.id}
        onClick={() => { if (it.page && !disabled) onPageChange(it.page); }}
        disabled={disabled}
        title={expanded ? undefined : `${it.label}${it.soon ? ' · coming soon' : ''}`}
        aria-current={active ? 'page' : undefined}
        className={`w-full flex items-center rounded-xl transition-colors ${!active && !disabled ? 'hover:bg-white/[0.06]' : ''}`}
        style={{
          gap: 12, height: 42, padding: '0 11px',
          color: active ? '#fff' : disabled ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.64)',
          background: active ? 'rgba(255,255,255,0.13)' : 'transparent',
          cursor: disabled ? 'default' : 'pointer',
        }}
      >
        <span className="shrink-0 flex items-center justify-center" style={{ width: 22, height: 22 }}>
          <it.icon size={18} />
        </span>
        {expanded && (
          <span className="whitespace-nowrap flex-1 text-left" style={{ fontSize: 13, fontWeight: active ? 600 : 500 }}>
            {it.label}
            {it.soon && <span className="ml-2" style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)' }}>soon</span>}
          </span>
        )}
      </button>
    );
  };

  return (
    <motion.aside
      animate={{ width: expanded ? W_EXPANDED : W_COLLAPSED }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="h-full shrink-0 flex flex-col overflow-hidden z-40"
      style={{ background: T.ink }}
    >
      {/* Brand — aligned with the header height */}
      <div className="flex items-center shrink-0 px-3" style={{ height: 68, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {expanded
          ? <div className="pl-1"><ExaLogo height={24} /></div>
          : <div className="flex items-center justify-center rounded-lg" style={{ width: 36, height: 36, background: 'rgba(255,255,255,0.08)', color: '#fff', fontWeight: 800, fontSize: 16 }}>E</div>}
      </div>

      {/* Navigation */}
      <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2.5 py-3 flex flex-col gap-1">
        {PRIMARY.map(Item)}
        <div className="my-2 mx-1" style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />
        {SECONDARY.map(Item)}
      </nav>

      {/* Footer — sign out + collapse toggle */}
      <div className="shrink-0 px-2.5 py-3 flex flex-col gap-1" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <button onClick={onSignOut} title={expanded ? undefined : 'Sign out'}
          className="w-full flex items-center rounded-xl transition-colors hover:bg-white/[0.06]"
          style={{ gap: 12, height: 42, padding: '0 11px', color: 'rgba(255,255,255,0.64)' }}>
          <span className="shrink-0 flex items-center justify-center" style={{ width: 22, height: 22 }}><LogOut size={18} /></span>
          {expanded && <span className="whitespace-nowrap" style={{ fontSize: 13, fontWeight: 500 }}>Sign out</span>}
        </button>
        <button onClick={() => setExpanded(e => !e)} title={expanded ? 'Collapse' : 'Expand'}
          className="w-full flex items-center rounded-xl transition-colors hover:bg-white/[0.06]"
          style={{ gap: 12, height: 42, padding: '0 11px', color: 'rgba(255,255,255,0.44)' }}>
          <span className="shrink-0 flex items-center justify-center" style={{ width: 22, height: 22 }}>
            {expanded ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          </span>
          {expanded && <span className="whitespace-nowrap" style={{ fontSize: 13, fontWeight: 500 }}>Collapse</span>}
        </button>
      </div>
    </motion.aside>
  );
}
