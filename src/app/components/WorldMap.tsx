import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ZoomIn, ZoomOut, RotateCcw, MapPin } from 'lucide-react';
import { countries, CountryData, StateData, CityData, LocationStatus } from '../data/mapData';

interface ViewBox { x: number; y: number; w: number; h: number; }
interface Tooltip { visible: boolean; x: number; y: number; country: CountryData | null; }

interface WorldMapProps {
  selectedCountry: CountryData | null;
  selectedState: StateData | null;
  selectedCity: CityData | null;
  selectedDepartment: string;
  onCountrySelect: (country: CountryData | null) => void;
  onStateSelect: (state: StateData | null) => void;
  onCitySelect: (city: CityData | null) => void;
}

const DEFAULT_VB: ViewBox = { x: 0, y: 0, w: 1000, h: 500 };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

const statusColors: Record<LocationStatus, { fill: string; stroke: string }> = {
  active:   { fill: '#C8DBF0', stroke: '#7AAED4' },
  inactive: { fill: '#DDE6EF', stroke: '#B0C4D8' },
  warning:  { fill: '#FEF3C7', stroke: '#F59E0B' },
  alert:    { fill: '#FEE2E2', stroke: '#EF4444' },
};

const statusBadgeColors: Record<LocationStatus, string> = {
  active: '#22C55E', inactive: '#94A3B8', warning: '#F59E0B', alert: '#EF4444',
};

