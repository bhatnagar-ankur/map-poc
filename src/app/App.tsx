import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Header } from './components/Header';
import { Login } from './components/Login';
import { MapboxMap, RouteProps } from './components/MapboxMap';
import { LeftPanel } from './components/LeftPanel';
import { FilterBar, LayerKey, ViewMode } from './components/FilterBar';
import { ScopeTabs } from './components/ScopeTabs';
import { Dashboard } from './components/Dashboard';
import { Sidebar, AppPage } from './components/Sidebar';
import { AskExi } from './components/AskExi';
import { Loader } from './components/Loader';
import { DashLayerKey, matchDashLayer } from './data/dashboardData';
import { countries, CountryData, StateData, CityData } from './data/mapData';
import { NETWORK_SITES, NetworkSite, ROUTES_GEOJSON, DUCTS_GEOJSON } from './data/geoCoordinates';
import { MapViewType } from './types';
import { T } from './theme';
import {
  QuickFilters, AdvancedFilters, DEFAULT_QUICK, DEFAULT_ADVANCED,
  sitePassesAdvanced, sitePassesStatus,
} from './filters';
import { interpretQuery, routeMatchesPair, AIChip, AIDim, AIPatch, AIResult, AISearchState, PlaceInfo } from './aiSearch';
import { AIMode } from './components/AIMode';
import { respond, AITurn, AIContext, EMPTY_CONTEXT } from './aiConversation';
import { Mascot, computeNetworkHealth, AppContext, AssistantAction } from './Mascot';

// Static datasets → one health snapshot for the whole session.
const NETWORK_HEALTH = computeNetworkHealth();

const AI_IDLE: AISearchState = {
  open: false, loading: false, mode: 'result', query: '',
  summary: [], chips: [], results: [], clarify: [], refinements: [], noResultSuggestions: [],
};

const PANEL_W = 344;
const LAYER_FOR: Record<MapViewType, LayerKey | null> = {
  geomap: null, sites: 'sites', routes: 'routes', ducts: 'ducts',
};

