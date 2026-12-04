import { useMemo, useState } from 'react';
import type { OverviewData, SiteRecord } from '../types/dashboard';
import { Card } from '../components/Card';
import { KpiCard } from '../components/KpiCard';
import { LeafletMap, YLORRD_CSS_GRADIENT, ylorrdColor, type MapCirclePoint } from '../components/LeafletMap';
import { fmtNum, fmtPct } from '../utils/theme';
import { FIG1_LOCATIONS, getLocationDisplayName } from '../utils/locations';

type MapMetricKey =
  | 'mean_S_corr'
  | 'mean_S_obs'
  | 'richness_ratio'
  | 'mean_effort'
  | 'total_transects'
  | 'pp'
  | 'sst';

const MAP_METRIC_META: Record<
  MapMetricKey,
  { label: string; unit: string; digits: number; description: string }
> = {
  mean_S_corr: {
    label: 'Detection-Corrected Richness',
    unit: 'spp.',
    digits: 1,
    description: 'Posterior median species richness per site-year (v3 forward filter).',
  },
  mean_S_obs: {
    label: 'Observed Richness',
    unit: 'spp.',
    digits: 1,
    description: 'Mean raw species richness observed per sampled year.',
  },
  richness_ratio: {
    label: 'Richness Ratio (Corr / Obs)',
    unit: '×',
    digits: 2,
    description: 'Correction factor relative to observed richness.',
  },
  mean_effort: {
    label: 'Mean Effort (Transects / yr)',
    unit: 'transects',
    digits: 1,
    description: 'Average number of UVC transects surveyed per sampled year.',
  },
  total_transects: {
    label: 'Total Transects',
    unit: 'transects',
    digits: 0,
    description: 'Cumulative transects across all sampled years at the site.',
  },
  pp: {
    label: 'Primary Productivity (Bio-ORACLE)',
    unit: 'mmol m⁻³',
    digits: 2,
    description:
      'Total phytoplankton concentration (mmol m⁻³, Bio-ORACLE), included as a covariate in the Stan SET2026 model.',
  },
  sst: {
    label: 'Sea Surface Temperature (SST — not in model)',
    unit: '°C',
    digits: 2,
    description:
      'Site-level mean sea surface temperature across surveys. Displayed for environmental context only — SST was not included in the Stan SET2026 model.',
  },
};

