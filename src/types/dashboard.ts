export type Environment = 'Coast' | 'Islands';

export interface StatCI {
  med: number;
  q2_5: number;
  q97_5: number;
}

export interface OverviewKPIs {
  n_sites: number;
  n_locations: number;
  n_species_modeled: number;
  n_species_recorded: number;
  n_species_unrecorded: number;
  n_years: number;
  year_min: number;
  year_max: number;
  n_site_years: number;
  total_transects: number;
  n_coast_sites: number;
  n_islands_sites: number;
  obs_over_est: StatCI;
  corr_over_obs: StatCI;
  richness_trend: StatCI;
  jaccard_slope: StatCI;
}

export interface SiteRecord {
  site_idx: number;
  site: string;
  location: string;
  environment: Environment;
  lat: number;
  lon: number;
  sst: number;
  pp: number;
  gravity: number | null;
  dist_coast_km: number | null;
  n_years_sampled: number;
  first_year: number;
  last_year: number;
  total_transects: number;
  mean_effort: number;
  mean_S_obs: number;
  mean_S_corr: number;
  mean_S_q2_5: number;
  mean_S_q97_5: number;
  richness_ratio: number;
}

export interface ProgramRecord {
  source: string;
  locations: number;
  sites: number;
  transects: number;
  species: number;
  start_year: number;
  end_year: number;
  lat_north: number;
  lat_south: number;
  environment: string;
}

export interface OverviewData {
  kpis: OverviewKPIs;
  years: number[];
  locations: string[];
  sites: SiteRecord[];
  programs: ProgramRecord[];
}

export interface SiteYearRecord {
  site_idx: number;
  site: string;
  location: string;
  environment: Environment;
  year: number;
  n: number;
  S_obs: number;
  S_corr: number;
  S_q2_5: number;
  S_q97_5: number;
}

export interface RichnessTrendPoint {
  type: 'Observed' | 'Detection-corrected';
  environment: 'All' | Environment;
  elapsed: number;
  med: number;
  lo: number;
  hi: number;
  slope: number;
  slope_lo: number;
  slope_hi: number;
}

export interface JaccardPairRecord {
  site_idx: number;
  site: string;
  location: string;
  environment: Environment;
  year: number;
  n: number;
  S_obs: number;
  elapsed: number;
  sim_obs: number;
  sim_corr: number;
  sim_q2_5: number;
  sim_q97_5: number;
}

export interface JaccardElapsedSummary {
  environment: 'All' | Environment;
  elapsed: number;
  n_pairs: number;
  n_sites: number;
  sim_obs: number;
  sim_corr: number;
  q2_5: number;
  q97_5: number;
}

export interface SummaryMetricRow {
  metric: string;
  med_filter: number;
  q2_5_filter: number;
  q97_5_filter: number;
  med_smooth: number;
  q2_5_smooth: number;
  q97_5_smooth: number;
}

export interface CommunityData {
  site_years: SiteYearRecord[];
  richness_trends: RichnessTrendPoint[];
  jaccard_pairs: JaccardPairRecord[];
  jaccard_by_elapsed: JaccardElapsedSummary[];
  summary_metrics: SummaryMetricRow[];
}

export type ProcessKey = 'psi' | 'g' | 'e' | 'p';

export interface CommunityCoefRow {
  process: ProcessKey;
  covariate: string;
  med: number;
  q2_5: number;
  q97_5: number;
  p_pos: number;
}

export interface IslandCoastRow {
  process: 'psi' | 'g' | 'e';
  quantity: string;
  med: number;
  q2_5: number;
  q97_5: number;
}

export interface GradientPoint {
  x: number;
  med: number;
  q25: number;
  q75: number;
  q2_5: number;
  q97_5: number;
}

export interface EnvGradients {
  Coast: GradientPoint[];
  Islands: GradientPoint[];
}

export interface DriversData {
  community_coefs: CommunityCoefRow[];
  island_vs_coast: IslandCoastRow[];
  gradients: Record<'psi' | 'g' | 'e', { lat: EnvGradients; pp: EnvGradients }>;
  species_coefs: {
    species: string;
    process: ProcessKey;
    covariate: string;
    med: number;
    q2_5: number;
    q97_5: number;
    p_pos: number;
    sig: boolean;
  }[];
}

