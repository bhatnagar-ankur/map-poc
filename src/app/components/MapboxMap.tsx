import { useState, useRef, useCallback, useEffect } from 'react';
import Map, {
  Source, Layer, Marker,
  MapMouseEvent, MapRef, LayerProps,
} from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { motion, AnimatePresence } from 'motion/react';
import { Key } from 'lucide-react';
import { MapControls } from './MapControls';

const MAP_INITIAL_VIEW = { longitude: 10, latitude: 25, zoom: 1.8 };
import { countries, CountryData, StateData, CityData } from '../data/mapData';
import {
  COUNTRY_COORDS, STATE_COORDS, CITY_COORDS,
  ROUTES_GEOJSON, DUCTS_GEOJSON, NETWORK_SITES, NetworkSite,
} from '../data/geoCoordinates';
import { MapViewType } from '../types';
import { T, UTIL, utilPct } from '../theme';
import {
  QuickFilters, AdvancedFilters, sitePassesAdvanced, sitePassesStatus,
} from '../filters';
import type { LayerKey } from './FilterBar';

const STATUS_BADGE: Record<string, string> = {
  active: T.green, inactive: T.text3, warning: T.amber, alert: T.red,
};
const COUNTRY_FILL: Record<string, string> = {
  active: '#D6DAE2', inactive: '#E5E8EE', warning: '#FBE7C2', alert: '#F8D2D4',
};

export interface RouteProps {
  name: string; type: string; utilization: string;
  capacity: string; length: string; aEnd: string; zEnd: string;
}

interface MapboxMapProps {
  focus: MapViewType;
  layers: Record<LayerKey, boolean>;
  quick: QuickFilters;
  advanced: AdvancedFilters;
  selectedDepartment: string;
  selectedCountry: CountryData | null;
  selectedState: StateData | null;
  selectedCity: CityData | null;
  selectedRoute: RouteProps | null;
  selectedSite: NetworkSite | null;
  onCountrySelect: (c: CountryData | null) => void;
  onStateSelect: (s: StateData | null) => void;
  onCitySelect: (c: CityData | null) => void;
  onRouteSelect: (r: RouteProps | null) => void;
  onSiteSelect: (s: NetworkSite | null) => void;
  panelInset: number;
  mapResetKey: number;
}

type HoverKind = 'country' | 'route' | 'duct' | 'site';
interface Hover {
  kind: HoverKind; x: number; y: number;
  title: string; util?: number; statusColor: string; sub?: string;
}
interface Cluster { x: number; y: number; routes: RouteProps[]; }

