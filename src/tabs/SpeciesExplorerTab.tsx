import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Shuffle, AlertTriangle } from 'lucide-react';
import type { Data } from 'plotly.js-cartesian-dist-min';
import type {
  DriversData,
  OverviewData,
  SpeciesDetailData,
  TraitsData,
} from '../types/dashboard';
import { Card } from '../components/Card';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { LeafletMap, YLORRD_CSS_GRADIENT, ylorrdColor, type MapCirclePoint } from '../components/LeafletMap';
import { PlotlyChart } from '../components/PlotlyChart';
import { useJsonData } from '../utils/dataLoader';
import {
  COLORS,
  GUILD_COLORS,
  fmtPct,
  formatCovariateLabel,
  formatProcessShortLabel,
} from '../utils/theme';
import { getLocationDisplayName } from '../utils/locations';

interface SpeciesExplorerTabProps {
  traits: TraitsData;
  overview: OverviewData;
  drivers: DriversData;
  selectedSpeciesId: string;
  onSelectSpecies: (id: string) => void;
}

export function SpeciesExplorerTab({
  traits,
  overview,
  drivers,
  selectedSpeciesId,
  onSelectSpecies,
}: SpeciesExplorerTabProps) {
  const [search, setSearch] = useState('');
  const [guildFilter, setGuildFilter] = useState('All');
  const [familyFilter, setFamilyFilter] = useState('All');
  const [recordFilter, setRecordFilter] = useState<'all' | 'recorded' | 'unrecorded'>('all');
  const [leftMapMode, setLeftMapMode] = useState<'obs_rate' | 'psi_naive'>('obs_rate');
  const [showSitesLines, setShowSitesLines] = useState(true);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return traits.species.filter((sp) => {
      if (recordFilter === 'recorded' && !sp.has_records) return false;
      if (recordFilter === 'unrecorded' && sp.has_records) return false;
      if (guildFilter !== 'All' && sp.guild !== guildFilter) return false;
      if (familyFilter !== 'All' && sp.family !== familyFilter) return false;
      if (q && !sp.name.toLowerCase().includes(q) && !(sp.family ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [traits.species, search, guildFilter, familyFilter, recordFilter]);

  const activeSpecies = useMemo(() => {
    return (
      traits.species.find((s) => s.id === selectedSpeciesId) ??
      filteredList[0] ??
      traits.species[0]
    );
  }, [traits.species, filteredList, selectedSpeciesId]);

  const { data: detail, loading, error } = useJsonData<SpeciesDetailData>(
    activeSpecies ? `data/species/${activeSpecies.id}.json` : null,
  );

  const siteByIdx = useMemo(() => {
    const m = new Map<number, OverviewData['sites'][number]>();
    overview.sites.forEach((s) => m.set(s.site_idx, s));
    return m;
  }, [overview.sites]);

  const stepSpecies = (delta: number) => {
    const pool = filteredList.length > 0 ? filteredList : traits.species;
    const idx = pool.findIndex((s) => s.id === activeSpecies.id);
    const nextIdx = (idx + delta + pool.length) % pool.length;
    onSelectSpecies(pool[nextIdx].id);
  };

  const randomSpecies = () => {
    const pool = filteredList.length > 0 ? filteredList : traits.species;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) onSelectSpecies(pick.id);
  };

  // Build synchronized Naive vs Model Leaflet markers
  const { leftMapPoints, rightMapPoints } = useMemo(() => {
    if (!detail) return { leftMapPoints: [] as MapCirclePoint[], rightMapPoints: [] as MapCirclePoint[] };
    const leftPts: MapCirclePoint[] = [];
    const rightPts: MapCirclePoint[] = [];

    for (const row of detail.site_summary) {
      // [site_idx, n_years_sampled, n_years_detected, obs_det_rate, mean_psi_naive, mean_psi, mean_g, mean_e]
      const [siteIdx, nYrs, nDet, obsRate, psiNaive, psiModel] = row;
      const site = siteByIdx.get(siteIdx);
      if (!site) continue;

      const leftVal = leftMapMode === 'obs_rate' ? obsRate : psiNaive;
      const leftTitle = leftMapMode === 'obs_rate' ? 'Observed detection rate' : 'Naive occupancy (ψ_p)';

      const locLabel = getLocationDisplayName(site.location, site.site);

      leftPts.push({
        id: siteIdx,
        lat: site.lat,
        lon: site.lon,
        value: leftVal,
        radius: 4.5 + leftVal * 10.5,
        color: ylorrdColor(leftVal),
        popupHtml: `
          <div style="font-size:12px;line-height:1.45;">
            <div style="font-weight:700;color:#0f172a;">${site.site}</div>
            <div style="color:#64748b;">${locLabel} · ${site.environment}</div>
            <div style="margin-top:4px;"><b>${leftTitle}:</b> ${(leftVal * 100).toFixed(1)}%</div>
            <div><b>Model ψ:</b> ${(psiModel * 100).toFixed(1)}%</div>
            <div><b>Detected:</b> ${nDet} / ${nYrs} sampled years</div>
          </div>
        `,
      });

      rightPts.push({
        id: siteIdx,
        lat: site.lat,
        lon: site.lon,
        value: psiModel,
        radius: 4.5 + psiModel * 10.5,
        color: ylorrdColor(psiModel),
        popupHtml: `
          <div style="font-size:12px;line-height:1.45;">
            <div style="font-weight:700;color:#0f172a;">${site.site}</div>
            <div style="color:#64748b;">${locLabel} · ${site.environment}</div>
            <div style="margin-top:4px;"><b>Model ψ:</b> ${(psiModel * 100).toFixed(1)}%</div>
            <div><b>${leftTitle}:</b> ${(leftVal * 100).toFixed(1)}%</div>
            <div><b>Detected:</b> ${nDet} / ${nYrs} sampled years</div>
          </div>
        `,
      });
    }
    return { leftMapPoints: leftPts, rightMapPoints: rightPts };
  }, [detail, siteByIdx, leftMapMode]);

  // Build temporal traces for psi, g, e, p
  const makeTemporalTraces = (metricIdx: 4 | 6 | 7 | 8, envKey: 'psi' | 'g' | 'e' | 'p', label: string) => {
    if (!detail) return [];
    const traces: Data[] = [];

    if (showSitesLines) {
      const bySite = new Map<number, { year: number; val: number }[]>();
      for (const row of detail.series) {
        const arr = bySite.get(row[0]) ?? [];
        arr.push({ year: row[1], val: row[metricIdx] });
        bySite.set(row[0], arr);
      }
      const xVals: (number | null)[] = [];
      const yVals: (number | null)[] = [];
      const texts: string[] = [];
      bySite.forEach((pts, sIdx) => {
        const sName = siteByIdx.get(sIdx)?.site ?? `Site ${sIdx}`;
        pts.sort((a, b) => a.year - b.year).forEach((pt) => {
          xVals.push(pt.year);
          yVals.push(pt.val);
          texts.push(`<b>${sName}</b><br>Year: ${pt.year}<br>${label}: ${(pt.val * 100).toFixed(1)}%`);
        });
        xVals.push(null);
        yVals.push(null);
        texts.push('');
      });
      traces.push({
        type: 'scatter',
        mode: 'lines',
        x: xVals,
        y: yVals,
        text: texts,
        hoverinfo: 'text',
        line: { color: 'rgba(148, 163, 184, 0.25)', width: 1 },
        showlegend: false,
      });
    }

    (['Coast', 'Islands'] as const).forEach((env) => {
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const rows = detail.env_trends
        .filter((r) => r.environment === env)
        .sort((a, b) => a.year - b.year);
      traces.push({
        type: 'scatter',
        mode: 'lines+markers',
        x: rows.map((r) => r.year),
        y: rows.map((r) => r[envKey]),
        name: env,
        line: { color, width: 2.8 },
        marker: { color, size: 4.5 },
        hovertemplate: `<b>${env} Mean</b><br>Year: %{x}<br>${label}: %{y:.1%}<extra></extra>`,
      });
    });

    return traces;
  };

  const psiTraces = useMemo(() => makeTemporalTraces(4, 'psi', 'Occupancy (ψ)'), [detail, showSitesLines, siteByIdx]);
  const gTraces = useMemo(() => makeTemporalTraces(6, 'g', 'Colonization (γ)'), [detail, showSitesLines, siteByIdx]);
  const eTraces = useMemo(() => makeTemporalTraces(7, 'e', 'Extinction (ε)'), [detail, showSitesLines, siteByIdx]);
  const pTraces = useMemo(() => makeTemporalTraces(8, 'p', 'Detection (p)'), [detail, showSitesLines, siteByIdx]);

  // Species-specific covariate effects forest plot
  const spCoefTraces = useMemo(() => {
    const rows = drivers.species_coefs
      .filter((c) => c.species === activeSpecies.name && c.covariate !== '(Intercept)')
      .map((c) => ({
        ...c,
        label: `${formatProcessShortLabel(c.process)} · ${formatCovariateLabel(c.covariate)}`,
      }))
      .reverse();

    const sigPos = rows.filter((r) => r.sig && r.med > 0);
    const sigNeg = rows.filter((r) => r.sig && r.med < 0);
    const nonSig = rows.filter((r) => !r.sig);

    const makeGroup = (sub: typeof rows, name: string, color: string): Data => ({
      type: 'scatter',
      mode: 'markers',
      name,
      y: sub.map((r) => r.label),
      x: sub.map((r) => r.med),
      error_x: {
        type: 'data',
        symmetric: false,
        array: sub.map((r) => r.q97_5 - r.med),
        arrayminus: sub.map((r) => r.med - r.q2_5),
        color,
        thickness: 1.8,
        width: 4,
      },
      marker: { color, size: 8 },
      text: sub.map(
        (r) =>
          `<b>${r.label}</b><br>Median: ${r.med.toFixed(3)}<br>95% CI: [${r.q2_5.toFixed(3)}, ${r.q97_5.toFixed(3)}]<br>P(>0): ${(r.p_pos * 100).toFixed(1)}%`,
      ),
      hoverinfo: 'text',
    });

    return [
      makeGroup(sigPos, 'Positive (95% CI > 0)', COLORS.coast),
      makeGroup(sigNeg, 'Negative (95% CI < 0)', COLORS.coral),
      makeGroup(nonSig, 'Overlaps 0', COLORS.slate),
    ];
  }, [drivers.species_coefs, activeSpecies.name]);

  const guildBadgeColor = activeSpecies.guild
    ? GUILD_COLORS[activeSpecies.guild] ?? COLORS.slate
    : COLORS.slate;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left sidebar: search + trait filters + species list */}
      <div className="lg:col-span-3 space-y-4">
        <Card title="Species Selector" subtitle={`${filteredList.length} of ${traits.species.length} modeled`}>
          <div className="space-y-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search species or family..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Trophic Guild
                </label>
                <select
                  value={guildFilter}
                  onChange={(e) => setGuildFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="All">All guilds</option>
                  {traits.guilds.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Family</label>
                <select
                  value={familyFilter}
                  onChange={(e) => setFamilyFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  <option value="All">All families</option>
                  {traits.families.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Dataset Records
              </label>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ['all', 'All (295)'],
                  ['recorded', 'Recorded'],
                  ['unrecorded', '0 det. (7)'],
                ] as const).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRecordFilter(key)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border transition ${
                      recordFilter === key
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepSpecies(-1)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                onClick={randomSpecies}
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                title="Random species"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepSpecies(1)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="border border-slate-200 rounded-lg max-h-72 overflow-y-auto divide-y divide-slate-100">
              {filteredList.map((sp) => {
                const isActive = sp.id === activeSpecies.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onSelectSpecies(sp.id)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition ${
                      isActive
                        ? 'bg-teal-50 text-teal-900 font-semibold'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="italic truncate">{sp.name}</span>
                    {!sp.has_records ? (
                      <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        0 det.
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] text-slate-400 font-mono">
                        {sp.n_site_years_detected}
                      </span>
                    )}
                  </button>
                );
              })}
              {filteredList.length === 0 && (
                <p className="p-3 text-xs text-slate-400 text-center">No matching species.</p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Left Map Metric
                </label>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setLeftMapMode('obs_rate')}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border ${
                      leftMapMode === 'obs_rate'
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Obs. Rate
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftMapMode('psi_naive')}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border ${
                      leftMapMode === 'psi_naive'
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Model Naive ψ_p
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSitesLines}
                  onChange={(e) => setShowSitesLines(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>Show grey individual-site lines</span>
              </label>
            </div>
          </div>

          {!activeSpecies.has_records && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 leading-relaxed">
              <strong>Unrecorded in the 230 modeled sites (excluded from manuscript):</strong>{' '}
              <em>{activeSpecies.name}</em> was only recorded at sites dropped due to missing
              Bio-ORACLE primary productivity (<code className="font-mono">pp</code>) data, so the
              manuscript reports <strong>288 species</strong>. Because there are zero detections in
              the modeled matrix, the probabilities displayed below come from hierarchical Stan
              prior/shrinkage draws rather than observed detections.
            </div>
          )}
        </Card>
      </div>

      {/* Main area */}
      <div className="lg:col-span-9 space-y-5">
        {/* Species Profile Banner */}
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-bold italic text-slate-900">{activeSpecies.name}</h2>
                {activeSpecies.guild && (
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: guildBadgeColor }}
                  >
                    {activeSpecies.guild}
                  </span>
                )}
                {!activeSpecies.has_records && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5" /> 0 detections in 230 sites
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Family:{' '}
                <span className="font-medium text-slate-700 capitalize">
                  {activeSpecies.family ?? 'Not recorded in traits table'}
                </span>{' '}
                · Max size:{' '}
                <span className="font-medium text-slate-700">
                  {activeSpecies.size_cm !== null ? `${activeSpecies.size_cm} cm` : 'N/A'}
                  {activeSpecies.size_class ? ` (${activeSpecies.size_class})` : ''}
                </span>{' '}
                · Trophic level:{' '}
                <span className="font-medium text-slate-700">
                  {activeSpecies.trophic_level !== null ? activeSpecies.trophic_level : 'N/A'}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Detections</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {activeSpecies.n_site_years_detected} / 546
                </div>
                <div className="text-[11px] text-slate-400">
                  {activeSpecies.total_transects_detected} transects
                </div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Equilibrium ψ_eq</div>
                <div className="font-bold text-teal-700 mt-0.5">
                  {fmtPct(activeSpecies.psi_eq_med, 1)}
                </div>
                <div className="text-[11px] text-slate-400">at avg. covariates</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-500">Detection (p)</div>
                <div className="font-bold text-violet-700 mt-0.5">
                  {fmtPct(activeSpecies.det_med, 1)}
                </div>
                <div className="text-[11px] text-slate-400">per transect</div>
              </div>
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-500">γ / ε (median)</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {fmtPct(activeSpecies.gamma_med, 1)} / {fmtPct(activeSpecies.eps_med, 1)}
                </div>
                <div className="text-[11px] text-slate-400">annual rate</div>
              </div>
            </div>
          </div>

          {!activeSpecies.has_records && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 leading-relaxed">
              <strong>Unrecorded in the 230 modeled sites (excluded from manuscript):</strong>{' '}
              <em>{activeSpecies.name}</em> was only recorded at sites dropped due to missing
              Bio-ORACLE primary productivity (<code className="font-mono">pp</code>) data, so the
              manuscript reports <strong>288 species</strong>. Because there are zero detections in
              the modeled matrix, the probabilities displayed below come from hierarchical Stan
              prior/shrinkage draws rather than observed detections.
            </div>
          )}
        </Card>

        {loading && <LoadingState message={`Loading predictions for ${activeSpecies.name}...`} />}
        {error && <ErrorState message={error} />}

        {detail && !loading && (
          <>
            {/* Synchronized Naive vs Model Maps */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card
                title={
                  leftMapMode === 'obs_rate'
                    ? 'Observed Detection Rate (Raw)'
                    : 'Predicted Naive Occupancy (ψ_p)'
                }
                subtitle="Synchronized pan & zoom · averaged across sampled years"
              >
                <LeafletMap
                  points={leftMapPoints}
                  height={330}
                  legendTitle={leftMapMode === 'obs_rate' ? 'Obs. Rate' : 'Naive ψ_p'}
                  legendMinLabel="0%"
                  legendMidLabel="50%"
                  legendMaxLabel="100%"
                  legendGradient={YLORRD_CSS_GRADIENT}
                  syncGroup="species-maps"
                />
              </Card>

              <Card
                title="Detection-Corrected Occupancy (ψ)"
                subtitle="v3 forward-filtered model occupancy · averaged across sampled years"
              >
                <LeafletMap
                  points={rightMapPoints}
                  height={330}
                  legendTitle="Model ψ"
                  legendMinLabel="0%"
                  legendMidLabel="50%"
                  legendMaxLabel="100%"
                  legendGradient={YLORRD_CSS_GRADIENT}
                  syncGroup="species-maps"
                />
              </Card>
            </div>

            {/* 2x2 Temporal Dynamics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card title="Occupancy Probability (ψ) Over Time">
                <PlotlyChart
                  data={psiTraces}
                  height={255}
                  layout={{
                    xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
                    yaxis: { title: { text: 'ψ' }, range: [0, 1], tickformat: '.0%', gridcolor: COLORS.grid },
                    legend: { orientation: 'h', y: -0.25 },
                    margin: { b: 60, t: 14, l: 52, r: 14 },
                  }}
                />
              </Card>

              <Card title="Detection Probability (p) Over Time">
                <PlotlyChart
                  data={pTraces}
                  height={255}
                  layout={{
                    xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
                    yaxis: { title: { text: 'p' }, range: [0, 1], tickformat: '.0%', gridcolor: COLORS.grid },
                    legend: { orientation: 'h', y: -0.25 },
                    margin: { b: 60, t: 14, l: 52, r: 14 },
                  }}
                />
              </Card>

              <Card title="Colonization Rate (γ) Over Time">
                <PlotlyChart
                  data={gTraces}
                  height={255}
                  layout={{
                    xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
                    yaxis: { title: { text: 'γ' }, range: [0, 1], tickformat: '.0%', gridcolor: COLORS.grid },
                    legend: { orientation: 'h', y: -0.25 },
                    margin: { b: 60, t: 14, l: 52, r: 14 },
                  }}
                />
              </Card>

              <Card title="Local Extinction Rate (ε) Over Time">
                <PlotlyChart
                  data={eTraces}
                  height={255}
                  layout={{
                    xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
                    yaxis: { title: { text: 'ε' }, range: [0, 1], tickformat: '.0%', gridcolor: COLORS.grid },
                    legend: { orientation: 'h', y: -0.25 },
                    margin: { b: 60, t: 14, l: 52, r: 14 },
                  }}
                />
              </Card>
            </div>

            {/* Species Covariate Effects */}
            <Card
              title="Species-Level Covariate Effects (logit scale)"
              subtitle="Posterior median and 95% credible intervals across occupancy, colonization, and extinction"
            >
              <PlotlyChart
                data={spCoefTraces}
                height={420}
                layout={{
                  xaxis: {
                    title: { text: 'Coefficient (logit scale)' },
                    zeroline: true,
                    zerolinecolor: '#475569',
                    zerolinewidth: 1.5,
                    gridcolor: COLORS.grid,
                  },
                  yaxis: { automargin: true, gridcolor: COLORS.grid },
                  legend: { orientation: 'h', y: -0.18 },
                  margin: { l: 210, r: 20, t: 16, b: 64 },
                }}
              />
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

