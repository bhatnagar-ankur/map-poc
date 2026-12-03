export interface GeoCoord { lat: number; lon: number; }

export const COUNTRY_COORDS: Record<string, GeoCoord> = {
  USA: { lat: 38.0, lon: -97.0 }, CAN: { lat: 56.0, lon: -96.0 }, MEX: { lat: 23.6, lon: -102.5 },
  BRA: { lat: -14.2, lon: -51.9 }, ARG: { lat: -38.4, lon: -63.6 }, COL: { lat: 4.1, lon: -72.9 },
  CHL: { lat: -35.7, lon: -71.5 }, GBR: { lat: 55.4, lon: -3.4 }, DEU: { lat: 51.2, lon: 10.5 },
  FRA: { lat: 46.2, lon: 2.2 }, ESP: { lat: 40.5, lon: -3.7 }, ITA: { lat: 43.0, lon: 12.6 },
  NLD: { lat: 52.1, lon: 5.3 }, CHE: { lat: 46.8, lon: 8.2 }, POL: { lat: 52.0, lon: 19.1 },
  SWE: { lat: 63.0, lon: 16.0 }, UKR: { lat: 49.0, lon: 31.5 }, TUR: { lat: 38.9, lon: 35.2 },
  RUS: { lat: 61.5, lon: 105.3 }, SAU: { lat: 24.0, lon: 45.0 }, ARE: { lat: 24.0, lon: 54.0 },
  EGY: { lat: 26.8, lon: 30.8 }, NGA: { lat: 9.1, lon: 8.7 }, ZAF: { lat: -30.6, lon: 22.9 },
  KEN: { lat: 0.0, lon: 38.0 }, ETH: { lat: 9.1, lon: 40.5 }, MAR: { lat: 32.0, lon: -5.0 },
  DZA: { lat: 28.0, lon: 3.0 }, IND: { lat: 21.0, lon: 78.9 }, CHN: { lat: 35.9, lon: 104.2 },
  JPN: { lat: 36.2, lon: 138.3 }, AUS: { lat: -25.3, lon: 133.8 }, SGP: { lat: 1.35, lon: 103.82 },
  KOR: { lat: 37.0, lon: 127.5 }, IDN: { lat: -5.0, lon: 120.0 }, THA: { lat: 13.0, lon: 101.0 },
  VNM: { lat: 14.0, lon: 108.3 }, MYS: { lat: 2.5, lon: 112.5 }, PHL: { lat: 12.0, lon: 122.6 },
  PAK: { lat: 30.4, lon: 69.3 }, NZL: { lat: -41.0, lon: 174.0 }, GRC: { lat: 39.1, lon: 22.0 },
};

export const STATE_COORDS: Record<string, GeoCoord> = {
  'USA-CA': { lat: 36.8, lon: -119.4 }, 'USA-NY': { lat: 42.2, lon: -74.8 }, 'USA-TX': { lat: 31.0, lon: -100.0 },
  'CAN-ON': { lat: 50.0, lon: -85.0 }, 'CAN-BC': { lat: 53.7, lon: -127.6 },
  'GBR-ENG': { lat: 52.4, lon: -1.2 }, 'GBR-SCT': { lat: 56.5, lon: -4.2 },
  'DEU-BAY': { lat: 48.7, lon: 11.4 }, 'DEU-BER': { lat: 52.5, lon: 13.4 },
  'FRA-IDF': { lat: 48.4, lon: 2.4 }, 'BRA-SP': { lat: -22.0, lon: -48.0 },
  'IND-KA': { lat: 14.5, lon: 76.0 }, 'IND-MH': { lat: 19.0, lon: 75.7 },
  'IND-DL': { lat: 28.7, lon: 77.1 }, 'IND-TN': { lat: 11.1, lon: 78.7 },
  'CHN-BJ': { lat: 40.2, lon: 116.4 }, 'CHN-SH': { lat: 31.1, lon: 121.4 },
  'JPN-TKY': { lat: 35.7, lon: 139.7 }, 'AUS-NSW': { lat: -32.0, lon: 146.9 },
  'AUS-VIC': { lat: -37.2, lon: 144.8 }, 'SAU-RIY': { lat: 24.7, lon: 45.0 },
  'ZAF-GP': { lat: -26.3, lon: 28.1 }, 'ZAF-WC': { lat: -33.2, lon: 20.1 },
};

