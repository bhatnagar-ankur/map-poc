// ─────────────────────────────────────────────────────────────────
//  Mascot · Hook — continuous infrastructure-health monitor
//
//  Watches a live utilisation signal on its own and surfaces a live
//  NetworkHealth + transient events + a short-term trend. Because the POC
//  data is static, it applies a bounded live drift + occasional events so
//  the awareness is visibly continuous — a mascot-only telemetry signal
//  that never mutates the underlying data. Emotion logic lives in the
//  MascotEmotionEngine; this file is only the React state/interval.
// ─────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { NetworkHealth } from '../MascotHealth';
import { MonitorEvent, bandFor, headlineFor } from '../MascotEmotionEngine';

/**
 * Continuously monitors network utilisation. The returned `live` snapshot keeps
 * the real backlog (congested routes, at-risk sites) but its utilisation /
 * score / band / offline move over time so the mascot reacts on its own.
 */
export function useNetworkMonitor(baseline: NetworkHealth): { live: NetworkHealth; event: MonitorEvent; trend: number } {
  const [util, setUtil] = useState(baseline.utilization);
  const [event, setEvent] = useState<MonitorEvent>(null);
  const [trend, setTrend] = useState(0);              // util change over recent ticks (pts)
  const utilRef = useRef(util);
  utilRef.current = util;
  const setpointRef = useRef(baseline.utilization);   // simulated demand target
  const histRef = useRef<number[]>([baseline.utilization]);
  const evtTimer = useRef<ReturnType<typeof setTimeout>>();

  const fire = (e: MonitorEvent) => {
    setEvent(e);
    clearTimeout(evtTimer.current);
    evtTimer.current = setTimeout(() => setEvent(null), 3400);
  };

  useEffect(() => {
    const id = setInterval(() => {
      // Occasionally demand shifts to a new level (like diurnal load), so
      // utilisation glides across the thresholds over time rather than sitting still.
      if (Math.random() < 0.22) setpointRef.current = 24 + Math.random() * 70;   // 24–94%
      const prev = utilRef.current;
      const pull = (setpointRef.current - prev) * 0.28;
      const noise = (Math.random() - 0.5) * 6;
      const next = Math.max(14, Math.min(99, Math.round(prev + pull + noise)));
      // Events fire automatically on meaningful crossings — no user action.
      if (next >= 90 && prev < 90 && Math.random() < 0.7) fire('cable_failure');
      else if (prev >= 66 && next < 52 && Math.random() < 0.5) fire('maintenance_complete');
      // Short-term trend vs ~5 ticks (~19s) ago, for "traffic up/down N%" nudges.
      const hist = histRef.current;
      const past = hist.length >= 5 ? hist[hist.length - 5] : hist[0];
      setTrend(Math.round(next - past));
      hist.push(next);
      if (hist.length > 8) hist.shift();
      setUtil(next);
    }, 3800);
    return () => clearInterval(id);
  }, [baseline.utilization]);

  useEffect(() => () => clearTimeout(evtTimer.current), []);

  const live = useMemo<NetworkHealth>(() => {
    const offline = baseline.offline + (event === 'cable_failure' ? 1 : 0);
    const band = bandFor(util, offline);
    const score = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, util - 45) * 1.1 - offline * 10)));
    const attentionCount = baseline.attentionCount + (event === 'cable_failure' ? 1 : 0);
    return { ...baseline, utilization: util, offline, band, score, attentionCount, headline: headlineFor(util, offline, event) };
  }, [baseline, util, event]);

  return { live, event, trend };
}
