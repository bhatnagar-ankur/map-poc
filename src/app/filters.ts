// Shared filter state used by the FilterBar, the map and the left panel.
import { NetworkSite } from './data/geoCoordinates';

export type CapacityBand = 'all' | 'high' | 'medium' | 'low' | 'build_in_progress';

export interface FilterItem { id: string; label: string; color?: string; checked: boolean; }

export interface AdvancedFilters {
  networks: FilterItem[];
  popTypes: FilterItem[];
  services: FilterItem[];
}

export interface QuickFilters {
  capacity: CapacityBand;        // routes utilisation band
  continent: string;             // 'all' | continent name
  status: 'all' | 'active' | 'warning' | 'alert';
}

export const DEFAULT_QUICK: QuickFilters = { capacity: 'all', continent: 'all', status: 'all' };

export const DEFAULT_ADVANCED: AdvancedFilters = {
  networks: [
    { id: 'exa',     label: 'EXA Infrastructure', color: '#2563EB', checked: true },
    { id: 'aqua',    label: 'Aqua Comms',          color: '#F97316', checked: true },
    { id: 'partner', label: 'Partner Network',     color: '#F2545B', checked: true },
  ],
  popTypes: [
    { id: 'CLS',                label: 'CLS',                checked: true },
    { id: 'DC',                 label: 'Data Centre',        checked: true },
    { id: 'Financial Exchange', label: 'Financial Exchange', checked: true },
    { id: 'POP',                label: 'POP',                checked: true },
    { id: 'ILA',                label: 'ILA',                checked: true },
  ],
  services: [
    { id: 'Colocation',         label: 'Colocation',         checked: true },
    { id: 'Ethernet',           label: 'Ethernet',           checked: true },
    { id: 'Fibre',              label: 'Fibre',              checked: true },
    { id: 'Wavelength 10G',     label: 'Wavelength 10G',     checked: true },
    { id: 'Wavelength 100G',    label: 'Wavelength 100G',    checked: true },
    { id: 'EDFA Amplification', label: 'EDFA Amplification', checked: true },
  ],
};

export function sitePassesAdvanced(
  site: { network: string; popType: string; services: string[] },
  f: AdvancedFilters
): boolean {
  const networkOk = f.networks.some(n => n.id === site.network && n.checked);
  const popTypeOk = f.popTypes.some(p => p.id === site.popType && p.checked);
  const serviceOk = site.services.some(svc => f.services.some(s => s.id === svc && s.checked));
  return networkOk && popTypeOk && serviceOk;
}

export function sitePassesStatus(site: NetworkSite, q: QuickFilters): boolean {
  if (q.status === 'all') return true;
  const map: Record<string, string> = { Connected: 'active', Maintenance: 'warning', Offline: 'alert' };
  return map[site.status] === q.status;
}

// Count how many advanced sub-filters are deselected (for the "active chips" UI).
export function advancedActiveCount(f: AdvancedFilters): number {
  return (
    f.networks.filter(i => !i.checked).length +
    f.popTypes.filter(i => !i.checked).length +
    f.services.filter(i => !i.checked).length
  );
}
