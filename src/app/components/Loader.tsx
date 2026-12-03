import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { T } from '../theme';
import { ExaLogo } from './ExaLogo';
import { ATLANTIC_VB, ATLANTIC_NODES, ATLANTIC_LAND } from './atlanticMap';

// ── The "Transatlantic Link" loader ──────────────────────────────
// EXA does one thing: it lights the fibre across the Atlantic. So the
// load *is* that connection coming up — light pulses travel the subsea
// cables from New York to London over a real North Atlantic map, the
// logo sits on the network path as the hub, and its orange "+" sparks
// as the link locks in. Then the whole screen fades into the dashboard.
const STEPS = [
  'Establishing transatlantic link…',
  'Syncing New York ↔ London…',
  'Lighting fibre…',
  'Network online.',
];
const STEP_MS = 700;
const TOTAL_MS = STEPS.length * STEP_MS + 520;

const N = ATLANTIC_NODES;
const pt = (p: readonly number[]) => `${p[0]},${p[1]}`;
// Subsea cable bundle — three strands bowed north, threading behind the logo hub.
const CABLES = [
  { id: 'ldA', d: `M${pt(N.ny)} Q500,150 ${pt(N.london)}`, w: 2.2, o: 1,    dur: '2.4s', begin: '0s',   glow: 15, core: 3 },
  { id: 'ldB', d: `M${pt(N.ny)} Q500,300 ${pt(N.london)}`, w: 1.4, o: 0.7,  dur: '3.0s', begin: '0.7s', glow: 11, core: 2.4 },
  { id: 'ldC', d: `M${pt(N.ny)} Q500,60 ${pt(N.london)}`,  w: 1.4, o: 0.55, dur: '3.3s', begin: '1.4s', glow: 10, core: 2.2 },
];
const GRAT_X = [140, 280, 420, 560, 700, 840];
const GRAT_Y = [90, 180, 270, 360, 450, 540];

