// ─────────────────────────────────────────────────────────────────
//  Mascot — public module API
//
//  A self-contained, page-independent infrastructure copilot ("Exi").
//  A host supplies { ctx, health, selection, onAction } and renders
//  <Mascot/> (or wraps with <MascotProvider> + <MascotHost/>). Nothing
//  inside this folder imports a page component.
//
//  Module map:
//    Mascot.tsx               orchestrator (this is the entry component)
//    MascotAnimator.tsx       the orb + face + posture (Framer Motion)
//    MascotEmotionEngine.ts   pure state → emotion mapping
//    MascotStateMachine.ts    emotion priority + notification tiers
//    MascotAI.ts              insights · Q&A · briefings · greetings · nudges
//    MascotRecommendations.ts issue → explained solution playbooks
//    MascotChat.tsx           panel presentational components
//    MascotSpeechBubble.tsx   proactive bubbles + pointing overlay
//    MascotContextProvider.tsx page-independent wiring
//    MascotHealth.ts          domain data adapter → health snapshot
//    hooks/                   useNetworkMonitor · usePrefersReducedMotion
//    animations/              pointing targets, motion presets
//    assets/                  persona (name · voice · personality)
// ─────────────────────────────────────────────────────────────────
export { Mascot } from './Mascot';
export { MascotProvider, MascotHost, useMascotInputs } from './MascotContextProvider';
export type { MascotInputs } from './MascotContextProvider';

export { computeNetworkHealth } from './MascotHealth';
export type { NetworkHealth } from './MascotHealth';
export type { AppContext, AssistantAction, SelectionData, AssistantReply, ProactiveNudge } from './MascotAI';

// ── Extension API (Step 20 — future ready) ──
export {
  registerCapability, getCapabilities,
  registerVoiceAdapter, getVoiceAdapter, startListening, createWebSpeechVoiceAdapter,
} from './MascotCapabilities';
export type {
  MascotCapability, CapabilityAction, VoiceAdapter,
  ForecastProvider, Forecast, MaintenancePlanner, MaintenancePlan,
  ReportGenerator, ReportDoc, WorkflowRunner, WorkflowResult,
} from './MascotCapabilities';