export const CITY_COORDS: Record<string, GeoCoord> = {
  'USA-CA-SF': { lat: 37.77, lon: -122.42 }, 'USA-CA-LA': { lat: 34.05, lon: -118.24 },
  'USA-NY-NYC': { lat: 40.71, lon: -74.01 }, 'USA-TX-HOU': { lat: 29.76, lon: -95.37 },
  'USA-TX-AUS': { lat: 30.27, lon: -97.74 }, 'CAN-ON-TOR': { lat: 43.65, lon: -79.38 },
  'CAN-BC-VAN': { lat: 49.28, lon: -123.12 }, 'GBR-ENG-LON': { lat: 51.51, lon: -0.13 },
  'GBR-ENG-MAN': { lat: 53.48, lon: -2.24 }, 'GBR-SCT-EDI': { lat: 55.95, lon: -3.19 },
  'DEU-BAY-MUC': { lat: 48.14, lon: 11.58 }, 'DEU-BER-BER': { lat: 52.52, lon: 13.40 },
  'FRA-IDF-PAR': { lat: 48.86, lon: 2.35 }, 'BRA-SP-SP': { lat: -23.55, lon: -46.63 },
  'IND-KA-BLR': { lat: 12.97, lon: 77.59 }, 'IND-KA-MYS': { lat: 12.30, lon: 76.64 },
  'IND-MH-MUM': { lat: 19.08, lon: 72.88 }, 'IND-MH-PUNE': { lat: 18.52, lon: 73.86 },
  'IND-DL-DEL': { lat: 28.61, lon: 77.21 }, 'IND-TN-CHN': { lat: 13.08, lon: 80.27 },
  'CHN-BJ-BJ': { lat: 39.91, lon: 116.39 }, 'CHN-SH-SH': { lat: 31.23, lon: 121.47 },
  'JPN-TKY-TKY': { lat: 35.69, lon: 139.69 }, 'AUS-NSW-SYD': { lat: -33.87, lon: 151.21 },
  'AUS-VIC-MEL': { lat: -37.81, lon: 144.96 }, 'SAU-RIY-RIY': { lat: 24.69, lon: 46.72 },
  'ZAF-GP-JNB': { lat: -26.20, lon: 28.04 }, 'ZAF-WC-CPT': { lat: -33.93, lon: 18.42 },
};

// Utilization types:
//   'build_in_progress' → cyan  #00BCD4
//   'high'              → red   #F44336  (>70%)
//   'medium'            → orange #FF9800 (30–70%)
//   'low'               → green  #4CAF50 (<30%)

