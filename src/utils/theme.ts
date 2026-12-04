import type { Layout, Config } from 'plotly.js-cartesian-dist-min';

export const COLORS = {
  coast: '#0d9488',       // Teal 600
  coastSoft: 'rgba(13, 148, 136, 0.16)',
  islands: '#7c3aed',     // Violet 600
  islandsSoft: 'rgba(124, 58, 237, 0.16)',
  coral: '#e11d48',       // Rose 600
  amber: '#f59e0b',       // Amber 500
  amberSoft: 'rgba(245, 158, 11, 0.18)',
  blue: '#2563eb',
  slate: '#64748b',
  slateLight: '#cbd5e1',
  text: '#0f172a',
  muted: '#64748b',
  panel: '#f8fafc',
  grid: '#e2e8f0',
};

export const GUILD_COLORS: Record<string, string> = {
  'Mobile invertivore': '#0d9488',
  'Piscivore': '#e11d48',
  'Herbivore-detritivore': '#16a34a',
  'Omnivore': '#f59e0b',
  'Planktivore': '#2563eb',
  'Sessile invertivore': '#7c3aed',
};

export const CHAIN_COLORS = ['#0d9488', '#7c3aed', '#e11d48', '#f59e0b'];

export const BASE_PLOTLY_LAYOUT: Partial<Layout> = {
  paper_bgcolor: '#ffffff',
  plot_bgcolor: '#f8fafc',
  font: {
    family: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    size: 12,
    color: COLORS.text,
  },
  margin: { l: 56, r: 20, t: 36, b: 46 },
  hoverlabel: {
    bgcolor: '#ffffff',
    bordercolor: '#cbd5e1',
    font: { size: 12, color: COLORS.text },
  },
  legend: {
    bgcolor: 'rgba(255,255,255,0.85)',
    bordercolor: '#e2e8f0',
    borderwidth: 1,
    font: { size: 11 },
  },
};

export const BASE_PLOTLY_CONFIG: Partial<Config> = {
  responsive: true,
  displaylogo: false,
  modeBarButtonsToRemove: [
    'select2d',
    'lasso2d',
    'autoScale2d',
    'hoverClosestCartesian',
    'hoverCompareCartesian',
    'toggleSpikelines',
  ],
};

export function plogis(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function fmtPct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits)}%`;
}

export function fmtNum(x: number, digits = 2): string {
  return x.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatCovariateLabel(cov: string): string {
  const map: Record<string, string> = {
    '(Intercept)': 'Intercept',
    environmentIslands: 'Environment (Islands vs. Coast)',
    lat_linear: 'Latitude (linear)',
    lat_quad: 'Latitude² (quadratic)',
    'pp.std': 'Primary Productivity (std)',
    year: 'Year (linear)',
    year2: 'Year² (quadratic)',
  };
  return map[cov] ?? cov;
}

export function formatProcessLabel(proc: string): string {
  const map: Record<string, string> = {
    psi: 'Initial Occupancy (ψ₀)',
    g: 'Colonization (γ)',
    e: 'Local Extinction (ε)',
    p: 'Detection (p)',
  };
  return map[proc] ?? proc;
}

export function formatProcessShortLabel(proc: string): string {
  const map: Record<string, string> = {
    psi: 'Initial occupancy',
    g: 'Colonization',
    e: 'Local extinction',
    p: 'Detection',
  };
  return map[proc] ?? proc;
}