export default function App() {
  const [authed, setAuthed] = useState(() => localStorage.getItem('exa_authed') === '1');
  const [booting, setBooting] = useState(false);   // Exi boot loader after login
  const [page, setPage] = useState<AppPage>('dashboard');   // landing page (PRD §3)
  const [dashLayer, setDashLayer] = useState<DashLayerKey>('fibre_routes');   // dashboard's active layer
  const [focus, setFocus] = useState<MapViewType>('geomap');
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({ sites: true, routes: true, ducts: true });
  const [quick, setQuick] = useState<QuickFilters>(DEFAULT_QUICK);
  const [advanced, setAdvanced] = useState<AdvancedFilters>(DEFAULT_ADVANCED);
  const [view, setView] = useState<ViewMode>('map');

  const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
  const [selectedState, setSelectedState] = useState<StateData | null>(null);
  const [selectedCity, setSelectedCity] = useState<CityData | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<RouteProps | null>(null);
  const [selectedSite, setSelectedSite] = useState<NetworkSite | null>(null);

  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [panelOpen, setPanelOpen] = useState(true);

  // ── Inline AI-enabled search (interprets NL → existing filters) ──
  const [ai, setAi] = useState<AISearchState>(AI_IDLE);
  // ── AI Mode (full-page conversational workspace) ──
  const [aiMode, setAiMode] = useState(false);
  const [conversation, setConversation] = useState<AITurn[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const aiContextRef = useRef<AIContext>(EMPTY_CONTEXT);   // remembered conversation context
  const [mapResetKey, setMapResetKey] = useState(0);
  const aiTimer = useRef<ReturnType<typeof setTimeout>>();
  const inlineTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => { clearTimeout(aiTimer.current); clearTimeout(inlineTimer.current); }, []);

  // ── Focus change: enable the matching layer, reset selection ──
  const handleFocusChange = useCallback((v: MapViewType) => {
    setFocus(v);
    const lk = LAYER_FOR[v];
    if (lk) setLayers(prev => ({ ...prev, [lk]: true }));
    setSelectedCountry(null); setSelectedState(null); setSelectedCity(null);
    setSelectedRoute(null); setSelectedSite(null);
    setPanelOpen(true);
  }, []);

  const handleCountrySelect = useCallback((country: CountryData | null) => {
    setSelectedCountry(country); setSelectedState(null); setSelectedCity(null);
    setSelectedRoute(null); setSelectedSite(null);
    if (country) setPanelOpen(true);
  }, []);
  const handleStateSelect = useCallback((s: StateData | null) => { setSelectedState(s); setSelectedCity(null); if (s) setPanelOpen(true); }, []);
  const handleCitySelect = useCallback((c: CityData | null) => { setSelectedCity(c); if (c) setPanelOpen(true); }, []);
  const handleRouteSelect = useCallback((r: RouteProps | null) => { setSelectedRoute(r); if (r) { setSelectedSite(null); setPanelOpen(true); } }, []);
  const handleSiteSelect = useCallback((s: NetworkSite | null) => { setSelectedSite(s); if (s) { setSelectedRoute(null); setPanelOpen(true); } }, []);

  const handleSearchNavigate = useCallback((path: string[]) => {
    if (path.length === 0) return;
    const country = countries.find(c => c.name === path[0]); if (!country) return;
    setFocus('geomap'); setSelectedRoute(null); setSelectedSite(null);
    setSelectedCountry(country); setPanelOpen(true);
    if (path.length >= 2) {
      const state = country.states.find(s => s.name === path[1]);
      if (state) { setSelectedState(state); if (path.length >= 3) { const city = state.cities.find(c => c.name === path[2]); if (city) setSelectedCity(city); } }
    } else { setSelectedState(null); setSelectedCity(null); }
  }, []);

  // Apply an interpreted patch through the *existing* filter setters — the
  // AI never bypasses the engine, it just drives the same controls.
  const applyPatch = useCallback((patch: AIPatch) => {
    if (patch.navigate?.length) handleSearchNavigate(patch.navigate);
    else if (patch.focus) handleFocusChange(patch.focus);
    if (patch.quick) setQuick(prev => ({ ...prev, ...patch.quick }));
    if (patch.advanced?.length) {
      setAdvanced(prev => {
        let next = prev;
        for (const { group, ids } of patch.advanced!)
          next = { ...next, [group]: next[group].map(i => ({ ...i, checked: ids.includes(i.id) })) };
        return next;
      });
    }
  }, [handleSearchNavigate, handleFocusChange]);

  // ── Inline AI search (the existing AI-enabled dropdown) ──────────
  // Reset exactly the one dimension an AI chip controls.
  const revertDim = useCallback((dim: AIDim) => {
    if (dim.type === 'capacity') setQuick(p => ({ ...p, capacity: 'all' }));
    else if (dim.type === 'continent') setQuick(p => ({ ...p, continent: 'all' }));
    else if (dim.type === 'status') setQuick(p => ({ ...p, status: 'all' }));
    else if (dim.type === 'advanced')
      setAdvanced(p => ({ ...p, [dim.group]: p[dim.group].map(i => ({ ...i, checked: true })) }));
    // 'focus' has no meaningful revert — leave the current layer in place.
  }, []);

  // Matching entities for the resolved filters — listed in the dropdown so the
  // user can tap one and jump straight to it. Uses the same predicates the map
  // + counts use, so the list always agrees with "Showing N matching …".
  const buildAIResults = useCallback((f: MapViewType, q: QuickFilters, adv: AdvancedFilters, endpoints?: [PlaceInfo, PlaceInfo]): AIResult[] => {
    if (f === 'routes') {
      return ROUTES_GEOJSON.features
        .filter(ft => q.capacity === 'all' || (ft.properties as any).utilization === q.capacity)
        .filter(ft => !endpoints || routeMatchesPair((ft.properties as any).name, endpoints))
        .map(ft => { const p = ft.properties as any; return { kind: 'route', id: p.name, title: p.name, sub: `${p.aEnd} → ${p.zEnd} · ${p.length}` }; });
    }
    if (f === 'sites') {
      return NETWORK_SITES.filter(s => sitePassesAdvanced(s, adv) && sitePassesStatus(s, q))
        .map(s => ({ kind: 'site', id: s.id, title: s.name, sub: `${s.popType} · ${s.address.split(',')[0]}` }));
    }
    if (f === 'ducts') {
      return DUCTS_GEOJSON.features.map((ft, i) => { const p = ft.properties as any; return { kind: 'duct', id: p.name ?? String(i), title: p.name, sub: p.type === 'submarine' ? 'Submarine cable' : 'Terrestrial cable' }; });
    }
    return countries
      .filter(c => (q.continent === 'all' || c.continent === q.continent) && (q.status === 'all' || c.status === q.status))
      .map(c => ({ kind: 'country', id: c.id, title: c.name, sub: c.continent }));
  }, []);

  const runAISearch = useCallback((query: string) => {
    const q = query.trim();
    if (!q) return;
    clearTimeout(inlineTimer.current);
    setAi({ ...AI_IDLE, open: true, loading: true, query: q });
    // Global: every AI query keeps the dashboard's visible layer in sync, on either page.
    const dl = matchDashLayer(q); if (dl) setDashLayer(dl);
    // Simulate async interpretation so the loading affordance is visible.
    inlineTimer.current = setTimeout(() => {
      const interp = interpretQuery(q);
      let results: AIResult[] = [];
      if (interp.kind === 'resolved') {
        applyPatch(interp.patch);
        // From the dashboard, a query that resolves to a specific place/entity jumps
        // to the Map page where that detail actually lives — true global search.
        if (page === 'dashboard' && interp.patch.navigate?.length) setPage('map');
        const nextQuick = { ...quick, ...(interp.patch.quick ?? {}) };
        let nextAdv = advanced;
        for (const { group, ids } of interp.patch.advanced ?? [])
          nextAdv = { ...nextAdv, [group]: nextAdv[group].map(i => ({ ...i, checked: ids.includes(i.id) })) };
        results = buildAIResults(interp.patch.focus ?? focus, nextQuick, nextAdv, interp.routeEndpoints);
      }
      setAi({
        open: true, loading: false,
        mode: interp.kind === 'ambiguous' ? 'clarify' : interp.kind === 'empty' ? 'empty' : 'result',
        query: q,
        summary: interp.summary, chips: interp.chips, results,
        clarify: interp.clarify, refinements: interp.refinements,
        noResultSuggestions: interp.noResultSuggestions,
      });
    }, 650);
  }, [applyPatch, buildAIResults, quick, advanced, focus, page]);

  // Tap a listed result → select it (zoom + open its detail), close the panel.
  // Results are map entities, so make sure we're on the Map page first.
  const selectAIResult = useCallback((r: AIResult) => {
    setPage('map');
    if (r.kind === 'route') {
      const ft = ROUTES_GEOJSON.features.find(f => (f.properties as any).name === r.id);
      if (ft) handleRouteSelect(ft.properties as unknown as RouteProps);
    } else if (r.kind === 'site') {
      const s = NETWORK_SITES.find(s => s.id === r.id); if (s) handleSiteSelect(s);
    } else if (r.kind === 'country') {
      const c = countries.find(c => c.id === r.id); if (c) handleCountrySelect(c);
    }
    setAi(prev => ({ ...prev, open: false }));
  }, [handleRouteSelect, handleSiteSelect, handleCountrySelect]);

  const removeAIChip = useCallback((chip: AIChip) => {
    revertDim(chip.dim);
    setAi(prev => ({ ...prev, chips: prev.chips.filter(c => c.key !== chip.key) }));
  }, [revertDim]);

  const clearAISearch = useCallback(() => {
    ai.chips.forEach(c => revertDim(c.dim));
    setAi(AI_IDLE);
  }, [ai.chips, revertDim]);

  // Hide the inline panel but leave applied filters in place.
  const dismissAIPanel = useCallback(() => setAi(prev => ({ ...prev, open: false })), []);

  // Clearing the search resets the inline AI assistant, deselects everything,
  // and flies the map back to its original world view.
  const resetSearch = useCallback(() => {
    clearAISearch();
    setSelectedCountry(null); setSelectedState(null); setSelectedCity(null);
    setSelectedRoute(null); setSelectedSite(null);
    setMapResetKey(k => k + 1);
  }, [clearAISearch]);

  // ── AI Mode (full-page conversation) ────────────────────────────
  // Send a message in AI Mode. Each turn is interpreted against the
  // *remembered* context (so refinements like "only backbone routes" and
  // region switches like "what about Bengaluru?" work), then its patch is
  // applied through the same filter setters — keeping the map in sync.
  const sendMessage = useCallback((text: string) => {
    const q = text.trim();
    if (!q) return;
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setConversation(prev => [...prev, { id: `u-${uid}`, role: 'user', text: q }]);
    setAiLoading(true);
    const dl = matchDashLayer(q); if (dl) setDashLayer(dl);   // keep dashboard layer in sync (global)
    clearTimeout(aiTimer.current);
    // Brief delay so the "analysing…" affordance reads as deliberate work.
    aiTimer.current = setTimeout(() => {
      const { context, patch, ai } = respond(q, aiContextRef.current);
      aiContextRef.current = context;
      if (patch.focus || patch.quick || patch.advanced) applyPatch(patch);
      setConversation(prev => [...prev, { id: `a-${uid}`, role: 'ai', ...ai }]);
      setAiLoading(false);
    }, 600);
  }, [applyPatch, page]);

  // Toggle into the AI workspace; if the user had typed something, seed it as
  // the first message. Re-opening with an existing conversation just resumes it.
  const enterAIMode = useCallback((seed?: string) => {
    setAi(prev => ({ ...prev, open: false }));   // tuck away the inline dropdown
    setAiMode(true);
    if (seed) sendMessage(seed);
  }, [sendMessage]);

  // Back — close the overlay but keep every applied filter and the conversation,
  // so nothing is lost on the round trip (returns to whichever page you came from).
  const exitAIMode = useCallback(() => { setAiMode(false); setPanelOpen(true); }, []);
  // View on Map — close the overlay and land on the Map page (where map detail lives).
  const viewMapFromAI = useCallback(() => { setAiMode(false); setPanelOpen(true); setPage('map'); }, []);

  // ── Assistant ("Exi") action handler — every intent is fulfilled with the
  // setters App already owns, so the copilot never bypasses the app's engine. ──
  const handleAssistantAction = useCallback((a: AssistantAction) => {
    switch (a.kind) {
      case 'openDashboard': setPage('dashboard'); break;
      case 'openMap': setPage('map'); break;
      case 'focus': setPage('map'); handleFocusChange(a.focus); break;
      case 'quick':
        setPage('map');
        applyPatch({ quick: { ...(a.capacity ? { capacity: a.capacity } : {}), ...(a.status ? { status: a.status } : {}), ...(a.continent ? { continent: a.continent } : {}) } });
        break;
      case 'openRoute': {
        const ft = ROUTES_GEOJSON.features.find(f => (f.properties as any).name === a.name);
        if (ft) { setPage('map'); setFocus('routes'); setLayers(p => ({ ...p, routes: true })); handleRouteSelect(ft.properties as unknown as RouteProps); }
        break;
      }
      case 'openSite': {
        const s = NETWORK_SITES.find(s => s.id === a.id);
        if (s) { setPage('map'); setFocus('sites'); setLayers(p => ({ ...p, sites: true })); handleSiteSelect(s); }
        break;
      }
      case 'openCountry': {
        const c = countries.find(c => c.name === a.name);
        if (c) { setPage('map'); setFocus('geomap'); handleCountrySelect(c); }
        break;
      }
      case 'dashLayer': setPage('dashboard'); setDashLayer(a.layer); break;
      case 'enterAIMode': enterAIMode(a.seed); break;
    }
  }, [applyPatch, handleFocusChange, handleRouteSelect, handleSiteSelect, handleCountrySelect, enterAIMode]);

  const breadcrumbs = [
    { label: 'World', onClick: () => { setSelectedCountry(null); setSelectedState(null); setSelectedCity(null); } },
    ...(selectedCountry ? [{ label: selectedCountry.name, onClick: () => { setSelectedState(null); setSelectedCity(null); } }] : []),
    ...(selectedState ? [{ label: selectedState.name, onClick: () => { setSelectedCity(null); } }] : []),
    ...(selectedCity ? [{ label: selectedCity.name, onClick: () => {} }] : []),
  ];

  // ── Live result counts for the FilterBar ──
  const { resultCount, totalCount, resultNoun } = useMemo(() => {
    if (focus === 'routes') {
      const total = ROUTES_GEOJSON.features.length;
      const result = ROUTES_GEOJSON.features.filter(f => quick.capacity === 'all' || (f.properties as any).utilization === quick.capacity).length;
      return { resultCount: result, totalCount: total, resultNoun: 'routes' };
    }
    if (focus === 'sites') {
      const total = NETWORK_SITES.length;
      const result = NETWORK_SITES.filter(s => sitePassesAdvanced(s, advanced) && sitePassesStatus(s, quick)).length;
      return { resultCount: result, totalCount: total, resultNoun: 'sites' };
    }
    if (focus === 'ducts') {
      const total = DUCTS_GEOJSON.features.length;
      return { resultCount: total, totalCount: total, resultNoun: 'cables' };
    }
    const total = countries.length;
    const result = countries.filter(c =>
      (quick.continent === 'all' || c.continent === quick.continent) &&
      (quick.status === 'all' || c.status === quick.status)).length;
    return { resultCount: result, totalCount: total, resultNoun: 'countries' };
  }, [focus, quick, advanced]);

  // What the copilot knows about "where the user is" right now.
  const assistantContext = useMemo<AppContext>(() => {
    const selectionKind = selectedRoute ? 'route' : selectedSite ? 'site' : selectedCity ? 'city' : selectedState ? 'state' : selectedCountry ? 'country' : null;
    const selectionLabel = selectedRoute?.name ?? selectedSite?.name ?? selectedCity?.name ?? selectedState?.name ?? selectedCountry?.name ?? null;
    const advancedTouched = (Object.values(advanced) as { checked: boolean }[][]).some(g => g.some(i => !i.checked));
    const filtered = quick.capacity !== 'all' || quick.continent !== 'all' || quick.status !== 'all' || advancedTouched;
    return {
      page: page === 'ask' ? 'map' : page, view, focus, dashLayer, aiMode,
      selectionKind, selectionLabel, filtered,
      resultCount, totalCount, resultNoun,
      firstVisit: false,
    };
  }, [page, view, focus, dashLayer, aiMode, selectedRoute, selectedSite, selectedCity, selectedState, selectedCountry, quick, advanced, resultCount, totalCount, resultNoun]);

  const showPanel = panelOpen && view === 'map';
  const legendInset = showPanel ? PANEL_W + 8 : 0;

  // ── Auth gate ──
  if (!authed) {
    return <Login onLogin={() => { localStorage.setItem('exa_authed', '1'); setAuthed(true); setBooting(true); }} />;
  }

  return (
    <div className="w-screen h-screen flex overflow-hidden" style={{ background: T.bg }}>
      {/* ── Side navigation (collapsed icon-rail by default; expands to push content) ── */}
      <Sidebar
        page={page}
        onPageChange={setPage}
        onSignOut={() => { localStorage.removeItem('exa_authed'); setAuthed(false); }}
      />

      {/* ── Main column ── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
      <Header
        page={page}
        onPageChange={setPage}
        onSearchNavigate={handleSearchNavigate}
        onSignOut={() => { localStorage.removeItem('exa_authed'); setAuthed(false); }}
        ai={ai}
        onAISearch={runAISearch}
        onAIChipRemove={removeAIChip}
        onAIResultSelect={selectAIResult}
        onAIClear={clearAISearch}
        onAIDismiss={dismissAIPanel}
        onClearSearch={resetSearch}
        aiResultNoun={resultNoun}
        aiModeOn={aiMode}
        onToggleAIMode={enterAIMode}
      />

      {page === 'map' && (
        <FilterBar
          focus={focus}
          quick={quick} onQuickChange={setQuick}
          advanced={advanced} onAdvancedChange={setAdvanced}
          layers={layers} onLayersChange={setLayers}
          view={view} onViewChange={setView}
          selectedDepartment={selectedDepartment} onDepartmentChange={setSelectedDepartment}
          resultCount={resultCount} totalCount={totalCount} resultNoun={resultNoun}
        />
      )}

      <div className="flex-1 relative overflow-hidden" style={{ padding: page === 'dashboard' || page === 'ask' ? '12px' : '0 12px 12px' }}>
        {page === 'dashboard' ? (
          <Dashboard activeLayer={dashLayer} onLayerChange={setDashLayer} />
        ) : page === 'ask' ? (
          <AskExi
            ctx={assistantContext}
            health={NETWORK_HEALTH}
            selection={{ country: selectedCountry, site: selectedSite, route: selectedRoute as any }}
            onAction={handleAssistantAction}
          />
        ) : view === 'map' ? (
          <>
            {/* Map — primary canvas */}
            <div className="w-full h-full rounded-2xl overflow-hidden" style={{ boxShadow: T.shadowMd }}>
              <MapboxMap
                focus={focus}
                layers={layers}
                quick={quick}
                advanced={advanced}
                selectedDepartment={selectedDepartment}
                selectedCountry={selectedCountry}
                selectedState={selectedState}
                selectedCity={selectedCity}
                selectedRoute={selectedRoute}
                selectedSite={selectedSite}
                onCountrySelect={handleCountrySelect}
                onStateSelect={handleStateSelect}
                onCitySelect={handleCitySelect}
                onRouteSelect={handleRouteSelect}
                onSiteSelect={handleSiteSelect}
                panelInset={legendInset}
                mapResetKey={mapResetKey}
              />
            </div>

            {/* Collapsible side panel */}
            <AnimatePresence>
              {showPanel && (
                <motion.div
                  initial={{ x: -PANEL_W - 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -PANEL_W - 20, opacity: 0 }}
                  transition={{ type: 'spring', damping: 30, stiffness: 260 }}
                  className="absolute top-3 left-3 bottom-3 z-20 rounded-2xl overflow-hidden flex flex-col"
                  style={{ width: PANEL_W, boxShadow: T.shadowLg, border: `1px solid ${T.border}` }}
                >
                  <ScopeTabs focus={focus} onFocusChange={handleFocusChange} />
                  <div className="flex-1 min-h-0">
                    <LeftPanel
                      focus={focus}
                      selectedCountry={selectedCountry}
                      selectedState={selectedState}
                      selectedCity={selectedCity}
                      selectedRoute={selectedRoute}
                      selectedSite={selectedSite}
                      quick={quick}
                      department={selectedDepartment}
                      breadcrumbs={breadcrumbs}
                      layout="map"
                      onClose={() => setPanelOpen(false)}
                      onCountrySelect={handleCountrySelect}
                      onRouteSelect={handleRouteSelect}
                      onSiteSelect={handleSiteSelect}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Collapse / expand handle */}
            <button
              onClick={() => setPanelOpen(o => !o)}
              className="absolute top-1/2 z-30 flex items-center justify-center rounded-full transition-all hover:scale-105"
              style={{
                left: showPanel ? PANEL_W + 6 : 18, marginTop: -18,
                width: 30, height: 36, background: T.surface, border: `1px solid ${T.border}`,
                boxShadow: T.shadowMd, transition: 'left .25s',
              }}
              title={showPanel ? 'Collapse panel' : 'Expand panel'}
            >
              {showPanel ? <ChevronLeft size={16} style={{ color: T.text2 }} /> : <ChevronRight size={16} style={{ color: T.text2 }} />}
            </button>
          </>
        ) : (
          /* List view — full-width card list */
          <div className="w-full h-full rounded-2xl overflow-hidden flex flex-col" style={{ boxShadow: T.shadowMd, border: `1px solid ${T.border}` }}>
            <ScopeTabs focus={focus} onFocusChange={handleFocusChange} />
            <div className="flex-1 min-h-0">
              <LeftPanel
                focus={focus}
                selectedCountry={selectedCountry}
                selectedState={selectedState}
                selectedCity={selectedCity}
                selectedRoute={selectedRoute}
                selectedSite={selectedSite}
                quick={quick}
                department={selectedDepartment}
                breadcrumbs={breadcrumbs}
                layout="list"
                onCountrySelect={handleCountrySelect}
                onRouteSelect={handleRouteSelect}
                onSiteSelect={handleSiteSelect}
              />
            </div>
          </div>
        )}
      </div>
      </div>{/* ── end main column ── */}

      {/* ── AI Mode — full-screen conversational workspace ── */}
      <AnimatePresence>
        {aiMode && (
          <AIMode
            conversation={conversation}
            loading={aiLoading}
            onSend={sendMessage}
            onClose={exitAIMode}
            onViewMap={viewMapFromAI}
          />
        )}
      </AnimatePresence>

      {/* ── Exi — the always-on infrastructure copilot (present on every page) ── */}
      <Mascot
        ctx={assistantContext}
        health={NETWORK_HEALTH}
        selection={{ country: selectedCountry, site: selectedSite, route: selectedRoute as any }}
        hidden={aiMode || page === 'ask'}
        onAction={handleAssistantAction}
      />

      {/* ── Exi boot loader — plays after login, then fades into the dashboard ── */}
      <AnimatePresence>
        {booting && <Loader onDone={() => setBooting(false)} />}
      </AnimatePresence>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.12); border-radius: 3px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.22); }
      `}</style>
    </div>
  );
}