export const ROUTES_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    // ── Transatlantic ──────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [-74.01, 40.71]] }, properties: { name: 'London–New York', type: 'primary', utilization: 'high', capacity: '300G/300G', length: '7 km', aEnd: 'LON001', zEnd: 'NYC001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-74.01, 40.71], [-46.63, -23.55]] }, properties: { name: 'New York–São Paulo', type: 'primary', utilization: 'medium', capacity: '150G/700G', length: '12 km', aEnd: 'NYC001', zEnd: 'SAO001' } },
    // ── Trans-Pacific ───────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-122.42, 37.77], [139.69, 35.69]] }, properties: { name: 'San Francisco–Tokyo', type: 'primary', utilization: 'build_in_progress', capacity: '200G/500G', length: '22 km', aEnd: 'SFO001', zEnd: 'TYO001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[139.69, 35.69], [151.21, -33.87]] }, properties: { name: 'Tokyo–Sydney', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '9 km', aEnd: 'TYO001', zEnd: 'SYD001' } },
    // ── Europe–Asia ────────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[13.40, 52.52], [77.59, 12.97]] }, properties: { name: 'Berlin–Bangalore', type: 'primary', utilization: 'high', capacity: '300G/300G', length: '14 km', aEnd: 'BER001', zEnd: 'BLR001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[77.59, 12.97], [103.82, 1.35]] }, properties: { name: 'Bangalore–Singapore', type: 'primary', utilization: 'medium', capacity: '150G/700G', length: '6 km', aEnd: 'BLR001', zEnd: 'SGP001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[103.82, 1.35], [121.47, 31.23]] }, properties: { name: 'Singapore–Shanghai', type: 'secondary', utilization: 'build_in_progress', capacity: '200G/500G', length: '8 km', aEnd: 'SGP001', zEnd: 'SHA001' } },
    // ── European Core ───────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [4.90, 52.37]] }, properties: { name: 'London–Amsterdam', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '7 km', aEnd: 'LON001', zEnd: 'AMS001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[4.90, 52.37], [8.68, 50.11]] }, properties: { name: 'Amsterdam–Frankfurt', type: 'secondary', utilization: 'high', capacity: '300G/300G', length: '5 km', aEnd: 'AMS001', zEnd: 'FRA001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [8.68, 50.11]] }, properties: { name: 'London–Frankfurt', type: 'primary', utilization: 'high', capacity: '300G/300G', length: '7 km', aEnd: 'LON001', zEnd: 'FRA001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[2.35, 48.86], [8.68, 50.11]] }, properties: { name: 'Paris–Frankfurt', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '5 km', aEnd: 'PAR001', zEnd: 'FRA001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [2.35, 48.86]] }, properties: { name: 'London–Paris', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '4 km', aEnd: 'LON001', zEnd: 'PAR001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[8.68, 50.11], [11.58, 48.14]] }, properties: { name: 'Frankfurt–Munich', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '4 km', aEnd: 'FRA001', zEnd: 'MUC001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[8.68, 50.11], [13.40, 52.52]] }, properties: { name: 'Frankfurt–Berlin', type: 'secondary', utilization: 'build_in_progress', capacity: '200G/500G', length: '6 km', aEnd: 'FRA001', zEnd: 'BER001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[13.40, 52.52], [21.01, 52.23]] }, properties: { name: 'Berlin–Warsaw', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '5 km', aEnd: 'BER001', zEnd: 'WAW001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[11.58, 48.14], [16.37, 48.19]] }, properties: { name: 'Munich–Vienna', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '5 km', aEnd: 'MUC001', zEnd: 'VIE001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-3.70, 40.42], [2.35, 48.86]] }, properties: { name: 'Madrid–Paris', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '9 km', aEnd: 'MAD001', zEnd: 'PAR001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[2.35, 48.86], [9.19, 45.46]] }, properties: { name: 'Paris–Milan', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '7 km', aEnd: 'PAR001', zEnd: 'MIL001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[8.54, 47.41], [8.68, 50.11]] }, properties: { name: 'Zurich–Frankfurt', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '3 km', aEnd: 'ZUR001', zEnd: 'FRA001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-1.58, 52.28], [-0.13, 51.51]] }, properties: { name: 'Warwick–London', type: 'secondary', utilization: 'high', capacity: '300G/300G', length: '2 km', aEnd: 'CPZ001', zEnd: 'KLN001' } },
    // ── Middle East ─────────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [46.72, 24.69]] }, properties: { name: 'London–Riyadh', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '16 km', aEnd: 'LON001', zEnd: 'RIY001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[46.72, 24.69], [77.59, 12.97]] }, properties: { name: 'Riyadh–Bangalore', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '10 km', aEnd: 'RIY001', zEnd: 'BLR001' } },
    // ── Americas ────────────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-122.42, 37.77], [-74.01, 40.71]] }, properties: { name: 'SF–New York', type: 'secondary', utilization: 'medium', capacity: '150G/700G', length: '14 km', aEnd: 'SFO001', zEnd: 'NYC001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-79.38, 43.65], [-74.01, 40.71]] }, properties: { name: 'Toronto–New York', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '4 km', aEnd: 'TOR001', zEnd: 'NYC001' } },
    // ── Africa ──────────────────────────────────────────
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[28.04, -26.20], [18.42, -33.93]] }, properties: { name: 'Johannesburg–Cape Town', type: 'secondary', utilization: 'low', capacity: '420G/500G', length: '8 km', aEnd: 'JNB001', zEnd: 'CPT001' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[30.8, 26.8], [28.04, -26.20]] }, properties: { name: 'Cairo–Johannesburg', type: 'secondary', utilization: 'build_in_progress', capacity: '200G/500G', length: '18 km', aEnd: 'CAI001', zEnd: 'JNB001' } },
  ],
};

