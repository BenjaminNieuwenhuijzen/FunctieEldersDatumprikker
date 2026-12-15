// Gedeeld tussen de (lazy geladen) kaart en de Ontdek-pagina, zodat Leaflet pas laadt als de kaart rendert.
export type PointKind = 'group' | 'auto' | 'visited' | 'candidate';

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  name: string;
  subtitle?: string;
  kind: PointKind;
  googleUrl: string;
}

export const KIND_STYLE: Record<PointKind, { color: string; label: string }> = {
  group: { color: '#2fa862', label: 'Suggestie van de groep' },
  auto: { color: '#d93a1e', label: 'Automatische suggestie' },
  candidate: { color: '#e9b21c', label: 'Kandidaat volgend etentje' },
  visited: { color: '#8a93ab', label: 'Al bezocht' },
};
