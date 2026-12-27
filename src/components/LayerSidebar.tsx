import { Moon, RotateCcw, Sun } from 'lucide-react';
import type { AppView } from '../types/scaffold';
import { getLayerIndex, getLayerLabel } from '../utils/format';

interface LayerSidebarProps {
  primeLayerOrder: string[];
  layerCounts: Record<string, number>;
  selectedLayer: string;
  onSelectLayer: (layerId: string) => void;
  totalArtifacts: number;
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  theme: 'light' | 'dark';
  onToggleTheme: (next: 'light' | 'dark') => void;
  hasLocalEdits: boolean;
  onResetLocalEdits: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MOBILE_NAV: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'artifacts', label: 'Artifacts' },
  { id: 'layers', label: 'Layers' },
  { id: 'governance', label: 'Governance' },
  { id: 'validation', label: 'Validation' },
];

export function LayerSidebar({
  primeLayerOrder,
  layerCounts,
  selectedLayer,
  onSelectLayer,
  totalArtifacts,
  activeView,
  onSelectView,
  theme,
  onToggleTheme,
  hasLocalEdits,
  onResetLocalEdits,
  mobileOpen,
  onCloseMobile,
}: LayerSidebarProps) {
  const sidebarBody = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Mobile-only primary view links */}
      <div className="border-b border-slate-200 px-3 py-3 md:hidden dark:border-slate-800">
        <p className="px-2 pb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          Workspace Views
        </p>
        <div className="grid grid-cols-2 gap-1">
          {MOBILE_NAV.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable layer order rail */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="flex items-center justify-between px-2 pb-2">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Prime Layer Order
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
            {primeLayerOrder.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectLayer('all');
            onCloseMobile();
          }}
          className={`mb-1 flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
            selectedLayer === 'all' && activeView === 'artifacts'
              ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
              : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
          }`}
        >
          <span className="truncate">All Layers</span>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {totalArtifacts}
          </span>
        </button>

        <div className="mt-1 space-y-0.5">
          {primeLayerOrder.map((layerId) => {
            const count = layerCounts[layerId] ?? 0;
            const isActive = selectedLayer === layerId && activeView === 'artifacts';
            const isEmpty = count === 0;
            return (
              <button
                key={layerId}
                type="button"
                onClick={() => {
                  onSelectLayer(layerId);
                  onCloseMobile();
                }}
                title={layerId}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                    : isEmpty
                      ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800/60 dark:hover:text-slate-300'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                    {getLayerIndex(layerId)}
                  </span>
                  <span className="truncate">{getLayerLabel(layerId)}</span>
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    count === 0
                      ? 'text-slate-300 dark:text-slate-600'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar Footer: Theme switcher + Reset local edits */}
      <div className="border-t border-slate-200 px-3 py-3 space-y-2.5 dark:border-slate-800">
        {hasLocalEdits && (
          <button
            type="button"
            onClick={onResetLocalEdits}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Local Reviews</span>
          </button>
        )}

        <div
          role="group"
          aria-label="Color theme"
          className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Dark</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] dark:border-slate-800">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="absolute top-14 bottom-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 shadow-lg dark:border-slate-800">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
