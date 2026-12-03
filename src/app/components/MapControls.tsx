import { RefObject } from 'react';
import type { MapRef } from 'react-map-gl/mapbox';
import { RotateCcw } from 'lucide-react';

export interface InitialView { longitude: number; latitude: number; zoom: number; }

/**
 * Zoom + reset control in a single native-styled card. Uses Mapbox's own
 * `.mapboxgl-ctrl-group` classes (so it looks identical to the stock zoom
 * control) and adds a third button that flies the map back to its load-time
 * view. Positioned top-right; pass `top` to clear any floating overlay.
 */
export function MapControls({ mapRef, initialView, top = 12, right = 12 }: {
  mapRef: RefObject<MapRef | null>;
  initialView: InitialView;
  top?: number;
  right?: number;
}) {
  const map = () => mapRef.current?.getMap();
  const reset = () => map()?.flyTo({
    center: [initialView.longitude, initialView.latitude],
    zoom: initialView.zoom, pitch: 0, bearing: 0, duration: 700,
  });
  return (
    <div className="mapboxgl-ctrl mapboxgl-ctrl-group" style={{ position: 'absolute', top, right, zIndex: 10 }}>
      <button type="button" className="mapboxgl-ctrl-zoom-in" title="Zoom in" aria-label="Zoom in" onClick={() => map()?.zoomIn()}>
        <span className="mapboxgl-ctrl-icon" aria-hidden="true" />
      </button>
      <button type="button" className="mapboxgl-ctrl-zoom-out" title="Zoom out" aria-label="Zoom out" onClick={() => map()?.zoomOut()}>
        <span className="mapboxgl-ctrl-icon" aria-hidden="true" />
      </button>
      <button type="button" title="Reset view" aria-label="Reset view" onClick={reset}
        style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <RotateCcw size={16} strokeWidth={2.75} color="#333" />
      </button>
    </div>
  );
}
