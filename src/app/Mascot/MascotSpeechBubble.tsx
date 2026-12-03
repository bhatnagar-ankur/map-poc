// ─────────────────────────────────────────────────────────────────
//  Mascot · Speech / Gesture visuals
//
//  The pointing overlay: a full-screen, click-through layer that draws
//  Exi's pointer from the FAB to a target region, highlights it, and
//  labels what it's gesturing toward. (The floating speech bubbles are
//  composed inline in Mascot.tsx from the shared Peek model.)
// ─────────────────────────────────────────────────────────────────
import { motion } from 'motion/react';
import { T } from '../theme';
import { PERSONA } from './assets/persona';

export interface Pointer { x: number; y: number; label: string; gesture: 'point' | 'wave'; accent: string; ox: number; oy: number; }

export function PointerOverlay({ pointer }: { pointer: Pointer }) {
  const { x, y, label, gesture, accent, ox, oy } = pointer;
  const mx = (ox + x) / 2, my = Math.min(oy, y) - 55;   // control point → gentle upward arc
  const d = `M ${ox} ${oy} Q ${mx} ${my} ${x} ${y}`;
  const aid = `exi-arrow-${Math.round(accent.length)}`;
  return (
    <motion.svg
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[54]"
      style={{ width: '100vw', height: '100vh' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <defs>
        <marker id={aid} markerWidth="9" markerHeight="9" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6.5,3 L0,6 Z" fill={accent} />
        </marker>
      </defs>
      <motion.path
        d={d} fill="none" stroke={accent} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="0.5 8"
        markerEnd={`url(#${aid})`}
        initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
      {/* highlight ring on the target */}
      <motion.circle cx={x} cy={y} r={16} fill="none" stroke={accent} strokeWidth={2.5}
        animate={{ r: [10, 24, 10], opacity: [0.9, 0, 0.9] }} transition={{ duration: gesture === 'wave' ? 1 : 1.5, repeat: Infinity }} />
      <circle cx={x} cy={y} r={4} fill={accent} />
      {/* label chip */}
      <foreignObject x={x - 90} y={y + 16} width={180} height={34}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <span style={{ background: T.ink, color: '#fff', fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 999, whiteSpace: 'nowrap', boxShadow: T.shadowMd }}>
            {gesture === 'wave' ? '👋 ' : ''}{PERSONA.name}: {label}
          </span>
        </div>
      </foreignObject>
    </motion.svg>
  );
}
