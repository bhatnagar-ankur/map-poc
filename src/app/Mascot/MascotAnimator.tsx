// ─────────────────────────────────────────────────────────────────
//  Assistant · Face — the mascot ("Exi") + its emotional system
//
//  Exi is a friendly network robot: a glossy white helmet with a
//  glowing screen-face, an EXA-orange chest seam, a mood-lit antenna
//  and floating arms. On top of that identity sits a full EMOTIONAL
//  ANIMATION SYSTEM — the screen is the expression canvas (luminous
//  eyes / brows / mouth that morph per emotion), driven together with
//  body POSTURE (bob, sway, droop, heartbeat, bounce — via motion),
//  ARMS (wave / droop / rest), GLOW (accent hue) and ANIMATION SPEED.
//
//  Eight states, each with a unique face, posture and idle behaviour:
//    neutral · happy · confident · thinking · concerned · alert · sad · celebrating
//
//  Original SVG built for EXA — inspired by, not traced from, the
//  reference. Never static (honours prefers-reduced-motion, which
//  stills it to a calm pose).
// ─────────────────────────────────────────────────────────────────
import { useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { T } from '../theme';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';

export type Emotion =
  | 'neutral' | 'happy' | 'confident' | 'thinking'
  | 'concerned' | 'alert' | 'sad' | 'celebrating';
// Back-compat alias — earlier code referred to the expressive state as "mood".
export type AvatarMood = Emotion;

// ── Fixed palette (the robot body reads the same on any surface) ──
const OUT = '#1B1E2E';          // bold cartoon outline
const SEAM = T.orange;          // EXA logo orange chest seam (#F97316)
const SLATE = '#8AA0B8';        // muted accent for "sad"

// Per-emotion accent — colours the screen face, antenna tip and glow.
const ACCENT: Record<Emotion, string> = {
  neutral: T.cyan, happy: T.green, confident: T.green, thinking: T.cyan,
  concerned: T.amber, alert: T.red, sad: SLATE, celebrating: T.green,
};

// Which way the arms sit for each emotion.
type ArmMode = 'up' | 'droop' | 'rest';
const ARMS: Record<Emotion, ArmMode> = {
  neutral: 'rest', happy: 'up', confident: 'rest', thinking: 'rest',
  concerned: 'rest', alert: 'up', sad: 'droop', celebrating: 'up',
};

// Body posture + movement — the whole-avatar transform, one signature
// per emotion. Gentle amplitudes, soft easing — no cartoon jitter.
function posture(e: Emotion, still: boolean): { animate: any; transition: any } {
  if (still) return { animate: {}, transition: {} };
  const R = { repeat: Infinity, ease: 'easeInOut' as const };
  switch (e) {
    case 'happy':       return { animate: { y: [0, -3, 0] },                                      transition: { duration: 4.4, ...R } };
    case 'confident':   return { animate: { y: [0, -2, 0], scale: [1, 1.02, 1] },                 transition: { duration: 4.2, ...R } };
    case 'thinking':    return { animate: { rotate: [-6, -4, -6], y: [0, -2, 0] },                transition: { duration: 2.8, ...R } };
    case 'concerned':   return { animate: { rotate: [-2.6, 2.6, -2.6] },                          transition: { duration: 3.4, ...R } };
    // A calm "alarm" heartbeat — urgent, but no jitter.
    case 'alert':       return { animate: { scale: [1, 1.06, 1], y: [0, -1.5, 0] },               transition: { duration: 0.95, repeat: Infinity, repeatDelay: 1.0, ease: 'easeInOut' } };
    case 'sad':         return { animate: { y: [2, 3, 2], rotate: [3, 3.6, 3] },                  transition: { duration: 5.0, ...R } };
    // Joyful but refined — a soft lift + gentle sway, not a hard bounce.
    case 'celebrating': return { animate: { y: [0, -6, 0], rotate: [-4, 4, -4, 0], scale: [1, 1.03, 1] }, transition: { duration: 1.7, ...R } };
    case 'neutral':
    default:            return { animate: { y: [0, -3, 0] },                                      transition: { duration: 4.4, ...R } };
  }
}

// ── Eye primitives ──
// A soft oval eye that can blink (ry animates shut briefly for life).
function OvalEye({ cx, cy, a, anim }: { cx: number; cy: number; a: string; anim: boolean }) {
  return (
    <ellipse cx={cx} cy={cy} rx={1.9} ry={2.7} fill={a}>
      {anim && <animate attributeName="ry" values="2.7;2.7;0.4;2.7" keyTimes="0;0.92;0.95;1" dur="5s" repeatCount="indefinite" />}
    </ellipse>
  );
}
// A content, upward-curved closed eye (happy / celebrating).
function CrescentUp({ cx, y, a }: { cx: number; y: number; a: string }) {
  return <path d={`M${cx - 3.2},${y} Q${cx},${y + 3.6} ${cx + 3.2},${y} Z`} fill={a} />;
}
// A downcast eye (sad).
function CrescentDown({ cx, y, a }: { cx: number; y: number; a: string }) {
  return <path d={`M${cx - 3},${y + 1.4} Q${cx},${y - 2.2} ${cx + 3},${y + 1.4} Z`} fill={a} />;
}

// The expressive face — eyes / brows / mouth, one composition per emotion,
// drawn on the dark screen. Stroke defaults (brows + mouth arcs) come from
// the wrapping <g>; filled shapes set their own fill.
function Face({ e, a, anim }: { e: Emotion; a: string; anim: boolean }) {
  const g = { fill: 'none', stroke: a, strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (e) {
    case 'happy':
      return (
        <g {...g}>
          <CrescentUp cx={27} y={18} a={a} />
          <CrescentUp cx={37} y={18} a={a} />
          <path d="M28,23.6 Q32,28.2 36,23.6 Z" fill={a} stroke="none" />
        </g>
      );
    case 'confident':
      return (
        <g {...g}>
          <rect x={24} y={18} width={6} height={2.1} rx={1.05} fill={a} stroke="none" />
          <rect x={34} y={18} width={6} height={2.1} rx={1.05} fill={a} stroke="none" />
          <path d="M29.5,24.6 Q33,26.6 36.2,23.8" />
        </g>
      );
    case 'thinking':
      return (
        <g {...g}>
          <circle cx={27} cy={17.5} r={1.9} fill={a} stroke="none" />
          <circle cx={37} cy={17.5} r={1.9} fill={a} stroke="none" />
          <path d="M40,14.6 L44.4,15.6" />
          <path d="M30.5,24.6 L34.5,24.6" />
          {/* thinking dots drifting up beside the head */}
          <g fill={a} stroke="none">
            {[[48, 9, 1.3, '0s'], [52, 7, 1.5, '0.25s'], [56.5, 5, 1.8, '0.5s']].map(([x, y, r, b], i) => (
              <circle key={i} cx={x as number} cy={y as number} r={r as number} opacity={0.2}>
                {anim && <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" begin={b as string} repeatCount="indefinite" />}
              </circle>
            ))}
          </g>
        </g>
      );
    case 'concerned':
      return (
        <g {...g}>
          <path d="M23.6,15.4 L29,14" />
          <path d="M40.4,15.4 L35,14" />
          <OvalEye cx={27} cy={19.4} a={a} anim={anim} />
          <OvalEye cx={37} cy={19.4} a={a} anim={anim} />
          <path d="M29,25.6 Q32,23.6 35,25.6" />
        </g>
      );
    case 'alert':
      return (
        <g {...g}>
          <path d="M23.4,13.6 L29,13.6" />
          <path d="M35,13.6 L40.6,13.6" />
          <circle cx={27} cy={19} r={2.9} fill={a} stroke="none" />
          <circle cx={37} cy={19} r={2.9} fill={a} stroke="none" />
          <ellipse cx={32} cy={25.4} rx={2.1} ry={2.5} fill={a} stroke="none" />
        </g>
      );
    case 'sad':
      return (
        <g {...g}>
          <path d="M23.6,14 L29,15.6" />
          <path d="M40.4,14 L35,15.6" />
          <CrescentDown cx={27} y={20} a={a} />
          <CrescentDown cx={37} y={20} a={a} />
          <path d="M29,26 Q32,23.6 35,26" />
          {/* a slow tear — dejection made literal, kept subtle */}
          {anim && (
            <path d="M38.4,21.5 q1.3,2 0,3.5 q-1.3,-1.5 0,-3.5 z" fill="#9FD3E6" stroke="none">
              <animate attributeName="opacity" values="0;0;0.9;0" keyTimes="0;0.55;0.6;1" dur="3s" repeatCount="indefinite" />
              <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 7" keyTimes="0;0.55;1" dur="3s" repeatCount="indefinite" />
            </path>
          )}
        </g>
      );
    case 'celebrating':
      return (
        <g {...g}>
          <CrescentUp cx={27} y={18} a={a} />
          <CrescentUp cx={37} y={18} a={a} />
          <path d="M27.4,22.8 Q32,29.4 36.6,22.8 Z" fill={a} stroke="none" />
          {/* pops of celebration */}
          <g fill={a} stroke="none">
            {[[13, 8, '0s'], [52, 10, '0.35s'], [49, 40, '0.7s']].map(([x, y, b], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path d="M0,-2.3 L0.7,-0.7 L2.3,0 L0.7,0.7 L0,2.3 L-0.7,0.7 L-2.3,0 L-0.7,-0.7 Z" opacity={0}>
                  {anim && <animate attributeName="opacity" values="0;1;0" dur="1.1s" begin={b as string} repeatCount="indefinite" />}
                </path>
              </g>
            ))}
          </g>
        </g>
      );
    case 'neutral':
    default:
      return (
        <g {...g}>
          <OvalEye cx={27} cy={19} a={a} anim={anim} />
          <OvalEye cx={37} cy={19} a={a} anim={anim} />
          <path d="M29.5,24.4 Q32,26 34.5,24.4" />
        </g>
      );
  }
}

// The two floating arms — waving (up), drooping (sad) or at rest.
function Arms({ id, mode, anim }: { id: string; mode: ArmMode; anim: boolean }) {
  const fill = `url(#body${id})`;
  const common = { fill, stroke: OUT, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  return (
    <>
      <path {...common} d="M22,40 Q15,42 13,49 Q12,53.4 15.4,53 Q18.6,52 20.8,45 Q21.8,41.4 22,40 Z"
        transform={mode === 'droop' ? 'rotate(18 23 40)' : undefined}>
        {mode === 'up' && anim && <animateTransform attributeName="transform" type="rotate" values="26 23 40;40 23 40;26 23 40" dur="1.2s" repeatCount="indefinite" />}
      </path>
      <path {...common} d="M42,40 Q49,42 51,49 Q52,53.4 48.6,53 Q45.4,52 43.2,45 Q42.2,41.4 42,40 Z"
        transform={mode === 'droop' ? 'rotate(-18 41 40)' : undefined}>
        {mode === 'up' && anim && <animateTransform attributeName="transform" type="rotate" values="-26 41 40;-40 41 40;-26 41 40" dur="1.2s" repeatCount="indefinite" />}
      </path>
    </>
  );
}

export function AssistantAvatar({
  size = 40,
  emotion = 'neutral',
  animated = true,
}: { size?: number; emotion?: Emotion; animated?: boolean }) {
  const reduced = usePrefersReducedMotion();
  const still = !animated || reduced;
  const anim = !still;

  const a = ACCENT[emotion];
  const arms = ARMS[emotion];
  const uid = useId().replace(/:/g, '');
  const glow = `glow${uid}`, body = `body${uid}`, screen = `scr${uid}`;
  const pose = posture(emotion, still);

  return (
    <motion.div style={{ display: 'inline-flex', lineHeight: 0 }} animate={pose.animate} transition={pose.transition}>
      {/* Headroom in the viewBox (top -7) keeps the antenna clear of the top edge through the bob/bounce. */}
      <svg width={size} height={size} viewBox="-3 -7 70 70" fill="none" aria-hidden>
        <defs>
          <radialGradient id={glow} cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor={a} stopOpacity="0.8" />
            <stop offset="60%" stopColor={a} stopOpacity="0.16" />
            <stop offset="100%" stopColor={a} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={body} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DFE6EF" />
          </linearGradient>
          <linearGradient id={screen} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#123047" />
            <stop offset="100%" stopColor="#0A1B29" />
          </linearGradient>
        </defs>

        {/* mood glow / aura */}
        <circle cx="32" cy="20" r="30" fill={`url(#${glow})`} opacity={0.4}>
          {anim && <animate attributeName="opacity" values="0.34;0.6;0.34" dur="3.4s" repeatCount="indefinite" />}
        </circle>

        {/* arms (behind the body) */}
        <Arms id={uid} mode={arms} anim={anim} />

        {/* torso + EXA-orange chest seam */}
        <path d="M24,37 Q32,33.6 40,37 Q46.4,43 44,51 Q40.8,57.6 32,57.6 Q23.2,57.6 20,51 Q17.6,43 24,37 Z"
          fill={`url(#${body})`} stroke={OUT} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M23.6,47 L28,47 L30,45 L34,45 L36,47 L40.4,47" fill="none" stroke={SEAM} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

        {/* neck + ears */}
        <rect x="28.5" y="31" width="7" height="5" rx="2" fill={`url(#${body})`} stroke={OUT} strokeWidth="1.3" />
        <rect x="11.5" y="17" width="6" height="9.5" rx="3" fill={`url(#${body})`} stroke={OUT} strokeWidth="1.4" />
        <rect x="46.5" y="17" width="6" height="9.5" rx="3" fill={`url(#${body})`} stroke={OUT} strokeWidth="1.4" />

        {/* antenna: stalk + mood-lit tip (drawn before the helmet so the base tucks under it) */}
        <line x1="32" y1="6.5" x2="32" y2="3.4" stroke={OUT} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="32" cy="2.4" r="3.6" fill={a} opacity={0.28}>
          {anim && <animate attributeName="opacity" values="0.18;0.4;0.18" dur="2.4s" repeatCount="indefinite" />}
        </circle>
        <circle cx="32" cy="2.4" r="1.9" fill={a} stroke={OUT} strokeWidth="1">
          {anim && <animate attributeName="opacity" values="0.75;1;0.75" dur="2.4s" repeatCount="indefinite" />}
        </circle>

        {/* helmet + gloss */}
        <rect x="15" y="6" width="34" height="27" rx="11" fill={`url(#${body})`} stroke={OUT} strokeWidth="1.6" />
        <path d="M20,10 Q23,7.6 30,8" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.7" />

        {/* screen (the face canvas) */}
        <rect x="18.5" y="9.5" width="27" height="20" rx="7.5" fill={`url(#${screen})`} stroke={OUT} strokeWidth="1.5" />
        <rect x="20.5" y="11.2" width="23" height="7" rx="4" fill="#FFFFFF" opacity="0.05" />

        {/* the expressive face — crossfades smoothly between emotional states */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.g
            key={emotion}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: still ? 0 : 0.24, ease: 'easeInOut' }}
          >
            <Face e={emotion} a={a} anim={anim} />
          </motion.g>
        </AnimatePresence>
      </svg>
    </motion.div>
  );
}
