// ─────────────────────────────────────────────────────────────────
//  Mascot · Capabilities — the extension layer (Step 20, "future ready")
//
//  Future features plug in HERE without editing the core. A capability
//  can answer questions, contribute proactive nudges + prompts, and
//  handle its own actions. Voice (recognition + synthesis) and external
//  services (forecasting, planning, reports, workflows) attach through
//  the adapter/interface seams below.
//
//  How each planned enhancement lands:
//    • Voice interaction / Speech recognition → registerVoiceAdapter().listen
//    • Speech synthesis                        → registerVoiceAdapter().speak (Mascot calls speak())
//    • Predictive AI / Incident forecasting    → a MascotCapability backed by a ForecastProvider
//    • Maintenance planning                    → MascotCapability backed by a MaintenancePlanner
//    • Report generation                       → MascotCapability + ReportGenerator, dispatched via a
//                                                 { kind:'capability' } action
//    • Workflow automation / Digital coworker  → MascotCapability + WorkflowRunner
//
//  Nothing here is wired to a page — capabilities receive the same
//  inputs the mascot already has (ctx, health, selection).
// ─────────────────────────────────────────────────────────────────
import { NetworkHealth } from './MascotHealth';
import {
  AppContext, AssistantAction, AssistantReply, ProactiveNudge, SelectionData,
  answerQuestion, proactiveNudges, suggestedPrompts,
} from './MascotAI';

// The open-ended action a capability handles (see AssistantAction union).
export type CapabilityAction = Extract<AssistantAction, { kind: 'capability' }>;

/**
 * A pluggable mascot feature. Register one and the mascot consults it
 * automatically — every hook is optional, so implement only what you need.
 */
export interface MascotCapability {
  id: string;
  /** Intercept a user question; return a reply to handle it, or null to pass through. */
  answer?(q: string, ctx: AppContext, health: NetworkHealth, sel?: SelectionData): AssistantReply | null;
  /** Contribute proactive speech-bubble nudges. */
  nudges?(ctx: AppContext, health: NetworkHealth, trend: number): ProactiveNudge[];
  /** Contribute suggested-question chips. */
  prompts?(ctx: AppContext, health: NetworkHealth): string[];
  /** Fulfil a { kind:'capability' } action; return true if handled. */
  handleAction?(action: CapabilityAction): boolean;
}

const capabilities: MascotCapability[] = [];

export function registerCapability(cap: MascotCapability): () => void {
  if (!capabilities.some(c => c.id === cap.id)) capabilities.push(cap);
  return () => { const i = capabilities.findIndex(c => c.id === cap.id); if (i >= 0) capabilities.splice(i, 1); };
}
export function getCapabilities(): readonly MascotCapability[] { return capabilities; }

// ── Composed resolvers the orchestrator calls (core + capabilities) ──
export function resolveAnswer(q: string, ctx: AppContext, health: NetworkHealth, sel?: SelectionData): AssistantReply {
  for (const cap of capabilities) {
    const r = cap.answer?.(q, ctx, health, sel);
    if (r) return r;
  }
  return answerQuestion(q, ctx, health, sel);
}
export function collectNudges(ctx: AppContext, health: NetworkHealth, trend: number): ProactiveNudge[] {
  const extra = capabilities.flatMap(c => c.nudges?.(ctx, health, trend) ?? []);
  return [...proactiveNudges(ctx, health, trend), ...extra];
}
export function collectPrompts(ctx: AppContext, health: NetworkHealth): string[] {
  const extra = capabilities.flatMap(c => c.prompts?.(ctx, health) ?? []);
  return Array.from(new Set([...suggestedPrompts(ctx, health), ...extra])).slice(0, 6);
}
export function runCapabilityAction(action: CapabilityAction): boolean {
  for (const cap of capabilities) if (cap.handleAction?.(action)) return true;
  return false;
}

// ── Voice seam (speech recognition + synthesis) ──────────────────────
export interface VoiceAdapter {
  speak?(text: string): void;
  cancel?(): void;
  /** Begin listening; call onResult with transcribed text. Returns a stop fn. */
  listen?(onResult: (text: string) => void): () => void;
  supported?: boolean;
}

let voiceAdapter: VoiceAdapter | null = null;
export function registerVoiceAdapter(a: VoiceAdapter | null) { voiceAdapter = a; }
export function getVoiceAdapter(): VoiceAdapter | null { return voiceAdapter; }
/** Mascot calls this when it delivers a message — no-op until an adapter is registered. */
export function speak(text: string) { voiceAdapter?.speak?.(text.replace(/\*\*/g, '')); }
export function startListening(onResult: (t: string) => void): (() => void) | undefined {
  return voiceAdapter?.listen?.(onResult);
}

/** Ready-made adapter over the browser's Web Speech API — register to enable voice. */
export function createWebSpeechVoiceAdapter(): VoiceAdapter {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  const Rec: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined;
  return {
    supported: !!synth,
    speak: (text) => { if (!synth) return; synth.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1; u.pitch = 1; synth.speak(u); },
    cancel: () => synth?.cancel(),
    listen: (onResult) => {
      if (!Rec) return () => {};
      const r = new Rec(); r.lang = 'en-US'; r.interimResults = false;
      r.onresult = (e: any) => onResult(e.results[0][0].transcript);
      r.start();
      return () => r.stop();
    },
  };
}

// ── External service interfaces (typed seams for capabilities to hold) ──
export interface Forecast { horizon: string; summary: string; risks: { label: string; probability: number }[]; }
export interface ForecastProvider { forecast(ctx: AppContext, health: NetworkHealth): Promise<Forecast> | Forecast; }

export interface MaintenancePlan { window: string; steps: string[]; impact: string; }
export interface MaintenancePlanner { plan(ctx: AppContext, health: NetworkHealth): Promise<MaintenancePlan> | MaintenancePlan; }

export interface ReportDoc { title: string; format: 'pdf' | 'md' | 'html'; url?: string; body?: string; }
export interface ReportGenerator { generate(kind: string, ctx: AppContext, health: NetworkHealth): Promise<ReportDoc>; }

export interface WorkflowResult { ok: boolean; message: string; }
export interface WorkflowRunner { run(workflowId: string, payload?: unknown): Promise<WorkflowResult>; }
