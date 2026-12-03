import { motion } from 'motion/react';
import { Globe, Radio, Map as MapIcon, Network } from 'lucide-react';
import { MapViewType } from '../types';
import { T } from '../theme';

// ── Content-scope switcher ───────────────────────────────────────
// Moved out of the global header: these tabs swap what the map + side
// panel show (they drive `focus`), so they live at the top of the side
// panel — right above the content they change — rather than reading as
// page navigation.
const SCOPE_TABS: { id: MapViewType; label: string; icon: typeof Globe }[] = [
  { id: 'geomap', label: 'GeoMap', icon: Globe },
  { id: 'sites',  label: 'Sites',  icon: Radio },
  { id: 'routes', label: 'Routes', icon: MapIcon },
  { id: 'ducts',  label: 'Ducts',  icon: Network },
];

export function ScopeTabs({
  focus, onFocusChange,
}: {
  focus: MapViewType;
  onFocusChange: (v: MapViewType) => void;
}) {
  return (
    <div className="flex shrink-0" style={{ background: T.surface, borderBottom: `1px solid ${T.border}` }}>
      {SCOPE_TABS.map(tab => {
        const isActive = focus === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            onClick={() => onFocusChange(tab.id)}
            className="relative flex-1 flex items-center justify-center gap-1.5 transition-colors"
            style={{
              padding: '11px 4px',
              fontSize: 12.5,
              fontWeight: isActive ? 700 : 500,
              color: isActive ? T.primary : T.text2,
              letterSpacing: '0.01em',
            }}
            title={tab.label}
          >
            <Icon size={14} style={{ color: isActive ? T.primary : T.text3 }} />
            {tab.label}
            {isActive && (
              <motion.div
                layoutId="scope-indicator"
                className="absolute bottom-0 left-2 right-2 rounded-t-full"
                style={{ height: 2.5, background: T.primary }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
