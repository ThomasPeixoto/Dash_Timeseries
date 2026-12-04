import { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-cartesian-dist-min';
import type { CommunityData, Environment, OverviewData } from '../types/dashboard';
import { Card } from '../components/Card';
import { PlotlyChart } from '../components/PlotlyChart';
import { COLORS, fmtNum, fmtPct } from '../utils/theme';
import { FIG1_LOCATIONS, getLocationDisplayName } from '../utils/locations';

interface CommunityTabProps {
  community: CommunityData;
  overview: OverviewData;
}

export function CommunityTab({ community, overview }: CommunityTabProps) {
  const [envs, setEnvs] = useState<Environment[]>(['Coast', 'Islands']);
  const [highlightLoc, setHighlightLoc] = useState<string>('');
  const [showSites, setShowSites] = useState<boolean>(true);
  const [richnessView, setRichnessView] = useState<'both' | 'corrected' | 'observed'>('both');

  const toggleEnv = (env: Environment) => {
    setEnvs((prev) => {
      if (prev.includes(env)) {
        return prev.length === 1 ? prev : prev.filter((e) => e !== env);
      }
      return [...prev, env];
    });
  };

  const filteredSiteYears = useMemo(
    () => community.site_years.filter((r) => envs.includes(r.environment)),
    [community.site_years, envs],
  );

  const filteredPairs = useMemo(
    () => community.jaccard_pairs.filter((r) => envs.includes(r.environment)),
    [community.jaccard_pairs, envs],
  );

  // Calendar-year environment averages for richness & effort
  const richnessByYearTraces = useMemo(() => {
    const traces: Data[] = [];

    if (showSites) {
      const bySite = new Map<string, typeof filteredSiteYears>();
      for (const row of filteredSiteYears) {
        const arr = bySite.get(row.site) ?? [];
        arr.push(row);
        bySite.set(row.site, arr);
      }
      const xVals: (number | null)[] = [];
      const yCorr: (number | null)[] = [];
      const yObs: (number | null)[] = [];
      const texts: string[] = [];

      bySite.forEach((rows) => {
        const sorted = [...rows].sort((a, b) => a.year - b.year);
        sorted.forEach((r) => {
          xVals.push(r.year);
          yCorr.push(r.S_corr);
          yObs.push(r.S_obs);
          texts.push(
            `<b>${r.site}</b> (${r.environment})<br>Year: ${r.year}<br>Corrected: ${r.S_corr.toFixed(1)} [${r.S_q2_5.toFixed(1)}, ${r.S_q97_5.toFixed(1)}]<br>Observed: ${r.S_obs}`,
          );
        });
        xVals.push(null);
        yCorr.push(null);
        yObs.push(null);
        texts.push('');
      });

      if (richnessView !== 'observed') {
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: xVals,
          y: yCorr,
          text: texts,
          hoverinfo: 'text',
          name: 'Individual sites (corrected)',
          line: { color: 'rgba(148, 163, 184, 0.35)', width: 1 },
          marker: { color: 'rgba(148, 163, 184, 0.45)', size: 4 },
          showlegend: false,
        });
      }
      if (richnessView === 'observed') {
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: xVals,
          y: yObs,
          text: texts,
          hoverinfo: 'text',
          name: 'Individual sites (observed)',
          line: { color: 'rgba(148, 163, 184, 0.35)', width: 1 },
          marker: { color: 'rgba(148, 163, 184, 0.45)', size: 4 },
          showlegend: false,
        });
      }
    }

    // Environment mean lines
    envs.forEach((env) => {
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const byYear = new Map<number, { corr: number[]; obs: number[] }>();
      filteredSiteYears
        .filter((r) => r.environment === env)
        .forEach((r) => {
          const entry = byYear.get(r.year) ?? { corr: [], obs: [] };
          entry.corr.push(r.S_corr);
          entry.obs.push(r.S_obs);
          byYear.set(r.year, entry);
        });
      const years = Array.from(byYear.keys()).sort((a, b) => a - b);
      const meanCorr = years.map((y) => {
        const arr = byYear.get(y)!.corr;
        return arr.reduce((a, b) => a + b, 0) / arr.length;
      });
      const meanObs = years.map((y) => {
        const arr = byYear.get(y)!.obs;
        return arr.reduce((a, b) => a + b, 0) / arr.length;
      });

      if (richnessView !== 'observed') {
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: years,
          y: meanCorr,
          name: `${env} — Corrected`,
          line: { color, width: 3 },
          marker: { color, size: 5 },
          hovertemplate: `<b>${env} Mean (Corrected)</b><br>Year: %{x}<br>Richness: %{y:.1f} spp.<extra></extra>`,
        });
      }
      if (richnessView !== 'corrected') {
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: years,
          y: meanObs,
          name: `${env} — Observed`,
          line: { color, width: 2, dash: richnessView === 'both' ? 'dot' : 'solid' },
          hovertemplate: `<b>${env} Mean (Observed)</b><br>Year: %{x}<br>Richness: %{y:.1f} spp.<extra></extra>`,
        });
      }
    });

    // Optional highlighted location
    if (highlightLoc) {
      const bySite = new Map<string, typeof filteredSiteYears>();
      filteredSiteYears
        .filter((r) => getLocationDisplayName(r.location, r.site) === highlightLoc)
        .forEach((r) => {
          const arr = bySite.get(r.site) ?? [];
          arr.push(r);
          bySite.set(r.site, arr);
        });
      bySite.forEach((rows, siteName) => {
        const sorted = [...rows].sort((a, b) => a.year - b.year);
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: sorted.map((r) => r.year),
          y: sorted.map((r) => (richnessView === 'observed' ? r.S_obs : r.S_corr)),
          name: siteName,
          line: { color: COLORS.amber, width: 2.5 },
          marker: { color: COLORS.amber, size: 6 },
          hovertemplate: `<b>${siteName}</b><br>Year: %{x}<br>Richness: %{y:.1f} spp.<extra></extra>`,
        });
      });
    }

    return traces;
  }, [filteredSiteYears, envs, showSites, richnessView, highlightLoc]);

  // Within-site mixed-model richness trends (0..18 yrs elapsed, v3 95% CI)
  const richnessTrendTraces = useMemo(() => {
    const traces: Data[] = [];
    const targetEnvs: ('All' | Environment)[] =
      envs.length === 2 ? ['Coast', 'Islands'] : envs;

    targetEnvs.forEach((env) => {
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const soft = env === 'Coast' ? COLORS.coastSoft : COLORS.islandsSoft;

      const corr = community.richness_trends
        .filter((r) => r.environment === env && r.type === 'Detection-corrected')
        .sort((a, b) => a.elapsed - b.elapsed);

      if (corr.length > 0) {
        const slope = corr[0].slope;
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: [...corr.map((r) => r.elapsed), ...[...corr].reverse().map((r) => r.elapsed)],
          y: [...corr.map((r) => r.hi), ...[...corr].reverse().map((r) => r.lo)],
          fill: 'toself',
          fillcolor: soft,
          line: { color: 'transparent' },
          hoverinfo: 'skip',
          showlegend: false,
        });
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: corr.map((r) => r.elapsed),
          y: corr.map((r) => r.med),
          name: `${env} Corrected (${slope >= 0 ? '+' : ''}${slope.toFixed(2)} spp/yr)`,
          line: { color, width: 3 },
          hovertemplate: `<b>${env} Corrected</b><br>Elapsed: %{x} yrs<br>Richness: %{y:.1f} spp.<extra></extra>`,
        });
      }

      const obs = community.richness_trends
        .filter((r) => r.environment === env && r.type === 'Observed')
        .sort((a, b) => a.elapsed - b.elapsed);

      if (obs.length > 0) {
        const slope = obs[0].slope;
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: obs.map((r) => r.elapsed),
          y: obs.map((r) => r.med),
          name: `${env} Observed (${slope >= 0 ? '+' : ''}${slope.toFixed(2)} spp/yr)`,
          line: { color, width: 2, dash: 'dash' },
          hovertemplate: `<b>${env} Observed</b><br>Elapsed: %{x} yrs<br>Richness: %{y:.1f} spp.<extra></extra>`,
        });
      }
    });
    return traces;
  }, [community.richness_trends, envs]);

  // Observed vs Corrected scatter
  const scatterTraces = useMemo(() => {
    const maxVal = Math.max(
      ...filteredSiteYears.map((r) => Math.max(r.S_obs, r.S_corr)),
      80,
    );
    const traces: Data[] = [
      {
        type: 'scatter',
        mode: 'lines',
        x: [0, maxVal + 4],
        y: [0, maxVal + 4],
        name: '1:1 line (perfect detection)',
        line: { color: COLORS.slate, width: 1.4, dash: 'dash' },
        hoverinfo: 'skip',
      },
    ];

    envs.forEach((env) => {
      const rows = filteredSiteYears.filter((r) => r.environment === env);
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: rows.map((r) => r.S_obs),
        y: rows.map((r) => r.S_corr),
        name: env,
        marker: {
          color,
          size: rows.map((r) => Math.max(5, Math.min(16, Math.sqrt(r.n) * 1.4))),
          opacity: 0.65,
          line: { color: '#ffffff', width: 0.6 },
        },
        text: rows.map(
          (r) =>
            `<b>${r.site}</b> (${r.year})<br>Transects: ${r.n}<br>Observed: ${r.S_obs}<br>Corrected: ${r.S_corr.toFixed(1)} [${r.S_q2_5.toFixed(1)}, ${r.S_q97_5.toFixed(1)}]`,
        ),
        hoverinfo: 'text',
      });
    });

    if (highlightLoc) {
      const rows = filteredSiteYears.filter((r) => getLocationDisplayName(r.location, r.site) === highlightLoc);
      if (rows.length > 0) {
        traces.push({
          type: 'scatter',
          mode: 'markers',
          x: rows.map((r) => r.S_obs),
          y: rows.map((r) => r.S_corr),
          name: highlightLoc,
          marker: {
            color: COLORS.amber,
            size: 10,
            line: { color: '#0f172a', width: 1 },
          },
          text: rows.map(
            (r) =>
              `<b>${r.site}</b> (${r.year})<br>Obs: ${r.S_obs} → Corr: ${r.S_corr.toFixed(1)}`,
          ),
          hoverinfo: 'text',
        });
      }
    }

    return traces;
  }, [filteredSiteYears, envs, highlightLoc]);

  // Jaccard similarity vs calendar years elapsed
  const jaccardTraces = useMemo(() => {
    const traces: Data[] = [];

    if (showSites) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: filteredPairs.map((p) => p.elapsed),
        y: filteredPairs.map((p) => p.sim_corr),
        name: 'Sampled pairs (corrected)',
        marker: { color: 'rgba(148, 163, 184, 0.35)', size: 4 },
        text: filteredPairs.map(
          (p) =>
            `<b>${p.site}</b> (${p.year})<br>Elapsed: ${p.elapsed} yrs<br>Corrected Jaccard: ${fmtPct(p.sim_corr, 1)} [${fmtPct(p.sim_q2_5, 1)}–${fmtPct(p.sim_q97_5, 1)}]<br>Observed Jaccard: ${fmtPct(p.sim_obs, 1)}`,
        ),
        hoverinfo: 'text',
        showlegend: false,
      });
    }

    envs.forEach((env) => {
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const soft = env === 'Coast' ? COLORS.coastSoft : COLORS.islandsSoft;
      const rows = community.jaccard_by_elapsed
        .filter((r) => r.environment === env)
        .sort((a, b) => a.elapsed - b.elapsed);

      if (rows.length > 0) {
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: [...rows.map((r) => r.elapsed), ...[...rows].reverse().map((r) => r.elapsed)],
          y: [...rows.map((r) => r.q97_5), ...[...rows].reverse().map((r) => r.q2_5)],
          fill: 'toself',
          fillcolor: soft,
          line: { color: 'transparent' },
          hoverinfo: 'skip',
          showlegend: false,
        });
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: rows.map((r) => r.elapsed),
          y: rows.map((r) => r.sim_corr),
          name: `${env} — Corrected`,
          line: { color, width: 3 },
          marker: { color, size: 5 },
          text: rows.map(
            (r) =>
              `<b>${env} (Corrected)</b><br>Elapsed: ${r.elapsed} yrs (${r.n_pairs} pairs)<br>Similarity: ${fmtPct(r.sim_corr, 1)} [${fmtPct(r.q2_5, 1)}–${fmtPct(r.q97_5, 1)}]`,
          ),
          hoverinfo: 'text',
        });
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: rows.map((r) => r.elapsed),
          y: rows.map((r) => r.sim_obs),
          name: `${env} — Observed`,
          line: { color, width: 2, dash: 'dot' },
          hovertemplate: `<b>${env} (Observed)</b><br>Elapsed: %{x} yrs<br>Similarity: %{y:.1%}<extra></extra>`,
        });
      }
    });

    if (highlightLoc) {
      const bySite = new Map<string, typeof filteredPairs>();
      filteredPairs
        .filter((r) => getLocationDisplayName(r.location, r.site) === highlightLoc)
        .forEach((r) => {
          const arr = bySite.get(r.site) ?? [];
          arr.push(r);
          bySite.set(r.site, arr);
        });
      bySite.forEach((rows, siteName) => {
        const sorted = [...rows].sort((a, b) => a.elapsed - b.elapsed);
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: sorted.map((r) => r.elapsed),
          y: sorted.map((r) => r.sim_corr),
          name: siteName,
          line: { color: COLORS.amber, width: 2.3 },
          marker: { color: COLORS.amber, size: 6 },
          hovertemplate: `<b>${siteName}</b><br>Elapsed: %{x} yrs<br>Corrected Jaccard: %{y:.1%}<extra></extra>`,
        });
      });
    }

    return traces;
  }, [filteredPairs, community.jaccard_by_elapsed, envs, showSites, highlightLoc]);

  // Effort over time
  const effortTraces = useMemo(() => {
    const traces: Data[] = [];
    if (showSites) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: filteredSiteYears.map((r) => r.year),
        y: filteredSiteYears.map((r) => r.n),
        marker: { color: 'rgba(148, 163, 184, 0.45)', size: 5 },
        text: filteredSiteYears.map(
          (r) => `<b>${r.site}</b> (${r.year})<br>Transects: ${r.n}`,
        ),
        hoverinfo: 'text',
        showlegend: false,
      });
    }

    envs.forEach((env) => {
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const byYear = new Map<number, number[]>();
      filteredSiteYears
        .filter((r) => r.environment === env)
        .forEach((r) => {
          const arr = byYear.get(r.year) ?? [];
          arr.push(r.n);
          byYear.set(r.year, arr);
        });
      const years = Array.from(byYear.keys()).sort((a, b) => a - b);
      const means = years.map((y) => {
        const arr = byYear.get(y)!;
        return arr.reduce((a, b) => a + b, 0) / arr.length;
      });
      traces.push({
        type: 'scatter',
        mode: 'lines+markers',
        x: years,
        y: means,
        name: `${env} mean`,
        line: { color, width: 3 },
        marker: { color, size: 5 },
        hovertemplate: `<b>${env} Mean Effort</b><br>Year: %{x}<br>Transects: %{y:.1f}<extra></extra>`,
      });
    });

    if (highlightLoc) {
      const bySite = new Map<string, typeof filteredSiteYears>();
      filteredSiteYears
        .filter((r) => getLocationDisplayName(r.location, r.site) === highlightLoc)
        .forEach((r) => {
          const arr = bySite.get(r.site) ?? [];
          arr.push(r);
          bySite.set(r.site, arr);
        });
      bySite.forEach((rows, siteName) => {
        const sorted = [...rows].sort((a, b) => a.year - b.year);
        traces.push({
          type: 'scatter',
          mode: 'lines+markers',
          x: sorted.map((r) => r.year),
          y: sorted.map((r) => r.n),
          name: siteName,
          line: { color: COLORS.amber, width: 2.3 },
          marker: { color: COLORS.amber, size: 6 },
        });
      });
    }

    return traces;
  }, [filteredSiteYears, envs, showSites, highlightLoc]);

  const k = overview.kpis;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Sidebar filters */}
      <div className="lg:col-span-3 space-y-4">
        <Card title="Community Filters" subtitle="Filter environments and highlight locations">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">Environment</label>
              <div className="space-y-1.5">
                {(['Coast', 'Islands'] as const).map((env) => {
                  const checked = envs.includes(env);
                  const dotColor = env === 'Coast' ? 'bg-teal-600' : 'bg-violet-600';
                  return (
                    <label
                      key={env}
                      className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEnv(env)}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
                      <span>{env}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Highlight Location
              </label>
              <select
                value={highlightLoc}
                onChange={(e) => setHighlightLoc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="">None</option>
                {FIG1_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Highlights all reef sites in that location in amber across every chart.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Richness Time Series Mode
              </label>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ['both', 'Both'],
                  ['corrected', 'Corrected'],
                  ['observed', 'Observed'],
                ] as const).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRichnessView(val)}
                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition ${
                      richnessView === val
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={showSites}
                onChange={(e) => setShowSites(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>Show individual site points / trajectories</span>
            </label>
          </div>
        </Card>

        <Card title="v3 Community Summary" subtitle="Posterior medians (95% CI)">
          <dl className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <dt className="text-slate-500">Observed / Estimated Richness</dt>
              <dd className="text-sm font-bold text-slate-900 mt-0.5">
                {fmtPct(k.obs_over_est.med, 1)}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({fmtPct(k.obs_over_est.q2_5, 1)}–{fmtPct(k.obs_over_est.q97_5, 1)})
                </span>
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <dt className="text-slate-500">Mean Correction Ratio (Corr / Obs)</dt>
              <dd className="text-sm font-bold text-slate-900 mt-0.5">
                {fmtNum(k.corr_over_obs.med, 2)}×{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({fmtNum(k.corr_over_obs.q2_5, 2)}–{fmtNum(k.corr_over_obs.q97_5, 2)}×)
                </span>
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <dt className="text-slate-500">Overall Richness Trend</dt>
              <dd className="text-sm font-bold text-teal-700 mt-0.5">
                +{fmtNum(k.richness_trend.med, 3)} spp/yr{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({fmtNum(k.richness_trend.q2_5, 3)} to {fmtNum(k.richness_trend.q97_5, 3)})
                </span>
              </dd>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
              <dt className="text-slate-500">Jaccard Similarity Slope</dt>
              <dd className="text-sm font-bold text-rose-700 mt-0.5">
                {fmtNum(k.jaccard_slope.med, 4)} / yr{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({fmtNum(k.jaccard_slope.q2_5, 4)} to {fmtNum(k.jaccard_slope.q97_5, 4)})
                </span>
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Charts grid */}
      <div className="lg:col-span-9 space-y-5">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <Card
            title="Alpha Diversity Over Calendar Time (2001–2023)"
            subtitle="Only genuinely sampled site-years shown (546 total)"
          >
            <PlotlyChart
              data={richnessByYearTraces}
              height={320}
              layout={{
                xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
                yaxis: { title: { text: 'Species Richness' }, gridcolor: COLORS.grid },
                legend: { orientation: 'h', y: -0.22 },
                margin: { b: 68, t: 18, l: 54, r: 16 },
              }}
            />
          </Card>

          <Card
            title="Within-Site Richness Trend (v3 Mixed Model)"
            subtitle="Median and 95% credible ribbon by years elapsed since first survey"
          >
            <PlotlyChart
              data={richnessTrendTraces}
              height={320}
              layout={{
                xaxis: { title: { text: 'Years elapsed since first survey' }, gridcolor: COLORS.grid },
                yaxis: { title: { text: 'Species Richness' }, gridcolor: COLORS.grid },
                legend: { orientation: 'h', y: -0.24 },
                margin: { b: 74, t: 18, l: 54, r: 16 },
              }}
            />
          </Card>

          <Card
            title="Observed vs. Detection-Corrected Richness"
            subtitle="Marker size scales with survey effort (transects)"
          >
            <PlotlyChart
              data={scatterTraces}
              height={320}
              layout={{
                xaxis: { title: { text: 'Observed Richness (S_obs)' }, gridcolor: COLORS.grid },
                yaxis: { title: { text: 'Corrected Richness (S_corr)' }, gridcolor: COLORS.grid },
                legend: { orientation: 'h', y: -0.22 },
                margin: { b: 68, t: 18, l: 54, r: 16 },
              }}
            />
          </Card>

          <Card
            title="Beta Diversity — Community Turnover (Jaccard)"
            subtitle="Calendar years elapsed (2002 gap corrected; 95% posterior CI)"
          >
            <PlotlyChart
              data={jaccardTraces}
              height={320}
              layout={{
                xaxis: { title: { text: 'Years elapsed since first survey' }, gridcolor: COLORS.grid },
                yaxis: {
                  title: { text: 'Jaccard Similarity' },
                  range: [0, 1],
                  tickformat: '.0%',
                  gridcolor: COLORS.grid,
                },
                legend: { orientation: 'h', y: -0.22 },
                margin: { b: 68, t: 18, l: 54, r: 16 },
              }}
            />
          </Card>
        </div>

        <Card
          title="Sampling Effort Over Time"
          subtitle="Number of UVC transects surveyed per sampled site-year"
        >
          <PlotlyChart
            data={effortTraces}
            height={260}
            layout={{
              xaxis: { title: { text: 'Year' }, gridcolor: COLORS.grid },
              yaxis: { title: { text: 'Transects surveyed' }, gridcolor: COLORS.grid },
              legend: { orientation: 'h', y: -0.25 },
              margin: { b: 64, t: 16, l: 58, r: 16 },
            }}
          />
        </Card>
      </div>
    </div>
  );
}