// POP sites (Points of Presence) — shown as blue circles on routes map
export type NetworkOwner = 'exa' | 'aqua' | 'partner';
export type PopType = 'CLS' | 'DC' | 'Financial Exchange' | 'POP' | 'ILA';

export interface NetworkSite {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  type: 'POP' | 'ILA';
  status: 'Connected' | 'Maintenance' | 'Offline';
  services: string[];
  network: NetworkOwner;
  popType: PopType;
  customers?: number;
  capacity?: { total: string; free: string; used: string; freePercent: number; usedPercent: number };
}

export const NETWORK_SITES: NetworkSite[] = [
  // ── UK ──────────────────────────────────────────────
  { id: 'CPZ001', name: 'NTL Warwick',             address: 'Site Fz, Tachbrook Park Drive',       lat: 52.28, lon: -1.58,  type: 'POP', status: 'Connected',   network: 'exa',     popType: 'POP',               services: ['Ethernet', 'Wavelength 10G'],                   customers: 26, capacity: { total: '500G', free: '150G', used: '350G', freePercent: 25, usedPercent: 75 } },
  { id: 'KLN001', name: 'London Telehouse',         address: 'Coriander Avenue, Docklands',          lat: 51.51, lon: -0.02,  type: 'POP', status: 'Connected',   network: 'exa',     popType: 'DC',                services: ['Ethernet', 'Wavelength 100G', 'Colocation'],    customers: 48, capacity: { total: '700G', free: '120G', used: '580G', freePercent: 17, usedPercent: 83 } },
  { id: 'MAN001', name: 'Manchester Digital Exchange', address: 'Rutherford House, Manchester',     lat: 53.48, lon: -2.24,  type: 'POP', status: 'Connected',   network: 'exa',     popType: 'DC',                services: ['Ethernet', 'Wavelength 10G', 'Fibre'],          customers: 18, capacity: { total: '300G', free: '200G', used: '100G', freePercent: 67, usedPercent: 33 } },
  // ── Germany ──────────────────────────────────────────
  { id: 'FRA001', name: 'DE-CIX Frankfurt',         address: 'Gutleutstrasse 310, Frankfurt',        lat: 50.11, lon:  8.68,  type: 'POP', status: 'Connected',   network: 'exa',     popType: 'Financial Exchange', services: ['Ethernet', 'Wavelength 100G', 'Colocation'],    customers: 62, capacity: { total: '500G', free: '50G',  used: '450G', freePercent: 10, usedPercent: 90 } },
  { id: 'BER001', name: 'Berlin IX',                address: 'Theodorstrasse 10, Berlin',            lat: 52.52, lon: 13.40,  type: 'POP', status: 'Connected',   network: 'exa',     popType: 'POP',               services: ['Ethernet', 'Wavelength 10G', 'Fibre'],          customers: 34, capacity: { total: '300G', free: '180G', used: '120G', freePercent: 60, usedPercent: 40 } },
  { id: 'MUC001', name: 'Munich MPLS Hub',          address: 'Karlsruher Str. 8, Munich',            lat: 48.14, lon: 11.58,  type: 'POP', status: 'Connected',   network: 'aqua',    popType: 'CLS',               services: ['Ethernet', 'Colocation'],                       customers: 22, capacity: { total: '200G', free: '140G', used: '60G',  freePercent: 70, usedPercent: 30 } },
  // ── ILA sites along Germany routes ───────────────────
  { id: 'ILA-DE-1', name: 'ILA Kassel',            address: 'Terrestrial amplifier, Kassel',        lat: 51.30, lon:  9.49,  type: 'ILA', status: 'Connected',   network: 'exa',     popType: 'ILA',               services: ['EDFA Amplification', 'OSA Monitoring'] },
  { id: 'ILA-DE-2', name: 'ILA Hannover',           address: 'Terrestrial amplifier, Hannover',      lat: 52.37, lon:  9.74,  type: 'ILA', status: 'Connected',   network: 'exa',     popType: 'ILA',               services: ['EDFA Amplification'] },
  { id: 'ILA-DE-3', name: 'ILA Dortmund',           address: 'Terrestrial amplifier, Dortmund',      lat: 51.51, lon:  7.46,  type: 'ILA', status: 'Maintenance', network: 'aqua',    popType: 'ILA',               services: ['EDFA Amplification', 'OSA Monitoring'] },
  // ── France ───────────────────────────────────────────
  { id: 'PAR001', name: 'Equinix Paris PA3',        address: '114 Rue Ambroise Croizat, Saint-Denis',lat: 48.92, lon:  2.37,  type: 'POP', status: 'Connected',   network: 'aqua',    popType: 'DC',                services: ['Ethernet', 'Wavelength 100G', 'Colocation'],    customers: 55, capacity: { total: '700G', free: '300G', used: '400G', freePercent: 43, usedPercent: 57 } },
  // ── Netherlands ──────────────────────────────────────
  { id: 'AMS001', name: 'AMS-IX Amsterdam',         address: 'Luttenbergweg 4, Amsterdam',           lat: 52.37, lon:  4.90,  type: 'POP', status: 'Connected',   network: 'aqua',    popType: 'Financial Exchange', services: ['Ethernet', 'Fibre', 'Colocation'],              customers: 41, capacity: { total: '500G', free: '220G', used: '280G', freePercent: 44, usedPercent: 56 } },
  // ── Switzerland ──────────────────────────────────────
  { id: 'ZUR001', name: 'Zurich IX',                address: 'Thurgauerstrasse 101, Zurich',          lat: 47.41, lon:  8.54,  type: 'POP', status: 'Connected',   network: 'partner', popType: 'POP',               services: ['Ethernet', 'Wavelength 10G'],                   customers: 19, capacity: { total: '300G', free: '210G', used: '90G',  freePercent: 70, usedPercent: 30 } },
  // ── Austria ──────────────────────────────────────────
  { id: 'VIE001', name: 'Vienna Internet Exchange', address: 'Laxenburger Strasse 2, Vienna',        lat: 48.19, lon: 16.37,  type: 'POP', status: 'Maintenance', network: 'partner', popType: 'POP',               services: ['Ethernet'],                                     customers: 12, capacity: { total: '200G', free: '160G', used: '40G',  freePercent: 80, usedPercent: 20 } },
  // ── Spain ────────────────────────────────────────────
  { id: 'MAD001', name: 'Madrid IX',                address: 'Avenida de Manoteras 18, Madrid',      lat: 40.47, lon: -3.70,  type: 'POP', status: 'Connected',   network: 'partner', popType: 'DC',                services: ['Ethernet', 'Colocation'],                       customers: 28, capacity: { total: '300G', free: '180G', used: '120G', freePercent: 60, usedPercent: 40 } },
  // ── Italy ─────────────────────────────────────────────
  { id: 'MIL001', name: 'MIX Milan',                address: 'Via Caldera 21, Milan',                lat: 45.46, lon:  9.19,  type: 'POP', status: 'Connected',   network: 'partner', popType: 'CLS',               services: ['Ethernet', 'Wavelength 10G'],                   customers: 31, capacity: { total: '300G', free: '120G', used: '180G', freePercent: 40, usedPercent: 60 } },
  // ── Poland ───────────────────────────────────────────
  { id: 'WAW001', name: 'Warsaw Internet Exchange', address: 'ul. Obrzeżna 7, Warsaw',               lat: 52.23, lon: 21.01,  type: 'POP', status: 'Connected',   network: 'partner', popType: 'POP',               services: ['Ethernet', 'Fibre'],                            customers: 16, capacity: { total: '200G', free: '150G', used: '50G',  freePercent: 75, usedPercent: 25 } },
  // ── ILA subsea (Atlantic) ────────────────────────────
  { id: 'ILA-ATL-1', name: 'ILA Atlantic Mid',     address: 'Subsea amplifier — Atlantic',           lat: 50.0,  lon: -30.0,  type: 'ILA', status: 'Connected',   network: 'aqua',    popType: 'ILA',               services: ['EDFA Amplification', 'OTDR Monitoring'] },
  { id: 'ILA-ATL-2', name: 'ILA Atlantic West',    address: 'Subsea amplifier — Atlantic',           lat: 46.0,  lon: -50.0,  type: 'ILA', status: 'Connected',   network: 'exa',     popType: 'ILA',               services: ['EDFA Amplification'] },
  // ── South Africa ─────────────────────────────────────
  { id: 'JNB001', name: 'Johannesburg IX',          address: 'Sandton, Johannesburg',                lat: -26.20, lon: 28.04, type: 'POP', status: 'Connected',   network: 'partner', popType: 'DC',                services: ['Ethernet', 'Colocation'],                       customers: 23, capacity: { total: '300G', free: '200G', used: '100G', freePercent: 67, usedPercent: 33 } },
  { id: 'CPT001', name: 'Cape Town IX',             address: 'Century City, Cape Town',              lat: -33.93, lon: 18.42, type: 'POP', status: 'Connected',   network: 'partner', popType: 'POP',               services: ['Ethernet', 'Fibre'],                            customers: 15, capacity: { total: '200G', free: '160G', used: '40G',  freePercent: 80, usedPercent: 20 } },
];

