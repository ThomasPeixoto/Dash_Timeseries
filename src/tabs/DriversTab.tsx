import { useMemo, useState } from 'react';
import type { Data } from 'plotly.js-cartesian-dist-min';
import type { DriversData, ProcessKey, TraitsData } from '../types/dashboard';
import { Card } from '../components/Card';
import { PlotlyChart } from '../components/PlotlyChart';
import {
  COLORS,
  fmtPct,
  formatCovariateLabel,
  formatProcessLabel,
  formatProcessShortLabel,
} from '../utils/theme';

interface DriversTabProps {
  drivers: DriversData;
  traits: TraitsData;
  onInspectSpecies: (speciesId: string) => void;
}

export function DriversTab({ drivers, traits, onInspectSpecies }: DriversTabProps) {
  const [gradProc, setGradProc] = useState<'psi' | 'g' | 'e'>('psi');
  const [gradEnvs, setGradEnvs] = useState<('Coast' | 'Islands')[]>(['Coast', 'Islands']);

  // Forest plot controls
  const [fpProc, setFpProc] = useState<ProcessKey>('psi');
  const [fpCov, setFpCov] = useState<string>('environmentIslands');
  const [fpGuild, setFpGuild] = useState<string>('All');
  const [fpFamily, setFpFamily] = useState<string>('All');
  const [fpSearch, setFpSearch] = useState<string>('');
  const [fpSigOnly, setFpSigOnly] = useState<boolean>(false);
  const [fpSort, setFpSort] = useState<'asc' | 'desc' | 'alpha'>('asc');

  const speciesMetaMap = useMemo(() => {
    const m = new Map<string, TraitsData['species'][number]>();
    traits.species.forEach((s) => m.set(s.name, s));
    return m;
  }, [traits.species]);

  // Available covariates for selected forest-plot process
  const availableCovs = useMemo(() => {
    const set = new Set<string>();
    drivers.species_coefs
      .filter((c) => c.process === fpProc)
      .forEach((c) => set.add(c.covariate));
    return Array.from(set);
  }, [drivers.species_coefs, fpProc]);

  const activeFpCov = availableCovs.includes(fpCov) ? fpCov : availableCovs[0] ?? '(Intercept)';

  // Community hyperparameters horizontal forest plot
  const communityForestTraces = useMemo(() => {
    const rows = drivers.community_coefs
      .filter((c) => c.covariate !== '(Intercept)')
      .map((c) => ({
        ...c,
        label: `${formatProcessShortLabel(c.process)} · ${formatCovariateLabel(c.covariate)}`,
      }))
      .reverse();

    const sigPos = rows.filter((r) => r.q2_5 > 0);
    const sigNeg = rows.filter((r) => r.q97_5 < 0);
    const nonSig = rows.filter((r) => r.q2_5 <= 0 && r.q97_5 >= 0);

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
        thickness: 2,
        width: 4,
      },
      marker: { color, size: 9 },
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
  }, [drivers.community_coefs]);

  // Gradients helper
  const makeGradientTraces = (varKey: 'lat' | 'pp'): Data[] => {
    const traces: Data[] = [];
    const envObj = drivers.gradients[gradProc][varKey];
    gradEnvs.forEach((env) => {
      const pts = envObj[env];
      const color = env === 'Coast' ? COLORS.coast : COLORS.islands;
      const soft95 = env === 'Coast' ? 'rgba(13, 148, 136, 0.14)' : 'rgba(124, 58, 237, 0.14)';
      const soft50 = env === 'Coast' ? 'rgba(13, 148, 136, 0.28)' : 'rgba(124, 58, 237, 0.28)';

      // 95% CI band
      traces.push({
        type: 'scatter',
        mode: 'lines',
        x: [...pts.map((p) => p.x), ...[...pts].reverse().map((p) => p.x)],
        y: [...pts.map((p) => p.q97_5), ...[...pts].reverse().map((p) => p.q2_5)],
        fill: 'toself',
        fillcolor: soft95,
        line: { color: 'transparent' },
        hoverinfo: 'skip',
        showlegend: false,
      });

      // 50% CI band
      traces.push({
        type: 'scatter',
        mode: 'lines',
        x: [...pts.map((p) => p.x), ...[...pts].reverse().map((p) => p.x)],
        y: [...pts.map((p) => p.q75), ...[...pts].reverse().map((p) => p.q25)],
        fill: 'toself',
        fillcolor: soft50,
        line: { color: 'transparent' },
        hoverinfo: 'skip',
        showlegend: false,
      });

      // Median line
      traces.push({
        type: 'scatter',
        mode: 'lines',
        x: pts.map((p) => p.x),
        y: pts.map((p) => p.med),
        name: env,
        line: { color, width: 3 },
        text: pts.map(
          (p) =>
            `<b>${env}</b><br>${varKey === 'lat' ? 'Lat' : 'PP'}: ${p.x.toFixed(2)}${varKey === 'pp' ? ' mmol m⁻³' : '°'}<br>Median: ${fmtPct(p.med, 2)}<br>95% CI: [${fmtPct(p.q2_5, 2)}, ${fmtPct(p.q97_5, 2)}]`,
        ),
        hoverinfo: 'text',
      });
    });
    return traces;
  };

  const latGradTraces = useMemo(() => makeGradientTraces('lat'), [drivers.gradients, gradProc, gradEnvs]);
  const ppGradTraces = useMemo(() => makeGradientTraces('pp'), [drivers.gradients, gradProc, gradEnvs]);

  // Filtered & sorted species rows for readable forest plot
  const forestRows = useMemo(() => {
    const q = fpSearch.trim().toLowerCase();
    const list = drivers.species_coefs
      .filter((c) => c.process === fpProc && c.covariate === activeFpCov)
      .filter((c) => {
        if (fpSigOnly && !c.sig) return false;
        const meta = speciesMetaMap.get(c.species);
        if (fpGuild !== 'All' && meta?.guild !== fpGuild) return false;
        if (fpFamily !== 'All' && meta?.family !== fpFamily) return false;
        if (q && !c.species.toLowerCase().includes(q)) return false;
        return true;
      });

    list.sort((a, b) => {
      if (fpSort === 'asc') return a.med - b.med;
      if (fpSort === 'desc') return b.med - a.med;
      return b.species.localeCompare(a.species); // alphabetical top->bottom in plotly
    });
    return list;
  }, [drivers.species_coefs, fpProc, activeFpCov, fpSigOnly, fpGuild, fpFamily, fpSearch, fpSort, speciesMetaMap]);

  const speciesForestTraces = useMemo(() => {
    const sigPos = forestRows.filter((r) => r.sig && r.med > 0);
    const sigNeg = forestRows.filter((r) => r.sig && r.med < 0);
    const nonSig = forestRows.filter((r) => !r.sig);

    const makeTrace = (sub: typeof forestRows, name: string, color: string): Data => ({
      type: 'scatter',
      mode: 'markers',
      name,
      y: sub.map((r) => r.species),
      x: sub.map((r) => r.med),
      error_x: {
        type: 'data',
        symmetric: false,
        array: sub.map((r) => r.q97_5 - r.med),
        arrayminus: sub.map((r) => r.med - r.q2_5),
        color,
        thickness: 1.4,
        width: 0,
      },
      marker: { color, size: 6.5 },
      text: sub.map((r) => {
        const meta = speciesMetaMap.get(r.species);
        return `<b>${r.species}</b>${meta?.guild ? ` (${meta.guild})` : ''}<br>Median: ${r.med.toFixed(3)}<br>95% CI: [${r.q2_5.toFixed(3)}, ${r.q97_5.toFixed(3)}]<br>P(>0): ${(r.p_pos * 100).toFixed(1)}%`;
      }),
      hoverinfo: 'text',
    });

    return [
      makeTrace(sigPos, `Positive sig. (${sigPos.length})`, COLORS.coast),
      makeTrace(sigNeg, `Negative sig. (${sigNeg.length})`, COLORS.coral),
      makeTrace(nonSig, `Overlaps 0 (${nonSig.length})`, COLORS.slate),
    ];
  }, [forestRows, speciesMetaMap]);

  const forestHeight = Math.max(360, forestRows.length * 20 + 110);

  const toggleGradEnv = (env: 'Coast' | 'Islands') => {
    setGradEnvs((prev) => {
      if (prev.includes(env)) return prev.length === 1 ? prev : prev.filter((e) => e !== env);
      return [...prev, env];
    });
  };

  return (
    <div className="space-y-5">
      {/* Community effects + Island vs Coast summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <Card
            title="Community-Level Hyperparameters (μ)"
            subtitle="Centered fixed effects (logit scale) with 95% credible intervals across all 295 species"
          >
            <PlotlyChart
              data={communityForestTraces}
              height={420}
              layout={{
                xaxis: {
                  title: { text: 'Community mean effect (logit scale)' },
                  zeroline: true,
                  zerolinecolor: '#475569',
                  zerolinewidth: 1.5,
                  gridcolor: COLORS.grid,
                },
                yaxis: { automargin: true, gridcolor: COLORS.grid },
                legend: { orientation: 'h', y: -0.17 },
                margin: { l: 215, r: 20, t: 16, b: 64 },
              }}
            />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            title="Coast vs. Oceanic Islands Comparison"
            subtitle="Baseline rates at average latitude & primary productivity (median and 95% CI)"
          >
            <div className="space-y-3">
              {(['psi', 'g', 'e'] as const).map((proc) => {
                const rows = drivers.island_vs_coast.filter((r) => r.process === proc);
                const coast = rows.find((r) => r.quantity === 'Coast');
                const islands = rows.find((r) => r.quantity === 'Islands');
                const ratio = rows.find((r) => r.quantity === 'Islands / Coast ratio');
                return (
                  <div
                    key={proc}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        {formatProcessLabel(proc)}
                      </span>
                      {ratio && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                          Islands/Coast: {ratio.med.toFixed(2)}× ({ratio.q2_5.toFixed(2)}–
                          {ratio.q97_5.toFixed(2)})
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      {coast && (
                        <div className="p-2 rounded bg-white border border-teal-200/70">
                          <div className="text-teal-700 font-semibold">Coast</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">
                            {fmtPct(coast.med, 2)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            95% CI: {fmtPct(coast.q2_5, 2)}–{fmtPct(coast.q97_5, 2)}
                          </div>
                        </div>
                      )}
                      {islands && (
                        <div className="p-2 rounded bg-white border border-violet-200/70">
                          <div className="text-violet-700 font-semibold">Islands</div>
                          <div className="text-base font-bold text-slate-900 mt-0.5">
                            {fmtPct(islands.med, 2)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            95% CI: {fmtPct(islands.q2_5, 2)}–{fmtPct(islands.q97_5, 2)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* Environmental Gradients */}
      <Card
        title="Environmental Gradients (Community Posterior Median, 50% & 95% CI)"
        subtitle="Predicted probability across observed Latitude and Primary Productivity ranges"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              {(['psi', 'g', 'e'] as const).map((pr) => (
                <button
                  key={pr}
                  type="button"
                  onClick={() => setGradProc(pr)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                    gradProc === pr
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pr === 'psi' ? 'Occupancy (ψ₀)' : pr === 'g' ? 'Colonization (γ)' : 'Extinction (ε)'}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-2 pl-2 border-l border-slate-200 text-xs">
              {(['Coast', 'Islands'] as const).map((env) => (
                <label key={env} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gradEnvs.includes(env)}
                    onChange={() => toggleGradEnv(env)}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  <span>{env}</span>
                </label>
              ))}
            </div>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PlotlyChart
            data={latGradTraces}
            height={300}
            layout={{
              xaxis: { title: { text: 'Latitude (°)' }, gridcolor: COLORS.grid },
              yaxis: {
                title: { text: formatProcessLabel(gradProc) },
                tickformat: '.1%',
                gridcolor: COLORS.grid,
              },
              legend: { orientation: 'h', y: -0.22 },
              margin: { b: 60, t: 14, l: 58, r: 16 },
            }}
          />
          <PlotlyChart
            data={ppGradTraces}
            height={300}
            layout={{
              xaxis: {
                title: { text: 'Primary Productivity — Total Phytoplankton (mmol m⁻³, Bio-ORACLE)' },
                gridcolor: COLORS.grid,
              },
              yaxis: {
                title: { text: formatProcessLabel(gradProc) },
                tickformat: '.1%',
                gridcolor: COLORS.grid,
              },
              legend: { orientation: 'h', y: -0.22 },
              margin: { b: 60, t: 14, l: 58, r: 16 },
            }}
          />
        </div>
      </Card>

      {/* Interactive Species Forest Plot */}
      <Card
        title="Species-Level Forest Plot (295 Species)"
        subtitle="Filter by process, covariate, trophic guild, or significance. Click any point to inspect that species in Species Explorer."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Process</label>
            <select
              value={fpProc}
              onChange={(e) => setFpProc(e.target.value as ProcessKey)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="psi">Initial Occupancy (ψ₀)</option>
              <option value="g">Colonization (γ)</option>
              <option value="e">Extinction (ε)</option>
              <option value="p">Detection (p)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Covariate</label>
            <select
              value={activeFpCov}
              onChange={(e) => setFpCov(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              {availableCovs.map((c) => (
                <option key={c} value={c}>
                  {formatCovariateLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Trophic Guild
            </label>
            <select
              value={fpGuild}
              onChange={(e) => setFpGuild(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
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
              value={fpFamily}
              onChange={(e) => setFpFamily(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="All">All families</option>
              {traits.families.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sort Order</label>
            <select
              value={fpSort}
              onChange={(e) => setFpSort(e.target.value as 'asc' | 'desc' | 'alpha')}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="asc">Estimate (High → Low)</option>
              <option value="desc">Estimate (Low → High)</option>
              <option value="alpha">Alphabetical (A → Z)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Search</label>
            <input
              type="text"
              value={fpSearch}
              onChange={(e) => setFpSearch(e.target.value)}
              placeholder="Filter species..."
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fpSigOnly}
              onChange={(e) => setFpSigOnly(e.target.checked)}
              className="rounded border-slate-300 text-teal-600"
            />
            <span className="font-medium">Show only species with 95% CI excluding zero</span>
          </label>
          <span className="text-slate-500">
            Displaying <strong className="text-slate-800">{forestRows.length}</strong> species
          </span>
        </div>

        <div className="max-h-[600px] overflow-y-auto border border-slate-200 rounded-lg bg-white">
          <PlotlyChart
            data={speciesForestTraces}
            height={forestHeight}
            layout={{
              xaxis: {
                title: { text: 'Coefficient (logit scale)' },
                zeroline: true,
                zerolinecolor: '#475569',
                zerolinewidth: 1.4,
                gridcolor: COLORS.grid,
                side: 'top',
              },
              yaxis: {
                automargin: true,
                tickfont: { size: 11 },
                gridcolor: COLORS.grid,
              },
              legend: { orientation: 'h', y: 1.03, x: 0 },
              margin: { l: 195, r: 24, t: 68, b: 24 },
            }}
            onPointClick={(evt) => {
              const spName = evt.points?.[0]?.y;
              if (typeof spName === 'string') {
                const meta = speciesMetaMap.get(spName);
                if (meta) onInspectSpecies(meta.id);
              }
            }}
          />
        </div>
      </Card>
    </div>
  );
}