export function WorldMap({
  selectedCountry, selectedState, selectedCity, selectedDepartment,
  onCountrySelect, onStateSelect, onCitySelect,
}: WorldMapProps) {
  const [viewBox, setViewBox] = useState<ViewBox>(DEFAULT_VB);
  const [tooltip, setTooltip] = useState<Tooltip>({ visible: false, x: 0, y: 0, country: null });
  const [hoveredCountryId, setHoveredCountryId] = useState<string | null>(null);
  const [hoveredStateId, setHoveredStateId] = useState<string | null>(null);
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const animRef = useRef<number>(0);
  const currentVBRef = useRef<ViewBox>(DEFAULT_VB);

  const animateToViewBox = useCallback((target: ViewBox) => {
    cancelAnimationFrame(animRef.current);
    const startTime = performance.now();
    const startVB = { ...currentVBRef.current };
    const duration = 700;
    const step = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1);
      const eased = easeInOut(t);
      const next: ViewBox = {
        x: lerp(startVB.x, target.x, eased), y: lerp(startVB.y, target.y, eased),
        w: lerp(startVB.w, target.w, eased), h: lerp(startVB.h, target.h, eased),
      };
      currentVBRef.current = next;
      setViewBox({ ...next });
      if (t < 1) animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    if (selectedCity && selectedState) {
      animateToViewBox({ x: selectedCity.x - 30, y: selectedCity.y - 15, w: 60, h: 30 });
    } else if (selectedState && selectedCountry) {
      const { w, h } = selectedCountry.zoomBBox;
      const sw = w * 0.5, sh = sw * 0.5;
      animateToViewBox({ x: selectedState.x - sw / 2, y: selectedState.y - sh / 2, w: sw, h: sh });
    } else if (selectedCountry) {
      animateToViewBox(selectedCountry.zoomBBox);
    } else {
      animateToViewBox(DEFAULT_VB);
    }
  }, [selectedCountry, selectedState, selectedCity, animateToViewBox]);

  const handleCountryClick = (country: CountryData) => {
    if (selectedCountry?.id === country.id) return;
    onCountrySelect(country); onStateSelect(null); onCitySelect(null);
  };
  const handleStateClick = (state: StateData, e: React.MouseEvent) => {
    e.stopPropagation(); onStateSelect(state); onCitySelect(null);
  };
  const handleCityClick = (city: CityData, e: React.MouseEvent) => {
    e.stopPropagation(); onCitySelect(city);
  };
  const handleMapClick = () => {
    if (selectedCity) onCitySelect(null);
    else if (selectedState) onStateSelect(null);
    else if (selectedCountry) onCountrySelect(null);
  };
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    setTooltip(prev => ({ ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top }));
  };

  const scale = viewBox.w / 1000;
  const markerR = 6 * scale;
  const stateMarkerR = 5 * scale;
  const cityMarkerR = 4 * scale;
  const labelSize = 11 * scale;
  const strokeW = 0.8 * scale;

  const isDeptFiltered = (c: CountryData) =>
    selectedDepartment !== 'all' && !c.departments?.includes(selectedDepartment);

  const getCountryFill = (c: CountryData) => {
    if (isDeptFiltered(c)) return '#DDE6EF';
    if (selectedCountry?.id === c.id) return '#0066FF';
    if (hoveredCountryId === c.id) return '#93C5FD';
    return statusColors[c.status].fill;
  };
  const getCountryStroke = (c: CountryData) => {
    if (selectedCountry?.id === c.id) return '#0052CC';
    if (hoveredCountryId === c.id) return '#3B82F6';
    return statusColors[c.status].stroke;
  };
  const getCountryOpacity = (c: CountryData) => isDeptFiltered(c) ? 0.45 : 1;

  // Color for text/markers on the light map
  const mapTextColor = '#1E3A5F';
  const mapTextSelected = '#FFFFFF';

  return (
    <div
      className="relative w-full h-full overflow-hidden rounded-xl"
      style={{ background: '#C5DCF0', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)' }}
    >
      {/* Ocean background */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% 65%, #D6EAFF 0%, #B4CFEA 100%)' }}
      />

      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        onMouseMove={handleMouseMove}
        onClick={handleMapClick}
        style={{ transition: 'none' }}
      >
        <defs>
          <filter id="glow-blue">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="glow-red">
            <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
            <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Graticule */}
        <g opacity="0.12" stroke="#2563EB" strokeWidth={strokeW}>
          {[0, 83, 167, 250, 333, 417, 500].map(y => <line key={`h${y}`} x1={0} y1={y} x2={1000} y2={y} />)}
          {[0, 83, 167, 250, 333, 417, 500, 583, 667, 750, 833, 917, 1000].map(x => <line key={`v${x}`} x1={x} y1={0} x2={x} y2={500} />)}
        </g>
        {/* Equator */}
        <line x1={0} y1={250} x2={1000} y2={250} stroke="#1D4ED8" strokeWidth={strokeW * 1.5} opacity={0.2} />

        {/* Country polygons */}
        {countries.map(country => (
          <g key={country.id}>
            <polygon
              points={country.points}
              fill={getCountryFill(country)}
              stroke={getCountryStroke(country)}
              strokeWidth={strokeW}
              opacity={getCountryOpacity(country)}
              style={{ cursor: isDeptFiltered(country) ? 'not-allowed' : 'pointer', transition: 'fill 0.2s, opacity 0.2s' }}
              filter={selectedCountry?.id === country.id ? 'url(#glow-blue)' : undefined}
              onClick={e => { e.stopPropagation(); if (!isDeptFiltered(country)) handleCountryClick(country); }}
              onMouseEnter={() => { if (!isDeptFiltered(country)) { setHoveredCountryId(country.id); setTooltip(prev => ({ ...prev, visible: true, country })); } }}
              onMouseLeave={() => { setHoveredCountryId(null); setTooltip(prev => ({ ...prev, visible: false, country: null })); }}
            />
            {(country.status === 'alert' || country.status === 'warning') && !isDeptFiltered(country) && (
              <circle
                cx={country.centroidX} cy={country.centroidY - markerR * 2.5}
                r={markerR * 0.8} fill={statusBadgeColors[country.status]} opacity={0.9}
                style={{ pointerEvents: 'none' }}
                filter={country.status === 'alert' ? 'url(#glow-red)' : undefined}
              />
            )}
            {scale > 0.35 && viewBox.w < 700 && (
              <text
                x={country.centroidX} y={country.centroidY}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={labelSize}
                fill={selectedCountry?.id === country.id ? mapTextSelected : mapTextColor}
                fontWeight={selectedCountry?.id === country.id ? '600' : '500'}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {country.name.length > 12 ? country.name.split(' ')[0] : country.name}
              </text>
            )}
          </g>
        ))}

        {/* State markers */}
        {selectedCountry && !selectedState && selectedCountry.states.map(state => (
          <g key={state.id} onClick={e => handleStateClick(state, e)}
            onMouseEnter={() => setHoveredStateId(state.id)}
            onMouseLeave={() => setHoveredStateId(null)}
            style={{ cursor: 'pointer' }}>
            <circle cx={state.x} cy={state.y} r={stateMarkerR * 2} fill="#1E40AF" opacity={0.1} />
            <circle cx={state.x} cy={state.y} r={stateMarkerR}
              fill={hoveredStateId === state.id ? '#0066FF' : '#3B82F6'}
              stroke="white" strokeWidth={strokeW * 0.8} filter="url(#glow-blue)" />
            <text x={state.x} y={state.y + stateMarkerR * 2.5} textAnchor="middle"
              fontSize={stateMarkerR * 1.6} fill={mapTextColor} fontWeight="600"
              style={{ pointerEvents: 'none', userSelect: 'none' }}>
              {state.name}
            </text>
          </g>
        ))}

        {/* City markers */}
        {selectedState && selectedState.cities.map(city => (
          <g key={city.id} onClick={e => handleCityClick(city, e)}
            onMouseEnter={() => setHoveredCityId(city.id)}
            onMouseLeave={() => setHoveredCityId(null)}
            style={{ cursor: 'pointer' }}>
            <circle cx={city.x} cy={city.y} r={cityMarkerR * 2.2} fill="#1E40AF" opacity={0.08} />
            <circle cx={city.x} cy={city.y} r={cityMarkerR}
              fill={selectedCity?.id === city.id ? '#F59E0B' : hoveredCityId === city.id ? '#0066FF' : '#22C55E'}
              stroke="white" strokeWidth={strokeW * 0.6}
              filter={selectedCity?.id === city.id ? 'url(#glow-blue)' : undefined} />
            <text x={city.x} y={city.y + cityMarkerR * 2.8} textAnchor="middle"
              fontSize={cityMarkerR * 1.8} fill={mapTextColor} fontWeight="600"
              style={{ pointerEvents: 'none', userSelect: 'none' }}>
              {city.name}
            </text>
          </g>
        ))}

        {/* Sub-location markers */}
        {selectedCity && selectedCity.sublocations.map((sub, i) => {
          const angle = (i / selectedCity.sublocations.length) * 2 * Math.PI - Math.PI / 2;
          const r = cityMarkerR * 8;
          const sx = selectedCity.x + Math.cos(angle) * r;
          const sy = selectedCity.y + Math.sin(angle) * r;
          return (
            <g key={sub} style={{ cursor: 'pointer' }}>
              <line x1={selectedCity.x} y1={selectedCity.y} x2={sx} y2={sy}
                stroke="#0066FF" strokeWidth={strokeW * 0.4} opacity={0.35}
                strokeDasharray={`${strokeW},${strokeW}`} />
              <circle cx={sx} cy={sy} r={cityMarkerR * 0.7} fill="#0066FF" opacity={0.75} />
              <text x={sx} y={sy + cityMarkerR * 2} textAnchor="middle"
                fontSize={cityMarkerR * 1.4} fill={mapTextColor} opacity={0.9}
                style={{ pointerEvents: 'none', userSelect: 'none' }}>
                {sub}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      <AnimatePresence>
        {tooltip.visible && tooltip.country && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}
            className="absolute z-20 pointer-events-none"
            style={{ left: tooltip.x + 16, top: tooltip.y - 10 }}
          >
            <div
              className="rounded-xl overflow-hidden"
              style={{ background: '#FFFFFF', boxShadow: '0 8px 32px rgba(0,0,0,0.14)', border: '1px solid #E2E8F0' }}
            >
              <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: statusBadgeColors[tooltip.country.status] }} />
                <span className="font-medium" style={{ fontSize: 13, color: '#0F172A' }}>{tooltip.country.name}</span>
                <span style={{ fontSize: 11, color: '#94A3B8' }}>{tooltip.country.continent}</span>
              </div>
              <div className="px-3 py-2 grid grid-cols-2 gap-x-4 gap-y-1">
                {[
                  { label: 'Facilities', value: tooltip.country.kpis.facilities },
                  { label: 'Employees', value: tooltip.country.kpis.employees.toLocaleString() },
                  { label: 'Projects', value: tooltip.country.kpis.projects },
                  { label: 'Revenue', value: tooltip.country.kpis.revenue },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <div style={{ fontSize: 10, color: '#94A3B8' }}>{label}</div>
                    <div style={{ fontSize: 13, color: '#0F172A', fontWeight: 600 }}>{value}</div>
                  </div>
                ))}
              </div>
              <div className="px-3 py-1.5 border-t border-slate-100">
                <span style={{ fontSize: 11, color: statusBadgeColors[tooltip.country.status] }}>
                  ● {tooltip.country.status.charAt(0).toUpperCase() + tooltip.country.status.slice(1)}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Zoom controls */}
      <div className="absolute bottom-5 right-5 flex flex-col gap-1.5 z-10">
        {[
          { icon: ZoomIn, size: 14, label: 'zoom-in', onClick: () => { const nw = Math.max(50, viewBox.w * 0.6), nh = nw * 0.5, cx = viewBox.x + viewBox.w / 2, cy = viewBox.y + viewBox.h / 2; animateToViewBox({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh }); } },
          { icon: ZoomOut, size: 14, label: 'zoom-out', onClick: () => { const nw = Math.min(1000, viewBox.w * 1.6), nh = nw * 0.5, cx = viewBox.x + viewBox.w / 2, cy = viewBox.y + viewBox.h / 2, nx = Math.max(0, Math.min(1000 - nw, cx - nw / 2)), ny = Math.max(0, Math.min(500 - nh, cy - nh / 2)); animateToViewBox({ x: nx, y: ny, w: nw, h: nh }); } },
          { icon: RotateCcw, size: 13, label: 'reset', onClick: () => { onCountrySelect(null); onStateSelect(null); onCitySelect(null); animateToViewBox(DEFAULT_VB); } },
        ].map(({ icon: Icon, size, label, onClick }) => (
          <button
            key={label}
            onClick={e => { e.stopPropagation(); onClick(); }}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 transition-colors"
            style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', color: '#475569' }}
          >
            <Icon size={size} />
          </button>
        ))}
      </div>

      {/* Legend */}
      <div
        className="absolute bottom-5 left-5 z-10 rounded-xl px-3 py-2"
        style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', boxShadow: '0 1px 4px rgba(0,0,0,0.08)' }}
      >
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#94A3B8', marginBottom: 6 }}>
          Status
        </div>
        {[
          { color: '#22C55E', label: 'Active' },
          { color: '#F59E0B', label: 'Warning' },
          { color: '#EF4444', label: 'Alert' },
          { color: '#94A3B8', label: 'Inactive' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5 mb-1">
            <div className="w-2 h-2 rounded-full" style={{ background: color }} />
            <span style={{ fontSize: 11, color: '#334155' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Navigation hint */}
      {!selectedCountry && (
        <div
          className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-full px-4 py-1.5"
          style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', fontSize: 12, color: '#475569' }}
        >
          <MapPin size={12} className="text-blue-500" />
          Click on a country to explore
        </div>
      )}

      {/* Zoom indicator */}
      {selectedCountry && (
        <div
          className="absolute top-4 right-14 z-10 rounded-lg px-3 py-1.5 text-white"
          style={{ background: '#0066FF', boxShadow: '0 2px 8px rgba(0,102,255,0.35)', fontSize: 12 }}
        >
          {selectedCity ? `📍 ${selectedCity.name}` : selectedState ? `🏙 ${selectedState.name}` : `🌍 ${selectedCountry.name}`}
        </div>
      )}
    </div>
  );
}
