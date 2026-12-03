// ─────────────────────────────────────────────────────────────────
//  Mascot · EXAMPLE — how future features plug in (not wired into the app)
//
//  Reference implementation showing the Step-20 seams. Call
//  installExampleCapabilities() once at startup to enable them. Nothing
//  in the core changes — this file only *registers* behaviour.
// ─────────────────────────────────────────────────────────────────
import {
  registerCapability, registerVoiceAdapter, createWebSpeechVoiceAdapter,
  MascotCapability, ForecastProvider,
} from '../index';

// ── Voice interaction: enable speech recognition + synthesis in one line ──
export function enableVoice() {
  registerVoiceAdapter(createWebSpeechVoiceAdapter());
  // The mascot now speaks its messages; startListening() feeds the mic to chat.
}

// ── Predictive AI / incident forecasting, as a pluggable capability ──
const forecaster: ForecastProvider = {
  forecast: (_ctx, health) => ({
    horizon: 'next 60 min',
    summary: health.utilization > 70 ? 'Congestion likely to worsen' : 'Conditions look stable',
    risks: [{ label: 'Cable saturation', probability: Math.min(0.95, health.utilization / 100) }],
  }),
};

const forecastCapability: MascotCapability = {
  id: 'forecast',
  // adds a suggested question
  prompts: () => ['Forecast the next hour'],
  // answers forecast/prediction questions before the core brain sees them
  answer: (q, ctx, health) => {
    if (!/forecast|predict|next hour|outlook/i.test(q)) return null;
    const f = forecaster.forecast(ctx, health);
    return {
      text: [
        `**Forecast — ${f.horizon}:** ${f.summary}.`,
        f.risks.map(r => `• ${r.label}: ${Math.round(r.probability * 100)}% likely`).join('\n'),
      ],
      action: { kind: 'capability', id: 'forecast', payload: f },
      actionLabel: 'Open full forecast',
      followups: ['What should I do first?'],
    };
  },
  // proactively offers the outlook when load is high
  nudges: (_ctx, health) => health.utilization > 80
    ? [{ id: 'forecast-warn', accent: '#F5A524', text: 'My forecast shows congestion rising — want the outlook?', action: { kind: 'capability', id: 'forecast' }, actionLabel: 'Show forecast' }]
    : [],
  // fulfils its own action (e.g. open a report / run a workflow)
  handleAction: (a) => {
    if (a.id === 'forecast') { console.log('open forecast', a.payload); return true; }
    return false;
  },
};

export function installExampleCapabilities() {
  registerCapability(forecastCapability);
}