// GeoJSON for Ducts view (submarine/terrestrial cable routes)
export const DUCTS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [-25.0, 48.0], [-60.0, 42.0], [-74.01, 40.71]] }, properties: { name: 'TAT-14', type: 'submarine', capacity: '640 Gbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-74.01, 40.71], [-50.0, -10.0], [-46.63, -23.55]] }, properties: { name: 'Americas-II', type: 'submarine', capacity: '480 Gbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-122.42, 37.77], [-155.0, 22.0], [165.0, 5.0], [139.69, 35.69]] }, properties: { name: 'FASTER', type: 'submarine', capacity: '60 Tbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[139.69, 35.69], [145.0, 15.0], [151.21, -33.87]] }, properties: { name: 'JADE', type: 'submarine', capacity: '180 Gbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[2.35, 48.86], [5.0, 43.0], [10.0, 37.0], [30.8, 26.8], [40.0, 15.0], [54.0, 24.0], [72.88, 19.08], [80.0, 10.0], [103.82, 1.35]] }, properties: { name: 'SEA-ME-WE 5', type: 'submarine', capacity: '24 Tbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[103.82, 1.35], [110.0, 5.0], [121.47, 31.23], [139.69, 35.69]] }, properties: { name: 'Asia-Pacific Gateway', type: 'submarine', capacity: '54 Tbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[-0.13, 51.51], [2.35, 48.86]] }, properties: { name: 'Dover-Calais', type: 'terrestrial', capacity: '40 Gbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[2.35, 48.86], [13.40, 52.52]] }, properties: { name: 'Paris-Berlin', type: 'terrestrial', capacity: '100 Gbps' } },
    { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: [[18.42, -33.93], [30.8, 26.8], [40.0, 15.0], [44.0, 11.0]] }, properties: { name: 'SAFE / SAT-3', type: 'submarine', capacity: '360 Gbps' } },
  ],
};
