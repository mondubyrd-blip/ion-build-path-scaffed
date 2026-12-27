import { useEffect, useMemo, useState } from 'react';
import { ION_PRIME_MANIFEST } from './data/ionScaffold';
import type {
  AppView,
  ArtifactReview,
  ArtifactStatus,
  CprDomain,
  CprResolutionState,
  PersistedWorkspaceState,
  RuleCheckState,
  ScaffoldArtifact,
  ScaffoldManifest,
} from './types/scaffold';
import {
  downloadTextFile,
  exportAugmentedManifest,
  getArtifactKey,
  getLayerFromPath,
} from './utils/format';
import { TopBar } from './components/TopBar';
import { LayerSidebar } from './components/LayerSidebar';
import { OverviewView } from './components/OverviewView';
import { ArtifactsView } from './components/ArtifactsView';
import { LayersView } from './components/LayersView';
import { GovernanceView } from './components/GovernanceView';
import { ValidationView } from './components/ValidationView';
import { ArtifactDetailDrawer } from './components/ArtifactDetailDrawer';

const WORKSPACE_STORAGE_KEY = 'ion_prime_scaffold_workspace_v1';
const CUSTOM_MANIFEST_KEY = 'ion_prime_scaffold_custom_manifest_v1';

const DEFAULT_CPR_RESOLUTIONS: Record<CprDomain, CprResolutionState> = {
  identity: { status: 'pending', note: '' },
  body: { status: 'pending', note: '' },
  runtime: { status: 'pending', note: '' },
  license: { status: 'pending', note: '' },
  security: { status: 'pending', note: '' },
  validation: { status: 'pending', note: '' },
};

const DEFAULT_WORKSPACE: PersistedWorkspaceState = {
  reviews: {},
  ruleChecks: {},
  cprResolutions: DEFAULT_CPR_RESOLUTIONS,
  plannedInputs: [],
  theme: 'light',
};

