import { useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink } from 'lucide-react';
import type { Data } from 'plotly.js-cartesian-dist-min';
import type { TraitRateKey, TraitsData } from '../types/dashboard';
import { Card } from '../components/Card';
import { PlotlyChart } from '../components/PlotlyChart';
import { COLORS, GUILD_COLORS, fmtPct, plogis } from '../utils/theme';

interface TraitsTabProps {
  traits: TraitsData;
  onInspectSpecies: (speciesId: string) => void;
}

const RATE_LABELS: Record<TraitRateKey, string> = {
  gamma: 'Colonization (γ)',
  epsilon: 'Local Extinction (ε)',
  detection: 'Detection (p)',
  psi_eq: 'Equilibrium Occupancy (ψ_eq)',
};

type SortCol = 'name' | 'size_cm' | 'trophic_level' | 'gamma' | 'epsilon' | 'detection' | 'psi_eq';

export function TraitsTab({ traits, onInspectSpecies }: TraitsTabProps) {
  const [rate, setRate] = useState<TraitRateKey>('gamma');
  const [scale, setScale] = useState<'prob' | 'logit'>('prob');
  const [recordedOnly, setRecordedOnly] = useState<boolean>(false);
  const [guildFilter, setGuildFilter] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [sortCol, setSortCol] = useState<SortCol>('gamma');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const activeSpeciesPool = useMemo(
    () => (recordedOnly ? traits.species.filter((s) => s.has_records) : traits.species),
    [traits.species, recordedOnly],
  );

  const getSpeciesRateVal = (sp: TraitsData['species'][number], r: TraitRateKey, sc: 'prob' | 'logit') => {
    if (sc === 'prob') {
      if (r === 'gamma') return sp.gamma_med;
      if (r === 'epsilon') return sp.eps_med;
      if (r === 'detection') return sp.det_med;
      return sp.psi_eq_med;
    }
    if (r === 'gamma') return sp.gamma_logit_med;
    if (r === 'epsilon') return sp.eps_logit_med;
    if (r === 'detection') return sp.det_logit_med;
    return sp.psi_eq_logit_med;
  };

  // Trophic guild comparison plot (Rubin means + 95% CI + species jitter)
  const guildPlotTraces = useMemo(() => {
    const gm = traits.guild_means.filter((g) => g.rate === rate);
    const guilds = gm.map((g) => g.guild);
    const traces: Data[] = [];

    // Species jitter points per guild
    guilds.forEach((g, idx) => {
      const spp = activeSpeciesPool.filter((s) => s.guild === g);
      const xJit = spp.map((_, i) => idx + (((i * 37) % 100) / 100 - 0.5) * 0.34);
      const yVals = spp.map((s) => getSpeciesRateVal(s, rate, scale));
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: xJit,
        y: yVals,
        name: g,
        showlegend: false,
        marker: {
          color: GUILD_COLORS[g] ?? COLORS.slate,
          size: 5.5,
          opacity: 0.35,
        },
        text: spp.map(
          (s, k) =>
            `<b>${s.name}</b><br>${g}<br>${RATE_LABELS[rate]}: ${
              scale === 'prob' ? fmtPct(yVals[k], 1) : yVals[k].toFixed(2)
            }`,
        ),
        hoverinfo: 'text',
      });
    });

    // Rubin pooled guild mean + 95% CI
    traces.push({
      type: 'scatter',
      mode: 'markers',
      name: 'Rubin pooled mean (95% CI)',
      x: guilds.map((_, idx) => idx),
      y: gm.map((g) => (scale === 'prob' ? g.prob_est : g.logit_est)),
      error_y: {
        type: 'data',
        symmetric: false,
        array: gm.map((g) => (scale === 'prob' ? g.prob_hi - g.prob_est : g.logit_hi - g.logit_est)),
        arrayminus: gm.map((g) => (scale === 'prob' ? g.prob_est - g.prob_lo : g.logit_est - g.logit_lo)),
        color: '#0f172a',
        thickness: 2.2,
        width: 5,
      },
      marker: {
        color: '#0f172a',
        size: 10,
        symbol: 'diamond',
      },
      text: gm.map(
        (g) =>
          `<b>${g.guild}</b> (Rubin mean)<br>Estimate: ${
            scale === 'prob' ? fmtPct(g.prob_est, 2) : g.logit_est.toFixed(3)
          }<br>95% CI: [${
            scale === 'prob'
              ? `${fmtPct(g.prob_lo, 2)}, ${fmtPct(g.prob_hi, 2)}`
              : `${g.logit_lo.toFixed(3)}, ${g.logit_hi.toFixed(3)}`
          }]`,
      ),
      hoverinfo: 'text',
    });

    return { traces, guilds };
  }, [traits.guild_means, activeSpeciesPool, rate, scale]);

  // Body size curve plot
  const sizePlotTraces = useMemo(() => {
    const traces: Data[] = [];

    const sppWithSize = activeSpeciesPool.filter((s) => s.size_cm !== null && s.guild !== null);
    traits.guilds.forEach((g) => {
      const sub = sppWithSize.filter((s) => s.guild === g);
      traces.push({
        type: 'scatter',
        mode: 'markers',
        name: g,
        x: sub.map((s) => s.size_cm as number),
        y: sub.map((s) => getSpeciesRateVal(s, rate, scale)),
        marker: {
          color: GUILD_COLORS[g] ?? COLORS.slate,
          size: 7,
          opacity: 0.65,
          line: { color: '#ffffff', width: 0.6 },
        },
        customdata: sub.map((s) => s.id),
        text: sub.map(
          (s) =>
            `<b>${s.name}</b><br>${g}<br>Max size: ${s.size_cm} cm<br>${RATE_LABELS[rate]}: ${
              scale === 'prob'
                ? fmtPct(getSpeciesRateVal(s, rate, 'prob'), 1)
                : getSpeciesRateVal(s, rate, 'logit').toFixed(2)
            }`,
        ),
        hoverinfo: 'text',
      });
    });

    if (rate !== 'psi_eq') {
      const curve = traits.size_curves.filter((c) => c.rate === rate);
      if (curve.length > 0) {
        traces.push({
          type: 'scatter',
          mode: 'lines',
          x: [...curve.map((c) => c.size_cm), ...[...curve].reverse().map((c) => c.size_cm)],
          y: [
            ...curve.map((c) => (scale === 'prob' ? c.prob_hi : c.logit_hi)),
            ...[...curve].reverse().map((c) => (scale === 'prob' ? c.prob_lo : c.logit_lo)),
          ],
          fill: 'toself',
          fillcolor: 'rgba(15, 23, 42, 0.12)',
          line: { color: 'transparent' },
          hoverinfo: 'skip',
          showlegend: false,
        });
        traces.push({
          type: 'scatter',
          mode: 'lines',
          name: 'Rubin size trend',
          x: curve.map((c) => c.size_cm),
          y: curve.map((c) => (scale === 'prob' ? c.prob_est : c.logit_est)),
          line: { color: '#0f172a', width: 3 },
          hovertemplate: `<b>Size Trend</b><br>Size: %{x:.1f} cm<br>${RATE_LABELS[rate]}: %{y:.3f}<extra></extra>`,
        });
      }
    }

    return traces;
  }, [activeSpeciesPool, traits.guilds, traits.size_curves, rate, scale]);

  // Filtered & sorted table rows
  const tableRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = activeSpeciesPool.filter((sp) => {
      if (guildFilter !== 'All' && sp.guild !== guildFilter) return false;
      if (
        q &&
        !sp.name.toLowerCase().includes(q) &&
        !(sp.family ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const getVal = (sp: TraitsData['species'][number]) => {
      if (sortCol === 'name') return sp.name;
      if (sortCol === 'size_cm') return sp.size_cm ?? -1;
      if (sortCol === 'trophic_level') return sp.trophic_level ?? -1;
      if (sortCol === 'gamma') return sp.gamma_med;
      if (sortCol === 'epsilon') return sp.eps_med;
      if (sortCol === 'detection') return sp.det_med;
      return sp.psi_eq_med;
    };

    rows.sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortDir === 'asc'
        ? (va as number) - (vb as number)
        : (vb as number) - (va as number);
    });
    return rows;
  }, [activeSpeciesPool, guildFilter, search, sortCol, sortDir]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'name' ? 'asc' : 'desc');
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-1">
              Model Rate:
            </span>
            {(['gamma', 'epsilon', 'detection', 'psi_eq'] as TraitRateKey[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRate(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                  rate === r
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {RATE_LABELS[r]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={recordedOnly}
                onChange={(e) => setRecordedOnly(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                Manuscript subset: <strong>288 recorded species</strong> (hide 7 unrecorded)
              </span>
            </label>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setScale('prob')}
                className={`px-3 py-1 rounded-md font-medium ${
                  scale === 'prob' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Probability Scale
              </button>
              <button
                type="button"
                onClick={() => setScale('logit')}
                className={`px-3 py-1 rounded-md font-medium ${
                  scale === 'logit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Logit Scale
              </button>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-2.5">
          <strong>Note:</strong> 7 modeled species (e.g. <em>Ablennes hians</em>, equilibrium ψ_eq =
          91%) had zero detections in the 230 sites with Bio-ORACLE productivity data and were
          excluded from manuscript totals (288 species); their estimates reflect hierarchical priors.
        </p>
      </Card>

      {/* Guilds + Body Size plots */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card
          title={`${RATE_LABELS[rate]} by Trophic Guild`}
          subtitle="Rubin-pooled posterior guild means (95% CI) overlaid on species estimates"
        >
          <PlotlyChart
            data={guildPlotTraces.traces}
            height={360}
            layout={{
              xaxis: {
                tickvals: guildPlotTraces.guilds.map((_, i) => i),
                ticktext: guildPlotTraces.guilds,
                tickangle: -18,
                gridcolor: COLORS.grid,
              },
              yaxis: {
                title: { text: `${RATE_LABELS[rate]} (${scale === 'prob' ? 'prob.' : 'logit'})` },
                tickformat: scale === 'prob' ? '.0%' : undefined,
                gridcolor: COLORS.grid,
              },
              legend: { orientation: 'h', y: -0.28 },
              margin: { b: 86, t: 18, l: 58, r: 16 },
            }}
          />
        </Card>

        <Card
          title={`${RATE_LABELS[rate]} vs. Maximum Body Size`}
          subtitle={
            rate === 'psi_eq'
              ? 'Species equilibrium occupancy across body size (click any point to inspect)'
              : 'Rubin-pooled body-size curve (95% CI) + species points (click any point to inspect)'
          }
        >
          <PlotlyChart
            data={sizePlotTraces}
            height={360}
            layout={{
              xaxis: {
                title: { text: 'Maximum Body Size (cm, log scale)' },
                type: 'log',
                gridcolor: COLORS.grid,
              },
              yaxis: {
                title: { text: `${RATE_LABELS[rate]} (${scale === 'prob' ? 'prob.' : 'logit'})` },
                tickformat: scale === 'prob' ? '.0%' : undefined,
                gridcolor: COLORS.grid,
              },
              legend: { orientation: 'h', y: -0.28 },
              margin: { b: 86, t: 18, l: 58, r: 16 },
            }}
            onPointClick={(evt) => {
              const spId = evt.points?.[0]?.customdata;
              if (typeof spId === 'string') onInspectSpecies(spId);
            }}
          />
        </Card>
      </div>

      {/* Searchable, sortable Traits & Rates Table */}
      <Card
        title="Species Traits & Posterior Demographic Rates"
        subtitle="Click column headers to sort; click Inspect to open the full species profile"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={guildFilter}
              onChange={(e) => setGuildFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="All">All guilds</option>
              {traits.guilds.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search species or family..."
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            />
          </div>
        }
      >
        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 text-slate-500 uppercase tracking-wider">
              <tr>
                {(
                  [
                    ['name', 'Species'],
                    [null, 'Family'],
                    [null, 'Guild'],
                    ['size_cm', 'Size (cm)'],
                    ['trophic_level', 'Trophic Lvl'],
                    ['psi_eq', 'ψ_eq'],
                    ['gamma', 'γ'],
                    ['epsilon', 'ε'],
                    ['detection', 'p'],
                    [null, ''],
                  ] as [SortCol | null, string][]
                ).map(([col, label], i) => (
                  <th key={i} className="py-2.5 px-2.5 font-semibold whitespace-nowrap">
                    {col ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col)}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        {label}
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.map((sp) => (
                <tr key={sp.id} className="hover:bg-slate-50/80 text-slate-700">
                  <td className="py-2 px-2.5 font-medium italic text-slate-900 whitespace-nowrap">
                    {sp.name}
                    {!sp.has_records && (
                      <span className="ml-1.5 not-italic text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        0 det.
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 capitalize">{sp.family ?? '—'}</td>
                  <td className="py-2 px-2.5">
                    {sp.guild ? (
                      <span
                        className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium text-white"
                        style={{ backgroundColor: GUILD_COLORS[sp.guild] ?? COLORS.slate }}
                      >
                        {sp.guild}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-2 px-2.5 font-mono">{sp.size_cm ?? '—'}</td>
                  <td className="py-2 px-2.5 font-mono">{sp.trophic_level ?? '—'}</td>
                  <td className="py-2 px-2.5 font-mono">
                    {fmtPct(sp.psi_eq_med, 1)}
                    <span className="text-[10px] text-slate-400 block">
                      [{fmtPct(plogis(sp.psi_eq_logit_lo), 0)}–{fmtPct(plogis(sp.psi_eq_logit_hi), 0)}]
                    </span>
                  </td>
                  <td className="py-2 px-2.5 font-mono">{fmtPct(sp.gamma_med, 1)}</td>
                  <td className="py-2 px-2.5 font-mono">{fmtPct(sp.eps_med, 1)}</td>
                  <td className="py-2 px-2.5 font-mono">{fmtPct(sp.det_med, 1)}</td>
                  <td className="py-2 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectSpecies(sp.id)}
                      className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium"
                    >
                      Inspect <ExternalLink className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

