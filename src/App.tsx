import { useEffect, useState } from 'react';
import type {
  CommunityData,
  DiagnosticsData,
  DriversData,
  OverviewData,
  TraitsData,
} from './types/dashboard';
import { useJsonData } from './utils/dataLoader';
import { ErrorState, LoadingState } from './components/LoadingState';
import { OverviewTab } from './tabs/OverviewTab';
import { CommunityTab } from './tabs/CommunityTab';
import { SpeciesExplorerTab } from './tabs/SpeciesExplorerTab';
import { DriversTab } from './tabs/DriversTab';
import { TraitsTab } from './tabs/TraitsTab';
import { DiagnosticsTab } from './tabs/DiagnosticsTab';

export type TabKey = 'overview' | 'community' | 'species' | 'drivers' | 'traits' | 'diagnostics';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview & Map' },
  { key: 'community', label: 'Community Diversity' },
  { key: 'species', label: 'Species Explorer' },
  { key: 'drivers', label: 'Drivers & Forest Plot' },
  { key: 'traits', label: 'Ecological Traits' },
  { key: 'diagnostics', label: 'Model Diagnostics' },
];

function parseHash(): { tab: TabKey; speciesId?: string } {
  const raw = window.location.hash.replace(/^#/, '');
  const [tabPart, queryPart] = raw.split('?');
  const valid = TABS.some((t) => t.key === tabPart);
  const tab: TabKey = valid ? (tabPart as TabKey) : 'overview';
  const params = new URLSearchParams(queryPart ?? '');
  const sp = params.get('sp') ?? undefined;
  return { tab, speciesId: sp };
}

export function App() {
  const initial = parseHash();
  const [activeTab, setActiveTab] = useState<TabKey>(initial.tab);
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(
    initial.speciesId ?? 'sp_002', // Abudefduf saxatilis default
  );

  // Sync URL hash for shareable links
  useEffect(() => {
    const hash =
      activeTab === 'species'
        ? `#species?sp=${encodeURIComponent(selectedSpeciesId)}`
        : `#${activeTab}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [activeTab, selectedSpeciesId]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHash();
      setActiveTab(parsed.tab);
      if (parsed.speciesId) setSelectedSpeciesId(parsed.speciesId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const overview = useJsonData<OverviewData>('data/overview.json');
  const community = useJsonData<CommunityData>('data/community.json');
  const drivers = useJsonData<DriversData>('data/drivers.json');
  const traits = useJsonData<TraitsData>('data/traits.json');
  const diagnostics = useJsonData<DiagnosticsData>('data/diagnostics.json');

  const handleSelectTab = (tab: TabKey) => {
    setActiveTab(tab);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleInspectSpecies = (speciesId: string) => {
    setSelectedSpeciesId(speciesId);
    handleSelectTab('species');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header & Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                Brazilian Reef Fish Occupancy Dashboard
              </h1>
              <p className="text-xs text-slate-500">
                Dynamic Multispecies Occupancy Model · Stan SET2026 · 295 spp. · 230 sites · 2001–2023
              </p>
            </div>

            <div className="hidden md:flex items-center gap-2 text-[11px] font-medium text-slate-600">
              <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                4 chains × 4,000 draws
              </span>
              <span className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-800 border border-violet-200">
                v3 Post-processing (95% CI)
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 overflow-x-auto pb-1.5" aria-label="Tabs">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSelectTab(tab.key)}
                  className={`relative inline-flex items-center px-3.5 py-2 rounded-lg text-xs sm:text-sm whitespace-nowrap transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    active
                      ? 'bg-teal-50 text-teal-800 font-semibold shadow-2xs ring-1 ring-teal-200/80'
                      : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full bg-teal-600"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeTab === 'overview' && (
          <>
            {overview.loading && <LoadingState />}
            {overview.error && <ErrorState message={overview.error} />}
            {overview.data && <OverviewTab data={overview.data} />}
          </>
        )}

        {activeTab === 'community' && (
          <>
            {(community.loading || overview.loading) && <LoadingState />}
            {(community.error || overview.error) && (
              <ErrorState message={community.error || overview.error || 'Error'} />
            )}
            {community.data && overview.data && (
              <CommunityTab community={community.data} overview={overview.data} />
            )}
          </>
        )}

        {activeTab === 'species' && (
          <>
            {(traits.loading || overview.loading || drivers.loading) && <LoadingState />}
            {(traits.error || overview.error || drivers.error) && (
              <ErrorState message={traits.error || overview.error || drivers.error || 'Error'} />
            )}
            {traits.data && overview.data && drivers.data && (
              <SpeciesExplorerTab
                traits={traits.data}
                overview={overview.data}
                drivers={drivers.data}
                selectedSpeciesId={selectedSpeciesId}
                onSelectSpecies={setSelectedSpeciesId}
              />
            )}
          </>
        )}

        {activeTab === 'drivers' && (
          <>
            {(drivers.loading || traits.loading) && <LoadingState />}
            {(drivers.error || traits.error) && (
              <ErrorState message={drivers.error || traits.error || 'Error'} />
            )}
            {drivers.data && traits.data && (
              <DriversTab
                drivers={drivers.data}
                traits={traits.data}
                onInspectSpecies={handleInspectSpecies}
              />
            )}
          </>
        )}

        {activeTab === 'traits' && (
          <>
            {traits.loading && <LoadingState />}
            {traits.error && <ErrorState message={traits.error} />}
            {traits.data && (
              <TraitsTab traits={traits.data} onInspectSpecies={handleInspectSpecies} />
            )}
          </>
        )}

        {activeTab === 'diagnostics' && (
          <>
            {diagnostics.loading && <LoadingState />}
            {diagnostics.error && <ErrorState message={diagnostics.error} />}
            {diagnostics.data && (
              <DiagnosticsTab
                diagnostics={diagnostics.data}
                onOpenDrivers={() => handleSelectTab('drivers')}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 px-4 text-center text-xs text-slate-500">
        Brazilian Reef Fish Dynamic Occupancy Project · Model{' '}
        <code className="text-slate-700 font-mono">modelo_stan_oficial_SET2026</code> · Static
        client-side dashboard ready for GitHub Pages
      </footer>
    </div>
  );
}

export default App;

