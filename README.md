# Brazilian Reef Fish Occupancy Dashboard

Interactive static web dashboard for exploring results from the Brazilian reef fish dynamic multispecies occupancy model (`SET2026`, 295 species across 230 reef sites, 2001–2023).

## Views & Features

1. **Overview & Map**: Study KPIs (230 sites, 39 locations, 295 modeled species, 2001–2023, 9,920 transects), interactive map with selectable spatial layers (corrected/observed richness, correction ratio, effort, primary productivity, SST), site inspector, and monitoring programs summary table.
2. **Community Diversity**: Observed vs. Detection-Corrected alpha richness over calendar time, within-site mixed-model richness trends with 95% credible intervals, 1:1 scatter, Jaccard compositional turnover on calendar elapsed years, and sampling effort trajectories with location highlighting.
3. **Species Explorer**: Filter by trophic guild, family, or record status (including the 7 species with 0 detections in the 230 sites), synchronized dual Leaflet maps (Observed / Naive vs. Model ψ), temporal trajectories (ψ, p, γ, ε), and species-level covariate effects.
4. **Drivers & Forest Plot**: Community-level hyperparameters (μ), Coast vs. Islands baseline ratios, smooth environmental gradient ribbons (50% & 95% CI) across Latitude and Primary Productivity, and a searchable/filterable 295-species forest plot.
5. **Ecological Traits**: Rubin-pooled trophic guild comparisons and body-size scaling relationships for colonization (γ), extinction (ε), detection (p), and equilibrium occupancy (ψ_eq), plus a sortable traits table.
6. **Model Diagnostics**: Stan HMC health metrics (0 divergences, 0 max treedepth hits, E-BFMI, R-hat, ESS), overlaid per-chain posterior density plots for all 20 μ parameters, global R-hat distribution, and worst-case parameter inspection tables.

## Local Development & Build

```bash
npm install
npm run dev      # local dev server
npm run build    # TypeScript check + production bundle in dist/
npm run preview  # preview production build locally
```

## Deploying to GitHub Pages

`vite.config.ts` uses `base: './'`, so the compiled `dist/` bundle works at any GitHub Pages subpath (`https://<user>.github.io/<repo>/`).

1. Push this directory to your GitHub repository (`main` branch).
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy-pages.yml` workflow builds `dist/` and deploys automatically on every push to `main`.
