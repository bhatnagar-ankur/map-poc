import {
  Route, Globe, Waypoints, RadioTower, Building2, Spline, Cable, Info,
} from 'lucide-react';
import { T } from '../theme';
import { DashboardMap } from './DashboardMap';
import { DASH_METRICS, DashLayerKey } from '../data/dashboardData';

// Custom line icon — a subsea cable rising out of the waves with fibre strands,
// drawn in the lucide stroke style (24×24, currentColor, round caps) so it sits
// consistently next to the other line icons.
function SubseaCable({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {/* cable body */}
      <rect x="10.3" y="8.5" width="3.4" height="8" rx="1.4" />
      {/* fibre strands fanning out */}
      <path d="M12 8.5V3.6" />
      <path d="M12 8.5 9.2 4.4" />
      <path d="M12 8.5 14.8 4.4" />
      {/* strand tips */}
      <circle cx="12" cy="3" r="0.95" fill="currentColor" stroke="none" />
      <circle cx="8.8" cy="3.9" r="0.95" fill="currentColor" stroke="none" />
      <circle cx="15.2" cy="3.9" r="0.95" fill="currentColor" stroke="none" />
      {/* waves */}
      <path d="M2.5 16c1.6-1.7 3.2-1.7 4.8 0s3.2 1.7 4.8 0 3.2-1.7 4.8 0 3.2 1.7 4.8 0" />
      <path d="M2.5 20c1.6-1.7 3.2-1.7 4.8 0s3.2 1.7 4.8 0 3.2-1.7 4.8 0 3.2 1.7 4.8 0" />
    </svg>
  );
}

const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  route: Route, globe: Globe, waypoints: Waypoints, 'radio-tower': RadioTower,
  building: Building2, 'subsea-cable': SubseaCable, spline: Spline, cable: Cable,
};

// Info-bar accent (cohesive ocean blue).
const INFO = '#2D7FB8';

// Frosted-glass surface (light) for the floating overlays.
const GLASS: React.CSSProperties = {
  background: 'rgba(255,255,255,0.55)',
  backdropFilter: 'blur(16px) saturate(140%)',
  WebkitBackdropFilter: 'blur(16px) saturate(140%)',
  border: '1px solid rgba(255,255,255,0.6)',
  boxShadow: '0 8px 28px rgba(16,24,40,0.16)',
};

export function Dashboard({ activeLayer, onLayerChange }: {
  activeLayer: DashLayerKey;
  onLayerChange: (k: DashLayerKey) => void;
}) {
  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden" style={{ border: `1px solid ${T.border}`, boxShadow: T.shadowMd }}>
      {/* Full-page flat map — single instance, layer swaps in place (§8) */}
      <div className="absolute inset-0">
        <DashboardMap activeLayer={activeLayer} />
      </div>

      {/* Floating glassmorphic metric cards at the top */}
      <div className="absolute top-0 left-0 right-0 z-10 p-3 pointer-events-none">
        {/* Metric cards (PRD §6) — each acts as a single-layer filter (§7) */}
        <div className="grid gap-2 grid-cols-4 md:grid-cols-8 pointer-events-auto">
          {DASH_METRICS.map(m => {
            const Icon = ICONS[m.icon] ?? Globe;
            const accent = m.color;
            const active = m.key === activeLayer;
            return (
              <button key={m.key} onClick={() => onLayerChange(m.key)}
                className="text-left rounded-2xl transition-all duration-150 hover:-translate-y-px"
                style={active ? {
                  background: `${accent}1A`,   // ~10% tint of the card's own colour
                  backdropFilter: 'blur(16px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(16px) saturate(140%)',
                  border: `1.5px solid ${accent}`,
                  boxShadow: `0 10px 30px rgba(16,24,40,0.16), 0 0 0 3px ${accent}26`,
                  padding: '10px 11px',
                } : { ...GLASS, padding: '10px 11px' }}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="flex items-center justify-center rounded-lg" style={{
                    width: 28, height: 28,
                    background: active ? accent : `${accent}1F`,
                    color: active ? '#fff' : accent,
                  }}>
                    <Icon size={15} />
                  </span>
                  {active && <span className="rounded-full" style={{ width: 6, height: 6, background: accent }} />}
                </div>
                <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.05, color: T.text1 }}>{m.value}</div>
                <div style={{ fontSize: 11, fontWeight: 500, marginTop: 3, lineHeight: 1.2, color: active ? accent : T.text2 }}>{m.label}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