function loadWorkspace(): PersistedWorkspaceState {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
    return {
      reviews: parsed.reviews ?? {},
      ruleChecks: parsed.ruleChecks ?? {},
      cprResolutions: {
        ...DEFAULT_CPR_RESOLUTIONS,
        ...(parsed.cprResolutions ?? {}),
      },
      plannedInputs: Array.isArray(parsed.plannedInputs) ? parsed.plannedInputs : [],
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

function loadCustomManifest(): ScaffoldManifest | null {
  try {
    const raw = localStorage.getItem(CUSTOM_MANIFEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScaffoldManifest;
    if (Array.isArray(parsed?.artifacts) && Array.isArray(parsed?.prime_layer_order)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [workspace, setWorkspace] = useState<PersistedWorkspaceState>(loadWorkspace);
  const [customManifest, setCustomManifest] = useState<ScaffoldManifest | null>(loadCustomManifest);
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedLayer, setSelectedLayer] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<ArtifactStatus | 'all'>('all');
  const [inspectedArtifact, setInspectedArtifact] = useState<ScaffoldArtifact | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const manifest = customManifest ?? ION_PRIME_MANIFEST;

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.theme]);

  // Persist workspace state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Storage quota or privacy mode fallback
    }
  }, [workspace]);

  const layerCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const id of manifest.prime_layer_order) {
      counts[id] = 0;
    }
    for (const artifact of manifest.artifacts) {
      const layer = getLayerFromPath(artifact.target_path);
      counts[layer] = (counts[layer] ?? 0) + 1;
    }
    return counts;
  }, [manifest]);

  const hasLocalEdits = useMemo(() => {
    const hasReviews = Object.keys(workspace.reviews).length > 0;
    const hasRules = Object.values(workspace.ruleChecks).some(
      (r) => r.acknowledged || r.note.trim().length > 0
    );
    const hasCpr = Object.values(workspace.cprResolutions).some(
      (c) => c.status !== 'pending' || c.note.trim().length > 0
    );
    const hasPlanned = workspace.plannedInputs.length > 0;
    return hasReviews || hasRules || hasCpr || hasPlanned;
  }, [workspace]);

  const handleSelectLayerFromSidebar = (layerId: string) => {
    setSelectedLayer(layerId);
    setActiveView('artifacts');
  };

  const handleSaveReview = (artifactKey: string, next: ArtifactReview) => {
    setWorkspace((prev) => ({
      ...prev,
      reviews: {
        ...prev.reviews,
        [artifactKey]: next,
      },
    }));
  };

  const handleUpdateRuleCheck = (index: number, next: Partial<RuleCheckState>) => {
    setWorkspace((prev) => {
      const current = prev.ruleChecks[index] ?? { acknowledged: false, note: '' };
      return {
        ...prev,
        ruleChecks: {
          ...prev.ruleChecks,
          [index]: { ...current, ...next },
        },
      };
    });
  };

  const handleUpdateCprResolution = (
    domain: CprDomain,
    next: Partial<CprResolutionState>
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      cprResolutions: {
        ...prev.cprResolutions,
        [domain]: {
          ...prev.cprResolutions[domain],
          ...next,
        },
      },
    }));
  };

  const handleAddPlannedInput = (layer: string, filename: string, purpose: string) => {
    setWorkspace((prev) => ({
      ...prev,
      plannedInputs: [
        ...prev.plannedInputs,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          layer,
          filename,
          purpose,
          addedAt: new Date().toISOString(),
        },
      ],
    }));
  };

  const handleRemovePlannedInput = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      plannedInputs: prev.plannedInputs.filter((p) => p.id !== id),
    }));
  };

  const handleResetLocalEdits = () => {
    setWorkspace((prev) => ({
      ...DEFAULT_WORKSPACE,
      theme: prev.theme,
    }));
  };

  const handleExportJson = () => {
    const content = exportAugmentedManifest(manifest, workspace);
    downloadTextFile(content, 'ion_prime_scaffold_manifest_reviewed.json');
  };

  const handleImportManifest = (next: ScaffoldManifest) => {
    setCustomManifest(next);
    setSelectedLayer('all');
    setStatusFilter('all');
    setInspectedArtifact(null);
    try {
      localStorage.setItem(CUSTOM_MANIFEST_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleResetManifest = () => {
    setCustomManifest(null);
    setSelectedLayer('all');
    setStatusFilter('all');
    setInspectedArtifact(null);
    try {
      localStorage.removeItem(CUSTOM_MANIFEST_KEY);
    } catch {
      // Ignore storage error
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onExportJson={handleExportJson}
        mobileSidebarOpen={mobileSidebarOpen}
        onToggleMobileSidebar={() => setMobileSidebarOpen((v) => !v)}
      />

      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <LayerSidebar
          primeLayerOrder={manifest.prime_layer_order}
          layerCounts={layerCounts}
          selectedLayer={selectedLayer}
          onSelectLayer={handleSelectLayerFromSidebar}
          totalArtifacts={manifest.artifacts.length}
          activeView={activeView}
          onSelectView={setActiveView}
          theme={workspace.theme}
          onToggleTheme={(theme) => setWorkspace((prev) => ({ ...prev, theme }))}
          hasLocalEdits={hasLocalEdits}
          onResetLocalEdits={handleResetLocalEdits}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1200px]">
            {activeView === 'overview' && (
              <OverviewView
                manifest={manifest}
                reviews={workspace.reviews}
                onNavigateView={setActiveView}
                onSelectLayer={setSelectedLayer}
                onFilterStatus={setStatusFilter}
                onInspectArtifact={setInspectedArtifact}
              />
            )}

            {activeView === 'artifacts' && (
              <ArtifactsView
                artifacts={manifest.artifacts}
                reviews={workspace.reviews}
                selectedLayer={selectedLayer}
                onClearLayer={() => setSelectedLayer('all')}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onInspectArtifact={setInspectedArtifact}
                activeArtifactKey={inspectedArtifact ? getArtifactKey(inspectedArtifact) : null}
              />
            )}

            {activeView === 'layers' && (
              <LayersView
                manifest={manifest}
                plannedInputs={workspace.plannedInputs}
                onAddPlannedInput={handleAddPlannedInput}
                onRemovePlannedInput={handleRemovePlannedInput}
                onInspectArtifact={setInspectedArtifact}
              />
            )}

            {activeView === 'governance' && (
              <GovernanceView
                manifest={manifest}
                reviews={workspace.reviews}
                ruleChecks={workspace.ruleChecks}
                cprResolutions={workspace.cprResolutions}
                onUpdateRuleCheck={handleUpdateRuleCheck}
                onUpdateCprResolution={handleUpdateCprResolution}
                onInspectArtifact={setInspectedArtifact}
              />
            )}

            {activeView === 'validation' && (
              <ValidationView
                manifest={manifest}
                onInspectArtifact={setInspectedArtifact}
                onImportManifest={handleImportManifest}
                onResetManifest={handleResetManifest}
                isCustomManifest={customManifest !== null}
              />
            )}
          </div>
        </main>
      </div>

      <ArtifactDetailDrawer
        artifact={inspectedArtifact}
        allArtifacts={manifest.artifacts}
        review={inspectedArtifact ? workspace.reviews[getArtifactKey(inspectedArtifact)] : undefined}
        onSaveReview={handleSaveReview}
        onSelectArtifact={setInspectedArtifact}
        onClose={() => setInspectedArtifact(null)}
      />
    </div>
  );
}
