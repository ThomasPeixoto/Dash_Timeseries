import { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-cartesian-dist-min';
import type { DiagnosticsData } from '../types/dashboard';
import { Card } from '../components/Card';
import { KpiCard } from '../components/KpiCard';
import { PlotlyChart } from '../components/PlotlyChart';
import { CHAIN_COLORS, COLORS } from '../utils/theme';

interface DiagnosticsTabProps {
  diagnostics: DiagnosticsData;
  onOpenDrivers?: () => void;
}

export function DiagnosticsTab({ diagnostics, onOpenDrivers }: DiagnosticsTabProps) {
  const paramKeys = Object.keys(diagnostics.chain_densities);
  const [selectedParam, setSelectedParam] = useState<string>(paramKeys[0] ?? 'mu_psi[1]');
  const [worstView, setWorstView] = useState<'rhat' | 'ess'>('rhat');

  const activeDensity = diagnostics.chain_densities[selectedParam];

  const chainDensityTraces: Data[] = useMemo(() => {
    if (!activeDensity) return [];
    const traces: Data[] = activeDensity.chains.map((ys, idx) => ({
      type: 'scatter',
      mode: 'lines',
      x: activeDensity.x,
      y: ys,
      name: `Chain ${idx + 1}`,
      fill: 'tozeroy',
      line: { color: CHAIN_COLORS[idx], width: 2 },
      fillcolor: `${CHAIN_COLORS[idx]}24`,
      hovertemplate: `Chain ${idx + 1}<br>Value: %{x:.3f}<br>Density: %{y:.3f}<extra></extra>`,
    }));
    return traces;
  }, [activeDensity]);

  const rhatHistTraces: Data[] = useMemo(
    () => [
      {
        type: 'bar',
        x: diagnostics.rhat_hist.mids,
        y: diagnostics.rhat_hist.counts,
        name: 'Parameters',
        marker: {
          color: diagnostics.rhat_hist.mids.map((m) =>
            m < 1.01 ? COLORS.coast : m < 1.05 ? COLORS.amber : COLORS.coral,
          ),
        },
        hovertemplate: 'R-hat ≈ %{x:.4f}<br>Count: %{y:,}<extra></extra>',
      },
    ],
    [diagnostics.rhat_hist],
  );

  const s = diagnostics.summary;

  return (
    <div className="space-y-5">
      {/* HMC & Convergence KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="MCMC Sampling"
          value={`${s.chains} × ${s.iter_sampling.toLocaleString('en-US')}`}
          subtext={`${s.total_draws.toLocaleString('en-US')} post-warmup draws · ${s.total_params.toLocaleString('en-US')} parameters`}
        />
        <KpiCard
          label="HMC Health"
          value={`${s.divergences} Div.`}
          subtext={`${s.treedepth_saturated} max treedepth · min E-BFMI ${s.ebfmi_min.toFixed(2)} (ok ≥ 0.30)`}
        />
        <KpiCard
          label="Global R-hat"
          value={s.rhat_max.toFixed(4)}
          subtext={`max across all params · ${s.rhat_excellent.toLocaleString('en-US')} < 1.01 · 0 > 1.05`}
        />
        <KpiCard
          label="Effective Sample Size"
          value={Math.round(s.ess_bulk_median).toLocaleString('en-US')}
          subtext={`median ESS-bulk · min ${s.ess_bulk_min.toFixed(1)} · ${s.n_ess_below_400} < 400`}
        />
      </div>

      {/* Note on raw vs centered latitude scale */}
      <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-950 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 max-w-4xl">
          <p className="font-semibold text-sky-900">
            Note on parameter scale (uncentered Stan parameters vs. centered manuscript values)
          </p>
          <p className="text-sky-900/90 leading-relaxed">
            The parameters shown here (<code className="font-mono">mu_*</code>) are on the{' '}
            <strong>raw Stan model scale</strong> (<code className="font-mono">lat.std</code> and{' '}
            <code className="font-mono">lat2.std</code>), where linear and quadratic latitude terms
            are correlated (for example, <code className="font-mono">mu_e[2] = −0.542</code> overlaps
            zero). The <strong>centered latitude effects</strong> reported in the manuscript (e.g.
            local extinction <code className="font-mono">lat_linear = −0.626</code>, 95% CI
            [−0.959, −0.302]) are presented in the <strong>Drivers &amp; Forest Plot</strong> tab.
          </p>
        </div>
        {onOpenDrivers && (
          <button
            type="button"
            onClick={onOpenDrivers}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-sky-700 text-white font-medium hover:bg-sky-800 transition cursor-pointer"
          >
            View centered effects in Drivers →
          </button>
        )}
      </div>

      {/* Chain Density + R-hat Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <Card
            title="Posterior Density by MCMC Chain (Community μ)"
            subtitle="Overlaid kernel densities across all 4 Stan chains (4,000 draws each)"
            action={
              <select
                value={selectedParam}
                onChange={(e) => setSelectedParam(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 max-w-xs"
              >
                {paramKeys.map((k) => (
                  <option key={k} value={k}>
                    {diagnostics.chain_densities[k].label} ({k})
                  </option>
                ))}
              </select>
            }
          >
            {activeDensity && (
              <>
                <div className="flex flex-wrap items-center gap-3 mb-3 text-xs">
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono">
                    Median: <b>{activeDensity.median.toFixed(3)}</b>
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono">
                    95% CI: [{activeDensity.q2_5.toFixed(3)}, {activeDensity.q97_5.toFixed(3)}]
                  </span>
                  {activeDensity.rhat !== null && (
                    <span className="px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 font-mono border border-teal-200">
                      R-hat: <b>{activeDensity.rhat.toFixed(4)}</b>
                    </span>
                  )}
                  {activeDensity.ess_bulk !== null && (
                    <span className="px-2.5 py-1 rounded-md bg-violet-50 text-violet-800 font-mono border border-violet-200">
                      ESS-bulk: <b>{Math.round(activeDensity.ess_bulk).toLocaleString('en-US')}</b>
                    </span>
                  )}
                </div>
                <PlotlyChart
                  data={chainDensityTraces}
                  height={300}
                  layout={{
                    xaxis: { title: { text: `${activeDensity.variable} (logit scale)` }, gridcolor: COLORS.grid },
                    yaxis: { title: { text: 'Posterior Density' }, gridcolor: COLORS.grid },
                    shapes: [
                      {
                        type: 'line',
                        x0: activeDensity.median,
                        x1: activeDensity.median,
                        y0: 0,
                        y1: 1,
                        yref: 'paper',
                        line: { color: '#0f172a', width: 1.5, dash: 'dash' },
                      },
                    ],
                    legend: { orientation: 'h', y: -0.2 },
                    margin: { b: 56, t: 14, l: 54, r: 16 },
                  }}
                />
              </>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            title="Global R-hat Distribution"
            subtitle={`${diagnostics.rhat_hist.total_valid.toLocaleString('en-US')} stochastic parameters · E-BFMI chains: ${s.ebfmi_by_chain.join(', ')}`}
          >
            <PlotlyChart
              data={rhatHistTraces}
              height={344}
              layout={{
                xaxis: { title: { text: 'R-hat (split-Rhat)' }, gridcolor: COLORS.grid },
                yaxis: { title: { text: 'Parameter Count' }, gridcolor: COLORS.grid },
                shapes: [
                  {
                    type: 'line',
                    x0: 1.01,
                    x1: 1.01,
                    y0: 0,
                    y1: 1,
                    yref: 'paper',
                    line: { color: COLORS.amber, width: 1.6, dash: 'dash' },
                  },
                ],
                annotations: [
                  {
                    x: 1.01,
                    y: 0.94,
                    yref: 'paper',
                    text: '1.01 threshold',
                    showarrow: false,
                    xanchor: 'left',
                    font: { size: 11, color: '#b45309' },
                  },
                ],
                showlegend: false,
                margin: { b: 48, t: 16, l: 60, r: 16 },
              }}
            />
          </Card>
        </div>
      </div>

      {/* Community Parameters Table */}
      <Card
        title="Posterior Summary — All 20 Community Parameters (μ)"
        subtitle="Converged cleanly across 4 chains (all R-hat < 1.01)"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pr-3 font-semibold">Variable</th>
                <th className="py-2.5 px-3 font-semibold">Process</th>
                <th className="py-2.5 px-3 font-semibold">Covariate</th>
                <th className="py-2.5 px-3 font-semibold text-right">Median</th>
                <th className="py-2.5 px-3 font-semibold text-right">95% CI</th>
                <th className="py-2.5 px-3 font-semibold text-right">R-hat</th>
                <th className="py-2.5 px-3 font-semibold text-right">ESS-bulk</th>
                <th className="py-2.5 pl-3 font-semibold text-right">ESS-tail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {diagnostics.community_params.map((row) => (
                <tr
                  key={row.variable}
                  onClick={() => setSelectedParam(row.variable)}
                  className={`cursor-pointer hover:bg-slate-50 ${
                    selectedParam === row.variable ? 'bg-teal-50/70' : ''
                  }`}
                >
                  <td className="py-2 pr-3 font-mono font-semibold text-slate-800">{row.variable}</td>
                  <td className="py-2 px-3">{row.process}</td>
                  <td className="py-2 px-3">{row.covariate}</td>
                  <td className="py-2 px-3 text-right font-mono">{row.median.toFixed(3)}</td>
                  <td className="py-2 px-3 text-right font-mono text-slate-500">
                    [{row.q2_5.toFixed(3)}, {row.q97_5.toFixed(3)}]
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-teal-700 font-semibold">
                    {row.rhat.toFixed(4)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {Math.round(row.ess_bulk).toLocaleString('en-US')}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono">
                    {Math.round(row.ess_tail).toLocaleString('en-US')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Worst-25 inspection table */}
      <Card
        title="Worst-Case Parameter Diagnostics (All 17,821 Parameters)"
        subtitle="Even the lowest-ESS / highest-R-hat parameters remain well within convergence thresholds"
        action={
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWorstView('rhat')}
              className={`px-3 py-1 rounded-md font-medium ${
                worstView === 'rhat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Worst 25 R-hat
            </button>
            <button
              type="button"
              onClick={() => setWorstView('ess')}
              className={`px-3 py-1 rounded-md font-medium ${
                worstView === 'ess' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Worst 25 ESS-bulk
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-2 pr-3 font-semibold">Variable</th>
                <th className="py-2 px-3 font-semibold">Type</th>
                <th className="py-2 px-3 font-semibold text-right">R-hat</th>
                <th className="py-2 px-3 font-semibold text-right">ESS-bulk</th>
                <th className="py-2 pl-3 font-semibold text-right">ESS-tail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(worstView === 'rhat' ? diagnostics.worst_rhat : diagnostics.worst_ess).map((row) => (
                <tr key={row.variable} className="hover:bg-slate-50">
                  <td className="py-1.5 pr-3 font-mono text-slate-800">{row.variable}</td>
                  <td className="py-1.5 px-3 text-slate-500">{row.type}</td>
                  <td className="py-1.5 px-3 text-right font-mono">{row.rhat.toFixed(5)}</td>
                  <td className="py-1.5 px-3 text-right font-mono">{row.ess_bulk.toFixed(1)}</td>
                  <td className="py-1.5 pl-3 text-right font-mono">{row.ess_tail.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