export function MapboxMap({
  focus, layers, quick, advanced, selectedDepartment,
  selectedCountry, selectedState, selectedCity, selectedRoute, selectedSite,
  onCountrySelect, onStateSelect, onCitySelect, onRouteSelect, onSiteSelect,
  panelInset, mapResetKey,
}: MapboxMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [token, setToken] = useState(() =>
    (import.meta.env.VITE_MAPBOX_TOKEN as string) || localStorage.getItem('mapbox_token') || ''
  );
  const [tokenInput, setTokenInput] = useState('');
  const [hover, setHover] = useState<Hover | null>(null);
  const [hoverCountryId, setHoverCountryId] = useState<string | null>(null);
  const [cluster, setCluster] = useState<Cluster | null>(null);
  const [cursor, setCursor] = useState('grab');
  const [zoom, setZoom] = useState(1.8);
  const hoverRouteId = useRef<number | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyToken = () => {
    if (!tokenInput.trim()) return;
    localStorage.setItem('mapbox_token', tokenInput.trim());
    setToken(tokenInput.trim());
  };

  const baseStyle = 'mapbox://styles/mapbox/light-v11';

  // ── Routes paint expressions (dim, don't remove) ─────────────────
  const routeColorExpr = ['match', ['get', 'utilization'],
    'build_in_progress', UTIL.build_in_progress.color,
    'high', UTIL.high.color, 'medium', UTIL.medium.color, 'low', UTIL.low.color,
    T.text3] as any;

  const routeOpacityExpr = useCallback((): any => {
    if (selectedRoute) {
      return ['case', ['==', ['get', 'name'], selectedRoute.name], 0.95, 0.12];
    }
    if (quick.capacity !== 'all') {
      return ['case', ['==', ['get', 'utilization'], quick.capacity], 0.95, 0.14];
    }
    return 0.9;
  }, [selectedRoute, quick.capacity]);

  const routeWidthExpr = ['case',
    ['boolean', ['feature-state', 'hover'], false], 6,
    ['match', ['get', 'utilization'], 'high', 4, 'medium', 3.4, 'low', 3, 'build_in_progress', 3.4, 3],
  ] as any;

  // ── Imperative layer management ──────────────────────────────────
  const addCustomLayers = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || !map.isStyleLoaded()) return;

    if (!map.getSource('routes-data'))
      map.addSource('routes-data', { type: 'geojson', data: ROUTES_GEOJSON, generateId: true } as any);
    if (!map.getSource('ducts-data'))
      map.addSource('ducts-data', { type: 'geojson', data: DUCTS_GEOJSON } as any);

    if (!map.getLayer('routes-casing'))
      map.addLayer({ id: 'routes-casing', type: 'line', source: 'routes-data',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#FFFFFF', 'line-width': 8, 'line-opacity': 0.5 } } as any);

    if (!map.getLayer('routes-layer'))
      map.addLayer({ id: 'routes-layer', type: 'line', source: 'routes-data',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': routeColorExpr, 'line-width': routeWidthExpr, 'line-opacity': routeOpacityExpr() } } as any);

    if (!map.getLayer('routes-selected'))
      map.addLayer({ id: 'routes-selected', type: 'line', source: 'routes-data',
        filter: ['==', ['get', 'name'], '___'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#000000', 'line-width': 2, 'line-gap-width': 5, 'line-opacity': 0.9 } } as any);

    if (!map.getLayer('ducts-layer'))
      map.addLayer({ id: 'ducts-layer', type: 'line', source: 'ducts-data',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['match', ['get', 'type'], 'submarine', T.amber, T.red],
          'line-width': ['match', ['get', 'type'], 'submarine', 2.5, 1.8],
          'line-opacity': 0.85, 'line-dasharray': [1, 0],
        } } as any);

    syncVisibility();
  }, []);

  const syncVisibility = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map || !map.isStyleLoaded()) return;
    const set = (id: string, show: boolean) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none'); };
    set('routes-layer', layers.routes);
    set('routes-casing', layers.routes);
    set('routes-selected', layers.routes);
    set('ducts-layer', layers.ducts);
  }, [layers]);

  // Re-apply paint when filters / selection change
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !map.getLayer('routes-layer')) return;
    map.setPaintProperty('routes-layer', 'line-opacity', routeOpacityExpr());
    if (map.getLayer('routes-selected'))
      map.setFilter('routes-selected', ['==', ['get', 'name'], selectedRoute?.name || '___'] as any);
  }, [routeOpacityExpr, selectedRoute]);

  useEffect(() => { syncVisibility(); }, [layers, syncVisibility]);

  const handleLoad = useCallback(() => { addCustomLayers(); }, [addCustomLayers]);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const handler = () => addCustomLayers();
    map.on('style.load', handler);
    return () => { map.off('style.load', handler); };
  }, [addCustomLayers]);

  // ── Fly to selection ────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    if (selectedCity) { const c = CITY_COORDS[selectedCity.id]; if (c) mapRef.current.flyTo({ center: [c.lon, c.lat], zoom: 10, duration: 1200 }); }
    else if (selectedState) { const c = STATE_COORDS[selectedState.id]; if (c) mapRef.current.flyTo({ center: [c.lon, c.lat], zoom: 6, duration: 1200 }); }
    else if (selectedCountry) { const c = COUNTRY_COORDS[selectedCountry.id]; if (c) mapRef.current.flyTo({ center: [c.lon, c.lat], zoom: 4, duration: 1200 }); }
    else mapRef.current.flyTo({ center: [10, 25], zoom: 1.8, duration: 1000 });
  }, [selectedCountry, selectedState, selectedCity]);

  // ── Zoom to a selected route (fit its A→Z span) ──────────────────
  useEffect(() => {
    if (!mapRef.current || !selectedRoute) return;
    const feature = ROUTES_GEOJSON.features.find(f => (f.properties as any).name === selectedRoute.name);
    if (!feature) return;
    const coords = feature.geometry.coordinates as [number, number][];
    const lons = coords.map(c => c[0]);
    const lats = coords.map(c => c[1]);
    mapRef.current.fitBounds(
      [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
      // pad past the side panel on the left so the route isn't hidden behind it
      { padding: { top: 90, bottom: 90, left: panelInset + 90, right: 90 }, duration: 1200, maxZoom: 6 }
    );
  }, [selectedRoute]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Zoom to a selected site ──────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !selectedSite) return;
    mapRef.current.flyTo({ center: [selectedSite.lon, selectedSite.lat], zoom: 9, duration: 1200 });
  }, [selectedSite]);

  // ── Reset to the original world view (e.g. when search is cleared) ─
  useEffect(() => {
    if (mapResetKey === 0) return;
    mapRef.current?.flyTo({ center: [10, 25], zoom: 1.8, duration: 1000 });
  }, [mapResetKey]);

  // ── Country layers ───────────────────────────────────────────────
  const buildFillExpression = useCallback(() => {
    const args: any[] = [];
    countries.forEach(c => {
      const dimmed = (selectedDepartment !== 'all' && !c.departments?.includes(selectedDepartment))
        || (quick.continent !== 'all' && c.continent !== quick.continent)
        || (quick.status !== 'all' && c.status !== quick.status);
      args.push(c.id, dimmed ? '#E6EBF3' : (COUNTRY_FILL[c.status] || '#D6DAE2'));
    });
    return ['match', ['get', 'iso_3166_1_alpha_3'], ...args, '#EBF0F7'] as any;
  }, [selectedDepartment, quick.continent, quick.status]);

  const worldviewFilter = ['any', ['==', ['get', 'worldview'], 'all'], ['==', ['get', 'worldview'], 'US']];
  const countryFillLayer: LayerProps = {
    id: 'country-fills', type: 'fill', source: 'country-boundaries', 'source-layer': 'country_boundaries',
    filter: worldviewFilter as any, paint: { 'fill-color': buildFillExpression(), 'fill-opacity': 0.72 },
  };
  const countryHoverLayer: LayerProps = {
    id: 'country-hover', type: 'fill', source: 'country-boundaries', 'source-layer': 'country_boundaries',
    filter: ['==', ['get', 'iso_3166_1_alpha_3'], hover?.kind === 'country' ? (hover as any).id || '___' : '___'] as any,
    paint: { 'fill-color': T.primary, 'fill-opacity': 0.32 },
  };
  const countrySelectedLine: LayerProps = {
    id: 'country-selected-line', type: 'line', source: 'country-boundaries', 'source-layer': 'country_boundaries',
    filter: ['==', ['get', 'iso_3166_1_alpha_3'], selectedCountry?.id || '___'] as any,
    paint: { 'line-color': T.primaryDark, 'line-width': 2.5, 'line-opacity': 1 },
  };
  const countryLines: LayerProps = {
    id: 'country-lines', type: 'line', source: 'country-boundaries', 'source-layer': 'country_boundaries',
    filter: worldviewFilter as any, paint: { 'line-color': '#AEB8CC', 'line-width': 0.5, 'line-opacity': 0.5 },
  };

  // ── Container helpers (edge-aware tooltip) ───────────────────────
  const place = (x: number, y: number, w = 210, h = 76) => {
    const el = mapRef.current?.getContainer();
    const cw = el?.clientWidth ?? window.innerWidth;
    const ch = el?.clientHeight ?? window.innerHeight;
    let left = x + 16, top = y + 14;
    if (left + w > cw - 8) left = x - w - 16;
    if (top + h > ch - 8) top = y - h - 14;
    return { left: Math.max(8, left), top: Math.max(8, top) };
  };

  // ── Hover (Level-1) + dense cluster, debounced ──────────────────
  const setRouteHoverState = (id: number | null) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    if (hoverRouteId.current !== null)
      map.setFeatureState({ source: 'routes-data', id: hoverRouteId.current }, { hover: false });
    hoverRouteId.current = id;
    if (id !== null) map.setFeatureState({ source: 'routes-data', id }, { hover: true });
  };

  const handleMouseMove = useCallback((e: MapMouseEvent) => {
    if (leaveTimer.current) { clearTimeout(leaveTimer.current); leaveTimer.current = null; }
    const map = mapRef.current?.getMap();
    if (!map) return;
    const px = e.point.x, py = e.point.y;

    // Dense de-duplication: query a small box for routes
    if (layers.routes) {
      const box: [[number, number], [number, number]] = [[px - 7, py - 7], [px + 7, py + 7]];
      const rfeat = map.queryRenderedFeatures(box, { layers: map.getLayer('routes-layer') ? ['routes-layer'] : [] });
      if (rfeat.length > 0) {
        const seen = new Set<string>();
        const routes: RouteProps[] = [];
        rfeat.forEach(f => { const p = f.properties as any; if (p && !seen.has(p.name)) { seen.add(p.name); routes.push(p); } });
        if (routes.length > 1) {
          setRouteHoverState((rfeat[0].id as number) ?? null);
          setHover(null);
          setCluster({ x: px, y: py, routes });
          setCursor('pointer');
          return;
        }
        setCluster(null);
        const p = routes[0];
        setRouteHoverState((rfeat[0].id as number) ?? null);
        setHover({ kind: 'route', x: px, y: py, title: p.name, util: utilPct(p.utilization, p.name), statusColor: (UTIL as any)[p.utilization]?.color || T.text3, sub: `${p.aEnd} → ${p.zEnd}` });
        setCursor('pointer');
        return;
      }
      setRouteHoverState(null);
    }

    // Ducts hover
    if (layers.ducts) {
      const dfeat = map.queryRenderedFeatures([[px - 6, py - 6], [px + 6, py + 6]], { layers: map.getLayer('ducts-layer') ? ['ducts-layer'] : [] });
      if (dfeat.length > 0) {
        const p = dfeat[0].properties as any;
        setCluster(null);
        setHover({ kind: 'duct', x: px, y: py, title: p.name, statusColor: p.type === 'submarine' ? T.amber : T.red, sub: `${p.type} · ${p.capacity}` });
        setCursor('pointer');
        return;
      }
    }

    // Country hover
    const cfeat = e.features;
    if (cfeat && cfeat.length > 0) {
      const props = cfeat[0].properties as any;
      const id = props?.iso_3166_1_alpha_3;
      const country = countries.find(c => c.id === id);
      if (id) {
        setCluster(null);
        setHover({
          kind: 'country', x: px, y: py,
          title: country?.name || props?.name_en || id,
          statusColor: country ? STATUS_BADGE[country.status] : T.text3,
          sub: country ? `${country.kpis.facilities} sites · ${country.kpis.revenue}` : undefined,
        });
        setHoverCountryId(id);
        setCursor('pointer');
        return;
      }
    }
    setHover(null); setCluster(null); setHoverCountryId(null); setCursor('grab');
  }, [layers.routes, layers.ducts]);

  const handleMouseLeaveMap = () => {
    leaveTimer.current = setTimeout(() => {
      setHover(null); setCluster(null); setHoverCountryId(null); setRouteHoverState(null); setCursor('grab');
    }, 80);
  };

  // ── Click (Level-2) ──────────────────────────────────────────────
  const handleClick = useCallback((e: MapMouseEvent) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const px = e.point.x, py = e.point.y;

    if (layers.routes) {
      const rfeat = map.queryRenderedFeatures([[px - 6, py - 6], [px + 6, py + 6]], { layers: map.getLayer('routes-layer') ? ['routes-layer'] : [] });
      if (rfeat.length > 0) { onRouteSelect(rfeat[0].properties as any); return; }
    }
    const cfeat = e.features;
    if (cfeat && cfeat.length > 0) {
      const id = (cfeat[0].properties as any)?.iso_3166_1_alpha_3;
      const country = countries.find(c => c.id === id);
      if (country) { onCountrySelect(country); onStateSelect(null); onCitySelect(null); onRouteSelect(null); return; }
    }
    onCountrySelect(null); onStateSelect(null); onCitySelect(null); onRouteSelect(null);
  }, [layers.routes, onCountrySelect, onStateSelect, onCitySelect, onRouteSelect]);

  // ── Visible sites (filtered) ─────────────────────────────────────
  const visibleSites = NETWORK_SITES.filter(s =>
    sitePassesAdvanced(s, advanced) && sitePassesStatus(s, quick));

  // ── Legend ───────────────────────────────────────────────────────
  const legend: { title: string; items: { color: string; label: string; line?: boolean }[] }[] = [];
  if (layers.routes) legend.push({ title: 'Route Utilisation', items: [
    { color: UTIL.high.color, label: 'Utilised > 70%', line: true },
    { color: UTIL.medium.color, label: 'Utilised 30–70%', line: true },
    { color: UTIL.low.color, label: 'Utilised < 30%', line: true },
    { color: UTIL.build_in_progress.color, label: 'Build in progress', line: true },
  ]});
  if (layers.sites) legend.push({ title: 'Sites', items: [
    { color: T.primary, label: 'POP' }, { color: T.orange, label: 'ILA' },
  ]});
  if (legend.length === 0) legend.push({ title: 'Site Status', items: [
    { color: T.green, label: 'Active' }, { color: T.amber, label: 'Warning' }, { color: T.red, label: 'Alert' },
  ]});

  // ── Token gate (only if env token missing) ──────────────────────
  if (!token) {
    return (
      <div className="w-full h-full flex items-center justify-center" style={{ background: T.bg }}>
        <div className="max-w-sm w-full mx-4 rounded-2xl p-8" style={{ background: T.surface, border: `1px solid ${T.border}`, boxShadow: T.shadowLg }}>
          <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4" style={{ background: T.primarySoft }}>
            <Key size={22} style={{ color: T.primary }} />
          </div>
          <h2 className="text-center font-semibold mb-1" style={{ fontSize: 17, color: T.text1 }}>Mapbox Access Token Required</h2>
          <p className="text-center mb-6" style={{ fontSize: 13, color: T.text2 }}>Add VITE_MAPBOX_TOKEN to .env or paste a token below.</p>
          <input type="text" placeholder="pk.eyJ1Ijoi..." value={tokenInput} onChange={e => setTokenInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && applyToken()}
            className="w-full rounded-lg px-3 py-2.5 mb-3 outline-none" style={{ fontSize: 13, background: T.bg, border: `1px solid ${T.border}`, color: T.text1 }} />
          <button onClick={applyToken} className="w-full rounded-lg py-2.5 text-white font-medium hover:opacity-90 transition-opacity" style={{ background: T.primary, fontSize: 14 }}>Connect Mapbox</button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <Map
        ref={mapRef}
        mapboxAccessToken={token}
        initialViewState={MAP_INITIAL_VIEW}
        style={{ width: '100%', height: '100%' }}
        mapStyle={baseStyle}
        interactiveLayerIds={['country-fills']}
        cursor={cursor}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeaveMap}
        onClick={handleClick}
        onZoom={e => setZoom(e.viewState.zoom)}
        onLoad={handleLoad}
        attributionControl={false}
      >
        <Source id="country-boundaries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
          <Layer {...countryFillLayer} />
          <Layer {...{ ...countryHoverLayer, filter: ['==', ['get', 'iso_3166_1_alpha_3'], hoverCountryId || '___'] as any }} />
          <Layer {...countryLines} />
          <Layer {...countrySelectedLine} />
        </Source>

        {/* Site markers (Level-1 hover, Level-2 click) */}
        {layers.sites && visibleSites.map(site => {
          const dimmed = selectedRoute && ![selectedRoute.aEnd, selectedRoute.zEnd].includes(site.id);
          return (
            <Marker key={site.id} longitude={site.lon} latitude={site.lat} anchor="center">
              <div
                onClick={ev => { ev.stopPropagation(); onSiteSelect(site); }}
                onMouseEnter={ev => { const c = mapRef.current?.getContainer().getBoundingClientRect(); setHover({ kind: 'site', x: ev.clientX - (c?.left ?? 0), y: ev.clientY - (c?.top ?? 0), title: site.name, statusColor: site.status === 'Connected' ? T.green : site.status === 'Maintenance' ? T.amber : T.red, sub: `${site.type} · ${site.status}${site.capacity ? ` · ${site.capacity.usedPercent}% used` : ''}` }); }}
                onMouseLeave={() => setHover(null)}
                style={{
                  width: site.type === 'POP' ? 12 : 9, height: site.type === 'POP' ? 12 : 9, borderRadius: '50%',
                  background: site.type === 'POP' ? T.primary : T.orange,
                  border: `2px solid #fff`, boxShadow: `0 0 0 3px ${site.type === 'POP' ? 'rgba(43,107,246,0.25)' : 'rgba(249,115,22,0.25)'}`,
                  cursor: 'pointer', transition: 'transform .12s', opacity: dimmed ? 0.25 : 1,
                }}
                onMouseOver={ev => (ev.currentTarget.style.transform = 'scale(1.4)')}
                onMouseOut={ev => (ev.currentTarget.style.transform = 'scale(1)')}
              />
            </Marker>
          );
        })}

        {/* Country drill-down dots */}
        {focus === 'geomap' && zoom < 3.5 && !selectedCountry &&
          countries.filter(c =>
            !(selectedDepartment !== 'all' && !c.departments?.includes(selectedDepartment)) &&
            (quick.continent === 'all' || c.continent === quick.continent) &&
            (quick.status === 'all' || c.status === quick.status)
          ).map(country => {
            const coords = COUNTRY_COORDS[country.id]; if (!coords) return null;
            return (
              <Marker key={country.id} longitude={coords.lon} latitude={coords.lat} anchor="center">
                <div onClick={() => { onCountrySelect(country); onStateSelect(null); onCitySelect(null); }}
                  style={{ width: 11, height: 11, borderRadius: '50%', cursor: 'pointer', background: STATUS_BADGE[country.status] || T.green, border: '2px solid white', boxShadow: T.shadowSm }}
                  onMouseEnter={ev => (ev.currentTarget.style.transform = 'scale(1.5)')}
                  onMouseLeave={ev => (ev.currentTarget.style.transform = 'scale(1)')} />
              </Marker>
            );
          })}

        {/* State markers */}
        {selectedCountry && !selectedState && selectedCountry.states.map(state => {
          const coords = STATE_COORDS[state.id]; if (!coords) return null;
          return (
            <Marker key={state.id} longitude={coords.lon} latitude={coords.lat} anchor="bottom">
              <div onClick={() => { onStateSelect(state); onCitySelect(null); }} className="flex flex-col items-center cursor-pointer">
                <div style={{ background: T.primary, color: 'white', borderRadius: 8, padding: '3px 8px', fontSize: 11, fontWeight: 600, boxShadow: '0 2px 8px rgba(43,107,246,0.4)', whiteSpace: 'nowrap' }}>{state.name}</div>
                <div style={{ width: 2, height: 6, background: T.primary }} />
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: T.primary, marginTop: -2 }} />
              </div>
            </Marker>
          );
        })}

        {/* City markers */}
        {selectedState && selectedState.cities.map(city => {
          const coords = CITY_COORDS[city.id]; if (!coords) return null;
          const isSel = selectedCity?.id === city.id; const bg = isSel ? T.amber : T.green;
          return (
            <Marker key={city.id} longitude={coords.lon} latitude={coords.lat} anchor="bottom">
              <div onClick={() => onCitySelect(city)} className="flex flex-col items-center cursor-pointer">
                <div style={{ background: bg, color: 'white', borderRadius: 8, padding: '3px 8px', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>{city.name}</div>
                <div style={{ width: 2, height: 5, background: bg }} />
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: bg, marginTop: -2 }} />
              </div>
            </Marker>
          );
        })}

      </Map>

      {/* Zoom + reset control — top-right */}
      <MapControls mapRef={mapRef} initialView={MAP_INITIAL_VIEW} top={12} />

      {/* ── Level-1 hover tooltip ─────────────────────────────────── */}
      <AnimatePresence>
        {hover && !cluster && (() => {
          const pos = place(hover.x, hover.y);
          return (
            <motion.div key="tt" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.1 }}
              className="absolute z-40 pointer-events-none" style={{ left: pos.left, top: pos.top }}>
              <div className="rounded-xl overflow-hidden" style={{ background: T.surface, boxShadow: T.shadowMd, border: `1px solid ${T.border}`, minWidth: 150, maxWidth: 220 }}>
                <div className="px-3 py-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: hover.statusColor }} />
                  <span className="font-semibold truncate" style={{ fontSize: 12.5, color: T.text1 }}>{hover.title}</span>
                </div>
                {(hover.util !== undefined || hover.sub) && (
                  <div className="px-3 pb-2.5 -mt-0.5">
                    {hover.util !== undefined && (
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: '#EAEEF5' }}>
                          <div className="h-full rounded-full" style={{ width: `${hover.util}%`, background: hover.statusColor }} />
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 700, color: hover.statusColor }}>{hover.util}%</span>
                      </div>
                    )}
                    {hover.sub && <div style={{ fontSize: 10.5, color: T.text3 }}>{hover.sub}</div>}
                  </div>
                )}
                <div className="px-3 pb-2" style={{ fontSize: 9.5, color: T.text3 }}>Click for full details</div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ── Dense-area cluster popover (de-dup) ────────────────────── */}
      <AnimatePresence>
        {cluster && (() => {
          const pos = place(cluster.x, cluster.y, 240, 40 + cluster.routes.length * 30);
          return (
            <motion.div key="cl" initial={{ opacity: 0, scale: 0.94, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 6 }} transition={{ duration: 0.14 }}
              className="absolute z-40" style={{ left: pos.left, top: pos.top, width: 240 }}>
              <div className="rounded-xl overflow-hidden" style={{ background: T.surface, boxShadow: T.shadowLg, border: `1px solid ${T.border}` }}>
                <div className="px-3 py-2 flex items-center justify-between" style={{ borderBottom: `1px solid ${T.border}`, background: T.surfaceAlt }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: T.text1 }}>{cluster.routes.length} routes here</span>
                  <span style={{ fontSize: 10, color: T.text3 }}>overlapping</span>
                </div>
                <div className="py-1 max-h-56 overflow-y-auto custom-scrollbar">
                  {cluster.routes.map((r, i) => {
                    const pct = utilPct(r.utilization, r.name);
                    const col = (UTIL as any)[r.utilization]?.color || T.text3;
                    return (
                      <button key={i} onClick={() => { onRouteSelect(r); setCluster(null); }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-slate-50 transition-colors text-left">
                        <span style={{ width: 14, height: 3, borderRadius: 2, background: col }} />
                        <span className="flex-1 truncate" style={{ fontSize: 12, color: T.text1 }}>{r.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: col }}>{pct}%</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ── Legend — right edge, vertically centred, compact ── */}
      <div className="absolute z-20 rounded-xl" style={{ right: 14, top: '50%', transform: 'translateY(-50%)', padding: '8px 10px', background: 'rgba(255,255,255,0.97)', border: `1px solid ${T.border}`, boxShadow: T.shadowMd, backdropFilter: 'blur(8px)' }}>
        {legend.map((grp, gi) => (
          <div key={grp.title} style={{ marginTop: gi ? 8 : 0 }}>
            <div style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: T.text3, marginBottom: 4 }}>{grp.title}</div>
            {grp.items.map((it, ii) => (
              <div key={it.label} className="flex items-center gap-1.5" style={{ marginBottom: ii === grp.items.length - 1 ? 0 : 4 }}>
                {it.line ? <div style={{ width: 15, height: 3, borderRadius: 2, background: it.color }} /> : <div style={{ width: 8, height: 8, borderRadius: '50%', background: it.color }} />}
                <span style={{ fontSize: 10.5, color: T.text1 }}>{it.label}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