export function OverviewTab({ data }: { data: OverviewData }) {
  const [metric, setMetric] = useState<MapMetricKey>('mean_S_corr');
  const [envFilter, setEnvFilter] = useState<'All' | 'Coast' | 'Islands'>('All');
  const [focusLocation, setFocusLocation] = useState<string>('');
  const [selectedSiteIdx, setSelectedSiteIdx] = useState<number | null>(null);

  const filteredSites = useMemo(() => {
    return data.sites.filter((s) => envFilter === 'All' || s.environment === envFilter);
  }, [data.sites, envFilter]);

  const focusTarget = useMemo(() => {
    if (!focusLocation) return { lat: -14.5, lon: -38.5, zoom: 4 };
    const matches = data.sites.filter(
      (s) => getLocationDisplayName(s.location, s.site) === focusLocation,
    );
    if (matches.length === 0) return null;
    const lat = matches.reduce((a, b) => a + b.lat, 0) / matches.length;
    const lon = matches.reduce((a, b) => a + b.lon, 0) / matches.length;
    return { lat, lon, zoom: 9 };
  }, [data.sites, focusLocation]);

  const { mapPoints, minVal, midVal, maxVal } = useMemo(() => {
    const vals = filteredSites.map((s) => s[metric]);
    const min = vals.length ? Math.min(...vals) : 0;
    const max = vals.length ? Math.max(...vals) : 1;
    const span = max - min || 1;
    const meta = MAP_METRIC_META[metric];

    const pts: MapCirclePoint[] = filteredSites.map((s) => {
      const val = s[metric];
      const norm = (val - min) / span;
      return {
        id: s.site_idx,
        lat: s.lat,
        lon: s.lon,
        value: val,
        radius: 5 + norm * 10,
        color: ylorrdColor(norm),
        popupHtml: `
          <div style="font-size:12px;line-height:1.45;">
            <div style="font-weight:700;color:#0f172a;margin-bottom:2px;">${s.site}</div>
            <div style="color:#64748b;margin-bottom:4px;">${getLocationDisplayName(s.location, s.site)} · <b>${s.environment}</b></div>
            <div><b>${meta.label}:</b> ${val.toFixed(meta.digits)} ${meta.unit}</div>
            <div><b>Richness (Obs → Corr):</b> ${s.mean_S_obs.toFixed(1)} → ${s.mean_S_corr.toFixed(1)}</div>
            <div><b>Sampled:</b> ${s.n_years_sampled} yrs (${s.first_year}–${s.last_year}), ${s.total_transects} transects</div>
          </div>
        `,
      };
    });

    return {
      mapPoints: pts,
      minVal: min.toFixed(meta.digits),
      midVal: ((min + max) / 2).toFixed(meta.digits),
      maxVal: max.toFixed(meta.digits),
    };
  }, [filteredSites, metric]);

  const selectedSite: SiteRecord | null = useMemo(() => {
    if (selectedSiteIdx === null) return null;
    return data.sites.find((s) => s.site_idx === selectedSiteIdx) ?? null;
  }, [data.sites, selectedSiteIdx]);

  const k = data.kpis;
  const meta = MAP_METRIC_META[metric];

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Reef Sites"
          value={k.n_sites}
          subtext={`${FIG1_LOCATIONS.length} Fig. 1 locations · ${k.n_coast_sites} Coast · ${k.n_islands_sites} Islands`}
        />
        <KpiCard
          label="Modeled Species"
          value={k.n_species_modeled}
          subtext={`${k.n_species_recorded} in manuscript · ${k.n_species_unrecorded} unrecorded (missing PP)`}
        />
        <KpiCard
          label="Survey Window"
          value={`${k.year_min}–${k.year_max}`}
          subtext={`${k.n_years} modeled years (2002 unsampled)`}
        />
        <KpiCard
          label="Sampling Effort"
          value={k.total_transects.toLocaleString('en-US')}
          subtext={`transects across ${k.n_site_years} site-years`}
        />
        <KpiCard
          label="Detection Coverage"
          value={fmtPct(k.obs_over_est.med, 1)}
          subtext={`obs/est (95% CI ${fmtPct(k.obs_over_est.q2_5, 1)}–${fmtPct(k.obs_over_est.q97_5, 1)}) · ${fmtNum(k.corr_over_obs.med, 2)}×`}
        />
      </div>

      {/* Map + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-3 space-y-4">
          <Card title="Map Controls" subtitle="Filter sites and select spatial layer">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Display Metric
                </label>
                <select
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as MapMetricKey)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  {Object.entries(MAP_METRIC_META).map(([key, info]) => (
                    <option key={key} value={key}>
                      {info.label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1.5">{meta.description}</p>
                {metric === 'sst' && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                    <strong>Model note:</strong> SST is shown only as descriptive context and was{' '}
                    <strong>not</strong> used as a predictor in the Stan SET2026 model (which uses
                    latitude, environment, year, and Bio-ORACLE primary productivity).
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Environment
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['All', 'Coast', 'Islands'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setEnvFilter(opt)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                        envFilter === opt
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Zoom to Location
                </label>
                <select
                  value={focusLocation}
                  onChange={(e) => setFocusLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">All Brazil (Overview)</option>
                  {FIG1_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-700">{filteredSites.length}</span>{' '}
                sites. Click any circle on the map to inspect site metrics.
              </div>
            </div>
          </Card>

          {selectedSite && (
            <Card
              title="Selected Site"
              subtitle={getLocationDisplayName(selectedSite.location, selectedSite.site)}
              action={
                <button
                  type="button"
                  onClick={() => setSelectedSiteIdx(null)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              }
            >
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Site ID</dt>
                  <dd className="font-medium text-slate-800 text-right break-all">{selectedSite.site}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Environment</dt>
                  <dd className="font-semibold text-teal-700">{selectedSite.environment}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Coordinates</dt>
                  <dd className="font-mono text-slate-700">
                    {selectedSite.lat.toFixed(3)}, {selectedSite.lon.toFixed(3)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Years Sampled</dt>
                  <dd className="font-medium text-slate-800">
                    {selectedSite.n_years_sampled} ({selectedSite.first_year}–{selectedSite.last_year})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Total Transects</dt>
                  <dd className="font-medium text-slate-800">{selectedSite.total_transects}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Mean Obs. Richness</dt>
                  <dd className="font-medium text-slate-800">{selectedSite.mean_S_obs.toFixed(1)} spp.</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Corrected Richness</dt>
                  <dd className="font-semibold text-violet-700">
                    {selectedSite.mean_S_corr.toFixed(1)} ({selectedSite.mean_S_q2_5.toFixed(1)}–
                    {selectedSite.mean_S_q97_5.toFixed(1)})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Primary Productivity</dt>
                  <dd className="font-medium text-slate-800">{selectedSite.pp.toFixed(2)} mmol m⁻³</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Mean SST (not in model)</dt>
                  <dd className="font-medium text-slate-800">{selectedSite.sst.toFixed(2)} °C</dd>
                </div>
              </dl>
            </Card>
          )}
        </div>

        <div className="lg:col-span-9">
          <Card
            title={`Sampling Sites — Brazil (${meta.label})`}
            subtitle="Circle radius and color scale proportionally to the selected metric"
          >
            <LeafletMap
              points={mapPoints}
              height={490}
              legendTitle={meta.label}
              legendMinLabel={minVal}
              legendMidLabel={midVal}
              legendMaxLabel={maxVal}
              legendGradient={YLORRD_CSS_GRADIENT}
              focusTarget={focusTarget}
              onPointClick={(id) => setSelectedSiteIdx(Number(id))}
            />
          </Card>
        </div>
      </div>

      {/* Monitoring programs table */}
      <Card
        title="Compiled Underwater Visual Census (UVC) Datasets"
        subtitle="Summary of the 10 monitoring sources integrated into the Stan SET2026 dynamic occupancy model"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pr-4 font-semibold">Program / Dataset</th>
                <th className="py-2.5 px-3 font-semibold text-right">Locations</th>
                <th className="py-2.5 px-3 font-semibold text-right">Sites</th>
                <th className="py-2.5 px-3 font-semibold text-right">Transects</th>
                <th className="py-2.5 px-3 font-semibold text-right">Species</th>
                <th className="py-2.5 px-3 font-semibold text-center">Period</th>
                <th className="py-2.5 px-3 font-semibold text-center">Latitude Range</th>
                <th className="py-2.5 pl-3 font-semibold">Environment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.programs.map((prog) => {
                const isTotal = prog.source.startsWith('Total');
                return (
                  <tr
                    key={prog.source}
                    className={
                      isTotal
                        ? 'bg-teal-50/70 font-semibold text-slate-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }
                  >
                    <td className="py-2 pr-4 font-medium">{prog.source}</td>
                    <td className="py-2 px-3 text-right">{prog.locations}</td>
                    <td className="py-2 px-3 text-right">{prog.sites}</td>
                    <td className="py-2 px-3 text-right">
                      {prog.transects.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-3 text-right">{prog.species}</td>
                    <td className="py-2 px-3 text-center">
                      {prog.start_year === prog.end_year
                        ? prog.start_year
                        : `${prog.start_year}–${prog.end_year}`}
                    </td>
                    <td className="py-2 px-3 text-center font-mono">
                      {prog.lat_north.toFixed(2)}° to {prog.lat_south.toFixed(2)}°
                    </td>
                    <td className="py-2 pl-3">{prog.environment}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

