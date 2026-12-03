import { useMemo, useRef, useState, useCallback } from 'react';
import Map, { Source, Layer, LayerProps, MapRef, MapMouseEvent } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { T } from '../theme';
import { MapControls } from './MapControls';

const DASH_INITIAL_VIEW = { longitude: -35, latitude: 48, zoom: 2.3 };
import {
  DashLayerKey, DASH_COUNTRY_ISO, DASH_COLOR,
  DASH_POPS, DASH_CITIES, DASH_SUBSEA_STATIONS,
  DASH_FIBRE_ROUTES, DASH_TRANSATLANTIC, DASH_SUBSEA_CABLES,
} from '../data/dashboardData';

type Geom = 'point' | 'line' | 'country';
const GEOM: Record<DashLayerKey, Geom> = {
  fibre_routes: 'line', owned_terrestrial: 'line', transatlantic: 'line', owned_subsea: 'line',
  pops: 'point', cities: 'point', subsea_stations: 'point', countries: 'country',
};

const POINT_DATA = { pops: DASH_POPS, cities: DASH_CITIES, subsea_stations: DASH_SUBSEA_STATIONS } as const;
const LINE_DATA = {
  fibre_routes: DASH_FIBRE_ROUTES, owned_terrestrial: DASH_FIBRE_ROUTES,
  transatlantic: DASH_TRANSATLANTIC, owned_subsea: DASH_SUBSEA_CABLES,
} as const;

interface Tip { x: number; y: number; label: string; sub?: string; }

export function DashboardMap({ activeLayer }: { activeLayer: DashLayerKey }) {
  const token = (import.meta.env.VITE_MAPBOX_TOKEN as string) || localStorage.getItem('mapbox_token') || '';
  const mapRef = useRef<MapRef>(null);
  const geom = GEOM[activeLayer];
  const color = DASH_COLOR[activeLayer];
  const [tip, setTip] = useState<Tip | null>(null);
  const [cursor, setCursor] = useState('grab');

  const layerId = geom === 'point' ? 'dash-point' : geom === 'line' ? 'dash-line' : 'dash-country-fill';

  const pointRadius = activeLayer === 'subsea_stations' ? 5 : 3.4;
  const circlePaint: LayerProps['paint'] = useMemo(() => ({
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, pointRadius * 0.7, 4, pointRadius, 6, pointRadius * 1.6],
    'circle-color': color,
    'circle-opacity': 0.82,
    'circle-stroke-width': 0.8,
    'circle-stroke-color': '#FFFFFF',
  }), [color, pointRadius]);

  const linePaint: LayerProps['paint'] = {
    'line-color': color,
    'line-width': activeLayer === 'transatlantic' ? 2.4 : 1.6,
    'line-opacity': 0.9,
  };
  const lineDash = (activeLayer === 'owned_subsea' || activeLayer === 'transatlantic') ? [2, 2] : undefined;

  // ── Hover interactivity: tooltip + pointer cursor ──
  const onMove = useCallback((e: MapMouseEvent) => {
    const f = e.features?.[0];
    if (!f) { if (tip) setTip(null); setCursor('grab'); return; }
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const label = String(p.name ?? p.name_en ?? p.NAME ?? 'Unknown');
    const sub = p.metro && p.metro !== p.name ? `near ${p.metro}` : undefined;
    setTip({ x: e.point.x, y: e.point.y, label, sub });
    setCursor('pointer');
  }, [tip]);

  const onLeave = useCallback(() => { setTip(null); setCursor('grab'); }, []);

  if (!token) {
    return (
      <div className="w-full h-full flex items-center justify-center" style={{ background: T.surfaceAlt }}>
        <p style={{ fontSize: 13, color: T.text2 }}>Add <code>VITE_MAPBOX_TOKEN</code> to <code>.env</code> to load the map.</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative">
      <Map
        ref={mapRef}
        mapboxAccessToken={token}
        initialViewState={DASH_INITIAL_VIEW}
        style={{ width: '100%', height: '100%' }}
        mapStyle="mapbox://styles/mapbox/light-v11"
        projection={{ name: 'mercator' }}
        dragRotate={false}
        pitchWithRotate={false}
        attributionControl={false}
        interactiveLayerIds={[layerId]}
        cursor={cursor}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
      >
        {/* Countries — highlight the 37 ISO-3 footprint */}
        {geom === 'country' && (
          <Source id="dash-countries" type="vector" url="mapbox://mapbox.country-boundaries-v1">
            <Layer
              id="dash-country-fill"
              type="fill"
              source-layer="country_boundaries"
              filter={['in', ['get', 'iso_3166_1_alpha_3'], ['literal', DASH_COUNTRY_ISO]] as any}
              paint={{ 'fill-color': color, 'fill-opacity': 0.2 }}
            />
            <Layer
              id="dash-country-line"
              type="line"
              source-layer="country_boundaries"
              filter={['in', ['get', 'iso_3166_1_alpha_3'], ['literal', DASH_COUNTRY_ISO]] as any}
              paint={{ 'line-color': color, 'line-width': 0.9, 'line-opacity': 0.6 }}
            />
          </Source>
        )}

        {/* Line layers — fibre / subsea / transatlantic */}
        {geom === 'line' && (
          <Source id="dash-lines" type="geojson" data={LINE_DATA[activeLayer as keyof typeof LINE_DATA] as any}>
            <Layer id="dash-line" type="line" paint={{ ...linePaint, ...(lineDash ? { 'line-dasharray': lineDash } : {}) }}
              layout={{ 'line-cap': 'round', 'line-join': 'round' }} />
          </Source>
        )}

        {/* Point layers — PoPs / Cities / Landing stations (all plotted, no clustering) */}
        {geom === 'point' && (
          <Source id="dash-points" type="geojson" data={POINT_DATA[activeLayer as keyof typeof POINT_DATA] as any}>
            <Layer id="dash-point" type="circle" paint={circlePaint} />
          </Source>
        )}
      </Map>

      {/* Zoom + reset control — top-right (matching the map view), pushed below the KPI cards */}
      <MapControls mapRef={mapRef} initialView={DASH_INITIAL_VIEW} top={124} />

      {/* Hover tooltip */}
      {tip && (
        <div className="absolute pointer-events-none rounded-lg px-2.5 py-1.5"
          style={{
            left: tip.x + 12, top: tip.y + 12, zIndex: 20,
            background: 'rgba(22,24,29,0.92)', boxShadow: T.shadowMd, maxWidth: 220,
          }}>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full shrink-0" style={{ width: 7, height: 7, background: color }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: '#fff' }}>{tip.label}</span>
          </div>
          {tip.sub && <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)', marginTop: 1 }}>{tip.sub}</div>}
        </div>
      )}
    </div>
  );
}