export function Loader({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    const timers = STEPS.map((_, i) => setTimeout(() => setStep(i), i * STEP_MS));
    const done = setTimeout(onDone, TOTAL_MS);
    return () => { timers.forEach(clearTimeout); clearTimeout(done); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden"
      style={{ background: `radial-gradient(circle at 50% 44%, rgba(22,181,197,0.16), transparent 46%), ${T.ink}` }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: 'easeInOut' }}
    >
      {/* ── Backdrop: realistic North Atlantic + live fibre link ── */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${ATLANTIC_VB.w} ${ATLANTIC_VB.h}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <radialGradient id="ldPulse" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5FE0EE" stopOpacity="1" />
            <stop offset="100%" stopColor="#5FE0EE" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ldCable" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={T.cyan} stopOpacity="0.12" />
            <stop offset="50%" stopColor={T.cyan} stopOpacity="0.5" />
            <stop offset="100%" stopColor={T.orange} stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {/* faint graticule */}
        <g stroke="rgba(255,255,255,0.045)" strokeWidth={1}>
          {GRAT_Y.map(y => <line key={`y${y}`} x1={0} y1={y} x2={1000} y2={y} />)}
          {GRAT_X.map(x => <line key={`x${x}`} x1={x} y1={0} x2={x} y2={627} />)}
        </g>

        {/* coastlines (subtle) */}
        <path d={ATLANTIC_LAND} fill="rgba(200,220,240,0.05)" stroke="rgba(120,195,215,0.24)" strokeWidth={1} strokeLinejoin="round" strokeLinecap="round" />

        {/* cables */}
        {CABLES.map(c => (
          <path key={c.id} id={c.id} d={c.d} fill="none" stroke="url(#ldCable)" strokeWidth={c.w} strokeLinecap="round" opacity={c.o} />
        ))}

        {/* traveling light pulses (skipped when reduced-motion) */}
        {!reduced && CABLES.map(c => (
          <g key={`p${c.id}`}>
            <circle r={c.glow} fill="url(#ldPulse)">
              <animateMotion dur={c.dur} begin={c.begin} repeatCount="indefinite"><mpath href={`#${c.id}`} /></animateMotion>
            </circle>
            <circle r={c.core} fill="#EAFEFF">
              <animateMotion dur={c.dur} begin={c.begin} repeatCount="indefinite"><mpath href={`#${c.id}`} /></animateMotion>
            </circle>
          </g>
        ))}

        {/* faint secondary landing points */}
        <g opacity={0.45}>
          <circle cx={N.halifax[0]} cy={N.halifax[1]} r={2.4} fill="#5FE0EE" />
          <circle cx={N.dublin[0]} cy={N.dublin[1]} r={2.4} fill="#5FE0EE" />
          <circle cx={N.paris[0]} cy={N.paris[1]} r={2.2} fill={T.orange} />
        </g>

        {/* primary endpoints: New York (cyan) + London (orange) */}
        <g transform={`translate(${pt(N.ny)})`}>
          <circle r={4.2} fill="#5FE0EE" />
          {!reduced && (
            <circle r={4} fill="none" stroke="#5FE0EE" strokeWidth={1.4}>
              <animate attributeName="r" values="4;26" dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0" dur="2.4s" repeatCount="indefinite" />
            </circle>
          )}
        </g>
        <g transform={`translate(${pt(N.london)})`}>
          <circle r={4.2} fill={T.orange} />
          {!reduced && (
            <circle r={4} fill="none" stroke={T.orange} strokeWidth={1.4}>
              <animate attributeName="r" values="4;24" dur="2.4s" begin="1.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0" dur="2.4s" begin="1.1s" repeatCount="indefinite" />
            </circle>
          )}
        </g>
      </svg>

      {/* ── Center lockup: logo hub + progress + status ── */}
      <div className="relative z-10 flex flex-col items-center gap-7">
        <motion.div
          className="relative"
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
          style={{ filter: 'drop-shadow(0 6px 30px rgba(0,0,0,0.5))' }}
        >
          <ExaLogo height={112} />

          {/* cyan scan-sweep across the logo */}
          {!reduced && (
            <motion.div
              className="pointer-events-none absolute"
              style={{
                inset: '-8% -4%',
                background: 'linear-gradient(100deg, transparent 42%, rgba(95,224,238,0.5) 50%, transparent 58%)',
                mixBlendMode: 'screen',
              }}
              initial={{ opacity: 0, x: '-30%' }}
              animate={{ opacity: [0, 1, 1, 0], x: '30%' }}
              transition={{ duration: 1.4, delay: 0.9, ease: 'easeInOut', times: [0, 0.3, 0.7, 1] }}
            />
          )}

          {/* orange "+" spark — the link locks in */}
          {!reduced && (
            <motion.div
              className="pointer-events-none absolute rounded-full"
              style={{ right: '2%', bottom: '6%', width: 16, height: 16 }}
              initial={{ opacity: 0, boxShadow: '0 0 0 0 rgba(249,115,22,0.6)' }}
              animate={{ opacity: [0, 1, 0], boxShadow: ['0 0 0 0 rgba(249,115,22,0.6)', '0 0 0 10px rgba(249,115,22,0.25)', '0 0 0 34px rgba(249,115,22,0)'] }}
              transition={{ duration: 1.0, delay: 1.35, ease: 'easeOut' }}
            />
          )}
        </motion.div>

        {/* progress line */}
        <motion.div
          className="relative overflow-hidden rounded-full"
          style={{ width: 'min(46vw, 340px)', height: 2, background: 'rgba(255,255,255,0.1)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.9 }}
        >
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ background: `linear-gradient(90deg, ${T.cyan}, #5FE0EE)`, boxShadow: '0 0 12px rgba(95,224,238,0.7)' }}
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: (TOTAL_MS - 700) / 1000, delay: 0.7, ease: [0.5, 0, 0.2, 1] }}
          />
        </motion.div>

        {/* status line */}
        <div className="flex h-5 items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.span
              key={step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: 'easeInOut' }}
              style={{ fontSize: 13.5, fontWeight: 500, letterSpacing: '0.01em', color: 'rgba(255,255,255,0.72)' }}
            >
              {STEPS[step]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