export interface SpeciesSummaryMeta {
  id: string;
  idx: number;
  name: string;
  family: string | null;
  diet: string | null;
  guild: string | null;
  size_cm: number | null;
  size_class: string | null;
  trophic_level: number | null;
  n_site_years_detected: number;
  total_transects_detected: number;
  has_records: boolean;
  gamma_logit_med: number;
  gamma_logit_lo: number;
  gamma_logit_hi: number;
  gamma_med: number;
  eps_logit_med: number;
  eps_logit_lo: number;
  eps_logit_hi: number;
  eps_med: number;
  psi_eq_logit_med: number;
  psi_eq_logit_lo: number;
  psi_eq_logit_hi: number;
  psi_eq_med: number;
  det_logit_med: number;
  det_logit_lo: number;
  det_logit_hi: number;
  det_med: number;
}

export type TraitRateKey = 'gamma' | 'epsilon' | 'detection' | 'psi_eq';

export interface GuildMeanRow {
  rate: TraitRateKey;
  guild: string;
  logit_est: number;
  logit_lo: number;
  logit_hi: number;
  prob_est: number;
  prob_lo: number;
  prob_hi: number;
  p_value: number;
}

export interface SizeCurvePoint {
  rate: 'gamma' | 'epsilon' | 'detection';
  log10_cm: number;
  size_cm: number;
  logit_est: number;
  logit_lo: number;
  logit_hi: number;
  prob_est: number;
  prob_lo: number;
  prob_hi: number;
}

export interface TraitsData {
  species: SpeciesSummaryMeta[];
  guilds: string[];
  families: string[];
  guild_means: GuildMeanRow[];
  size_curves: SizeCurvePoint[];
}

export interface ChainDensityEntry {
  variable: string;
  label: string;
  process: string;
  covariate: string;
  median: number;
  q2_5: number;
  q97_5: number;
  rhat: number | null;
  ess_bulk: number | null;
  x: number[];
  chains: number[][];
}

export interface DiagnosticsData {
  summary: {
    total_params: number;
    n_mu: number;
    n_beta: number;
    n_sigma: number;
    n_z: number;
    chains: number;
    iter_sampling: number;
    total_draws: number;
    rhat_excellent: number;
    rhat_good: number;
    rhat_acceptable: number;
    rhat_bad: number;
    rhat_max: number;
    rhat_median: number;
    ess_bulk_min: number;
    ess_bulk_median: number;
    ess_tail_min: number;
    ess_tail_median: number;
    n_ess_below_400: number;
    divergences: number;
    treedepth_saturated: number;
    ebfmi_by_chain: number[];
    ebfmi_min: number;
  };
  community_params: {
    variable: string;
    process: string;
    covariate: string;
    label: string;
    median: number;
    mean: number;
    sd: number;
    q2_5: number;
    q97_5: number;
    rhat: number;
    ess_bulk: number;
    ess_tail: number;
  }[];
  worst_rhat: {
    variable: string;
    type: string;
    rhat: number;
    ess_bulk: number;
    ess_tail: number;
  }[];
  worst_ess: {
    variable: string;
    type: string;
    ess_bulk: number;
    ess_tail: number;
    rhat: number;
  }[];
  rhat_hist: {
    mids: number[];
    counts: number[];
    total_valid: number;
  };
  chain_densities: Record<string, ChainDensityEntry>;
}

// site_summary tuple: [site_idx, n_years_sampled, n_years_detected, obs_det_rate, mean_psi_naive, mean_psi, mean_g, mean_e]
export type SpeciesSiteSummaryTuple = [number, number, number, number, number, number, number, number];

// series tuple: [site_idx, year, k_obs, n, psi, psi_naive, g, e, p]
export type SpeciesSeriesTuple = [number, number, number, number, number, number, number, number, number];

export interface SpeciesDetailData {
  id: string;
  name: string;
  site_summary: SpeciesSiteSummaryTuple[];
  env_trends: {
    environment: Environment;
    year: number;
    n_sites: number;
    psi: number;
    g: number;
    e: number;
    p: number;
  }[];
  series: SpeciesSeriesTuple[];
}
