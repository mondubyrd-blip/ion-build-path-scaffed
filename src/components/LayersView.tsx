import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Folder, Plus, Trash2 } from 'lucide-react';
import type {
  PlannedInput,
  ScaffoldArtifact,
  ScaffoldManifest,
} from '../types/scaffold';
import { LAYER_METADATA } from '../data/ionScaffold';
import {
  formatBytes,
  getLayerFromPath,
  getLayerIndex,
  getLayerLabel,
} from '../utils/format';
import { StatusText } from './StatusText';

interface LayersViewProps {
  manifest: ScaffoldManifest;
  plannedInputs: PlannedInput[];
  onAddPlannedInput: (layer: string, filename: string, purpose: string) => void;
  onRemovePlannedInput: (id: string) => void;
  onInspectArtifact: (artifact: ScaffoldArtifact) => void;
}

export function LayersView({
  manifest,
  plannedInputs,
  onAddPlannedInput,
  onRemovePlannedInput,
  onInspectArtifact,
}: LayersViewProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const id of manifest.prime_layer_order) {
      initial[id] = id === '01_identity_core' || id === '07_external_modules_pending_ingestion';
    }
    return initial;
  });
  const [addingLayer, setAddingLayer] = useState<string | null>(null);
  const [newFilename, setNewFilename] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [showRelativePaths, setShowRelativePaths] = useState(true);

  const grouped = useMemo(() => {
    const map: Record<string, ScaffoldArtifact[]> = {};
    for (const layerId of manifest.prime_layer_order) {
      map[layerId] = [];
    }
    for (const artifact of manifest.artifacts) {
      const layer = getLayerFromPath(artifact.target_path);
      if (!map[layer]) map[layer] = [];
      map[layer].push(artifact);
    }
    return map;
  }, [manifest]);

  const totalBytes = useMemo(
    () => manifest.artifacts.reduce((sum, a) => sum + a.size_bytes, 0),
    [manifest]
  );

  const toggleLayer = (layerId: string) => {
    setExpanded((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    for (const id of manifest.prime_layer_order) next[id] = true;
    setExpanded(next);
  };

  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    for (const id of manifest.prime_layer_order) next[id] = false;
    setExpanded(next);
  };

  const submitPlanned = (e: React.FormEvent, layerId: string) => {
    e.preventDefault();
    const fname = newFilename.trim();
    const purpose = newPurpose.trim();
    if (!fname) return;
    onAddPlannedInput(layerId, fname, purpose || 'Planned target-machine input');
    setNewFilename('');
    setNewPurpose('');
    setAddingLayer(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Architecture Stack · {manifest.prime_layer_order.length} Ordered Placement Layers
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Prime Layer Tree
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Exact directory sequence from governing identity contracts through runtime outputs,
            validation gates, reports, and missing inputs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRelativePaths((v) => !v)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {showRelativePaths ? 'Hide Subfolders' : 'Show Subfolders'}
          </button>
          <button
            type="button"
            onClick={expandAll}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Layer Stack */}
      <div className="space-y-2.5">
        {manifest.prime_layer_order.map((layerId) => {
          const items = grouped[layerId] ?? [];
          const planned = plannedInputs.filter((p) => p.layer === layerId);
          const layerBytes = items.reduce((sum, a) => sum + a.size_bytes, 0);
          const sharePct = totalBytes > 0 ? (layerBytes / totalBytes) * 100 : 0;
          const isOpen = !!expanded[layerId];
          const meta = LAYER_METADATA[layerId];
          const isReservedEmpty = items.length === 0;

          return (
            <section
              key={layerId}
              className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                onClick={() => toggleLayer(layerId)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="text-slate-400 dark:text-slate-500">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                        {getLayerIndex(layerId)}
                      </span>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {getLayerLabel(layerId)}
                      </h2>
                      <span className="font-mono text-[11px] text-slate-400 truncate dark:text-slate-500">
                        {layerId}/
                      </span>
                    </div>
                    {meta?.description && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {meta.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden text-right sm:block">
                    <p className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {items.length} {items.length === 1 ? 'file' : 'files'}
                      {planned.length > 0 && ` (+${planned.length} planned)`}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {isReservedEmpty
                        ? 'Reserved empty'
                        : `${formatBytes(layerBytes)} · ${sharePct < 0.1 && layerBytes > 0 ? '<0.1' : sharePct.toFixed(1)}%`}
                    </p>
                  </div>
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 dark:border-slate-800">
                  {items.length > 0 && (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {items.map((artifact) => {
                        const rel = artifact.target_path.replace(`${layerId}/`, '');
                        const folderPart = rel.includes('/')
                          ? rel.slice(0, rel.lastIndexOf('/'))
                          : '';

                        return (
                          <li key={artifact.target_path}>
                            <button
                              type="button"
                              onClick={() => onInspectArtifact(artifact)}
                              className="flex w-full items-start justify-between gap-4 px-5 py-2.5 pl-11 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/40"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                                    {artifact.source_file}
                                  </span>
                                  {showRelativePaths && folderPart && (
                                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                      <Folder className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      <span>{folderPart}</span>
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                  {artifact.purpose}
                                </p>
                              </div>
                              <div className="flex items-center gap-4 shrink-0">
                                <StatusText status={artifact.status} />
                                <span className="w-16 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                                  {formatBytes(artifact.size_bytes)}
                                </span>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {/* Planned inputs logged locally */}
                  {planned.length > 0 && (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 pl-11 dark:border-slate-800 dark:bg-slate-800/30">
                      <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Planned Entries (Local Only)
                      </p>
                      <ul className="space-y-1.5">
                        {planned.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                {entry.filename}
                              </span>
                              <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {entry.purpose}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemovePlannedInput(entry.id)}
                              aria-label={`Remove planned entry ${entry.filename}`}
                              className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-red-600 dark:hover:bg-slate-700 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Empty reserved slot action */}
                  {isReservedEmpty && (
                    <div className="px-5 py-4 pl-11">
                      {addingLayer === layerId ? (
                        <form
                          onSubmit={(e) => submitPlanned(e, layerId)}
                          className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
                        >
                          <div className="flex-1 space-y-1">
                            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              Planned filename
                            </label>
                            <input
                              type="text"
                              value={newFilename}
                              onChange={(e) => setNewFilename(e.target.value)}
                              placeholder="e.g. runtime_gate_report.json"
                              required
                              className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                          </div>
                          <div className="flex-1 space-y-1">
                            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              Purpose
                            </label>
                            <input
                              type="text"
                              value={newPurpose}
                              onChange={(e) => setNewPurpose(e.target.value)}
                              placeholder="Short placement note"
                              className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAddingLayer(null);
                                setNewFilename('');
                                setNewPurpose('');
                              }}
                              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No artifacts are currently placed in this layer.
                          </p>
                          <button
                            type="button"
                            onClick={() => setAddingLayer(layerId)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Log Planned Input</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
