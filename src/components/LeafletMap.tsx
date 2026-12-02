import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapCirclePoint {
  id: string | number;
  lat: number;
  lon: number;
  value: number;
  radius: number;
  color: string;
  popupHtml: string;
}

interface LeafletMapProps {
  points: MapCirclePoint[];
  height?: number;
  legendTitle: string;
  legendMinLabel: string;
  legendMidLabel?: string;
  legendMaxLabel: string;
  legendGradient: string;
  center?: [number, number];
  zoom?: number;
  focusTarget?: { lat: number; lon: number; zoom?: number } | null;
  onPointClick?: (id: string | number) => void;
  syncGroup?: string;
}

// Lightweight shared map-sync registry for synchronized dual maps
const syncGroups = new Map<string, Set<L.Map>>();
const syncingMaps = new WeakSet<L.Map>();

export function LeafletMap({
  points,
  height = 460,
  legendTitle,
  legendMinLabel,
  legendMidLabel,
  legendMaxLabel,
  legendGradient,
  center = [-14.5, -38.5],
  zoom = 4,
  focusTarget,
  onPointClick,
  syncGroup,
}: LeafletMapProps) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const legendRef = useRef<L.Control | null>(null);
  const clickCbRef = useRef(onPointClick);
  clickCbRef.current = onPointClick;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!divRef.current || mapRef.current) return;

    const map = L.map(divRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const lightGray = L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
          maxNativeZoom: 16,
          maxZoom: 18,
          zIndex: 1,
        },
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 16,
          maxZoom: 18,
          zIndex: 2,
        },
      ),
    ]);

    const ocean = L.layerGroup([
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; GEBCO, NOAA, National Geographic',
          maxNativeZoom: 13,
          maxZoom: 18,
          zIndex: 1,
        },
      ),
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 13,
          maxZoom: 18,
          zIndex: 2,
        },
      ),
    ]);

    lightGray.addTo(map);
    L.control
      .layers({ 'Light Gray': lightGray, 'Ocean Bathymetry': ocean }, undefined, {
        position: 'topright',
      })
      .addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (syncGroup) {
      if (!syncGroups.has(syncGroup)) syncGroups.set(syncGroup, new Set());
      const set = syncGroups.get(syncGroup)!;
      set.add(map);

      const handleMoveEnd = () => {
        if (syncingMaps.has(map)) return;
        const c = map.getCenter();
        const z = map.getZoom();
        set.forEach((other) => {
          if (other !== map) {
            syncingMaps.add(other);
            other.setView(c, z, { animate: false });
            setTimeout(() => syncingMaps.delete(other), 30);
          }
        });
      };
      map.on('moveend zoomend', handleMoveEnd);
    }

    const resizeObs = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObs.observe(divRef.current);

    return () => {
      resizeObs.disconnect();
      if (syncGroup) {
        syncGroups.get(syncGroup)?.delete(map);
      }
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncGroup]);

  // Update markers & legend whenever data or legend changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    points.forEach((pt) => {
      const marker = L.circleMarker([pt.lat, pt.lon], {
        radius: pt.radius,
        fillColor: pt.color,
        fillOpacity: 0.85,
        color: '#334155',
        weight: 0.7,
        opacity: 0.85,
      });
      marker.bindPopup(pt.popupHtml, { maxWidth: 260 });
      marker.on('click', () => {
        clickCbRef.current?.(pt.id);
      });
      marker.addTo(group);
    });

    if (legendRef.current) {
      legendRef.current.remove();
    }
    const LegendControl = L.Control.extend({
      options: { position: 'bottomright' as L.ControlPosition },
      onAdd() {
        const div = L.DomUtil.create('div', 'dash-legend');
        div.innerHTML = `
          <div style="font-weight:600;margin-bottom:4px;color:#0f172a;">${legendTitle}</div>
          <div style="width:120px;height:10px;border-radius:4px;background:${legendGradient};border:1px solid #cbd5e1;"></div>
          <div style="display:flex;justify-content:space-between;font-size:10px;color:#475569;margin-top:2px;">
            <span>${legendMinLabel}</span>
            ${legendMidLabel ? `<span>${legendMidLabel}</span>` : ''}
            <span>${legendMaxLabel}</span>
          </div>
        `;
        return div;
      },
    });
    const legend = new LegendControl();
    legend.addTo(map);
    legendRef.current = legend;
  }, [points, legendTitle, legendMinLabel, legendMidLabel, legendMaxLabel, legendGradient]);

  // Optional flyTo when focusTarget changes
  useEffect(() => {
    if (focusTarget && mapRef.current) {
      mapRef.current.setView([focusTarget.lat, focusTarget.lon], focusTarget.zoom ?? 8, {
        animate: true,
      });
    }
  }, [focusTarget]);

  return (
    <div
      ref={divRef}
      className="w-full rounded-lg overflow-hidden border border-slate-200"
      style={{ height }}
    />
  );
}

// YlOrRd-inspired perceptually clear gradient ramp (pale yellow -> orange -> deep crimson)
const RAMP_STOPS = [
  [255, 255, 204],
  [254, 217, 118],
  [253, 141, 60],
  [227, 26, 28],
  [128, 0, 38],
];

export const YLORRD_CSS_GRADIENT =
  'linear-gradient(to right, #ffffcc, #fed976, #fd8d3c, #e31a1c, #800026)';

export function ylorrdColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const scaled = clamped * (RAMP_STOPS.length - 1);
  const idx = Math.min(RAMP_STOPS.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const c0 = RAMP_STOPS[idx];
  const c1 = RAMP_STOPS[idx + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
  return `rgb(${r}, ${g}, ${b})`;
}

