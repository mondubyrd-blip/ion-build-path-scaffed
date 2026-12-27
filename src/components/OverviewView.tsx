import { useMemo, useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import type {
  AppView,
  ArtifactReview,
  ArtifactStatus,
  ScaffoldArtifact,
  ScaffoldManifest,
} from '../types/scaffold';
import {
  formatBytes,
  formatShortDate,
  getArtifactKey,
  getLayerFromPath,
  getLayerIndex,
  getLayerLabel,
} from '../utils/format';
import { LAYER_METADATA } from '../data/ionScaffold';
import { StatusText } from './StatusText';

interface OverviewViewProps {
  manifest: ScaffoldManifest;
  reviews: Record<string, ArtifactReview>;
  onNavigateView: (view: AppView) => void;
  onSelectLayer: (layerId: string) => void;
  onFilterStatus: (status: ArtifactStatus | 'all') => void;
  onInspectArtifact: (artifact: ScaffoldArtifact) => void;
}

export function OverviewView({
  manifest,
  reviews,
  onNavigateView,
  onSelectLayer,
  onFilterStatus,
  onInspectArtifact,
}: OverviewViewProps) {
  const [chartMetric, setChartMetric] = useState<'count' | 'bytes'>('count');

  const stats = useMemo(() => {
    const total = manifest.artifacts.length;
    const totalBytes = manifest.artifacts.reduce((sum, a) => sum + a.size_bytes, 0);
    const byStatus: Record<ArtifactStatus, number> = {
      required: 0,
      supporting: 0,
      pending_ingestion: 0,
      reference_only: 0,
    };
    const byLayer: Record<string, { count: number; bytes: number }> = {};
    for (const layer of manifest.prime_layer_order) {
      byLayer[layer] = { count: 0, bytes: 0 };
    }
    for (const artifact of manifest.artifacts) {
      byStatus[artifact.status] += 1;
      const layer = getLayerFromPath(artifact.target_path);
      if (!byLayer[layer]) {
        byLayer[layer] = { count: 0, bytes: 0 };
      }
      byLayer[layer].count += 1;
      byLayer[layer].bytes += artifact.size_bytes;
    }
    const populatedLayers = manifest.prime_layer_order.filter(
      (id) => (byLayer[id]?.count ?? 0) > 0
    ).length;
    const reviewedCount = manifest.artifacts.filter((a) => {
      const rev = reviews[getArtifactKey(a)];
      return rev && rev.decision !== 'unreviewed';
    }).length;
    const emptyLayers = manifest.prime_layer_order.filter(
      (id) => (byLayer[id]?.count ?? 0) === 0
    );
    const pendingArtifacts = manifest.artifacts.filter(
      (a) => a.status === 'pending_ingestion'
    );
    const maxCount = Math.max(
      1,
      ...manifest.prime_layer_order.map((id) => byLayer[id]?.count ?? 0)
    );
    const maxBytes = Math.max(
      1,
      ...manifest.prime_layer_order.map((id) => byLayer[id]?.bytes ?? 0)
    );

    return {
      total,
      totalBytes,
      byStatus,
      byLayer,
      populatedLayers,
      reviewedCount,
      emptyLayers,
      pendingArtifacts,
      maxCount,
      maxBytes,
    };
  }, [manifest, reviews]);

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <section className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-slate-800">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Manifest Overview · Created {formatShortDate(manifest.created_at)} ·{' '}
            {manifest.missing_sources.length} Missing Sources
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance dark:text-white">
            {manifest.name}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {manifest.purpose} Inspect placement order across {manifest.prime_layer_order.length}{' '}
            declared layers, review quarantined external modules, and verify local files against
            embedded SHA-256 digests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onFilterStatus('all');
              onSelectLayer('all');
              onNavigateView('artifacts');
            }}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <span>Browse Artifacts</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('validation')}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Verify Checksums</span>
          </button>
        </div>
      </section>

      {/* Single-Row 4-Column Summary Strip (flat hairline dividers, no card soup) */}
      <section
        aria-label="Scaffold summary metrics"
        className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-slate-200 pb-6 lg:grid-cols-4 dark:border-slate-800"
      >
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Artifacts
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{stats.byStatus.required}</span> required ·{' '}
            <span className="tabular-nums">{stats.byStatus.supporting}</span> supporting
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Archive Weight
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatBytes(stats.totalBytes)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {stats.totalBytes.toLocaleString()} bytes total
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Layer Population
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {stats.populatedLayers} / {manifest.prime_layer_order.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{stats.emptyLayers.length}</span> reserved empty slots
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Review &amp; Triage
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {stats.byStatus.pending_ingestion} pending
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{stats.byStatus.reference_only}</span> reference-only ·{' '}
            <span className="tabular-nums">{stats.reviewedCount}</span> logged locally
          </p>
        </div>
      </section>

      {/* Main 2-Column Content: Distribution Chart + Attention Queue */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* Layer Distribution Chart */}
        <section className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Distribution by Prime Layer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any layer row to inspect its placed artifacts.
              </p>
            </div>
            <div
              role="group"
              aria-label="Chart metric"
              className="inline-flex rounded-md bg-slate-100 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setChartMetric('count')}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMetric === 'count'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Artifact Count
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('bytes')}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMetric === 'bytes'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Size Weight
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800/70">
            {manifest.prime_layer_order.map((layerId) => {
              const entry = stats.byLayer[layerId] ?? { count: 0, bytes: 0 };
              const value = chartMetric === 'count' ? entry.count : entry.bytes;
              const max = chartMetric === 'count' ? stats.maxCount : stats.maxBytes;
              const pct = value > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
              const isEmpty = entry.count === 0;
              const isPending = layerId === '07_external_modules_pending_ingestion';
              const isReference = layerId === '08_reference_only_mate_engine_study';

              return (
                <button
                  key={layerId}
                  type="button"
                  onClick={() => {
                    onSelectLayer(layerId);
                    onNavigateView('artifacts');
                  }}
                  className="grid w-full grid-cols-[minmax(0,180px)_1fr_76px] items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 sm:grid-cols-[minmax(0,220px)_1fr_84px] dark:hover:bg-slate-800/50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {getLayerIndex(layerId)}
                    </span>
                    <span
                      className={`truncate text-xs font-medium ${
                        isEmpty
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {getLayerLabel(layerId)}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800">
                    {pct > 0 && (
                      <div
                        className={`h-full rounded-sm transition-all duration-200 ${
                          isPending
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : isReference
                              ? 'bg-blue-400 dark:bg-blue-500'
                              : 'bg-slate-800 dark:bg-slate-300'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </div>

                  <span className="text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    {chartMetric === 'count' ? `${entry.count} files` : formatBytes(entry.bytes)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Column: Pending Review Queue + Reserved Empty Layers */}
        <section className="xl:col-span-5 space-y-6">
          {/* Pending Ingestion Queue */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Pending Ingestion Queue
              </h2>
              <button
                type="button"
                onClick={() => {
                  onSelectLayer('all');
                  onFilterStatus('pending_ingestion');
                  onNavigateView('artifacts');
                }}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Filter all pending
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800/70">
              {stats.pendingArtifacts.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No pending artifacts require selective ingestion review.
                </p>
              ) : (
                stats.pendingArtifacts.map((artifact) => (
                  <button
                    key={artifact.target_path}
                    type="button"
                    onClick={() => onInspectArtifact(artifact)}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                        {artifact.source_file}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {artifact.purpose}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <StatusText status={artifact.status} compact />
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                        {formatBytes(artifact.size_bytes)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pending ingestion artifacts are held in isolation and are not auto-executed.
            </p>
          </div>

          {/* Reserved Empty Layers */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Reserved Empty Layers
              </h2>
              <button
                type="button"
                onClick={() => onNavigateView('layers')}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Open layer map
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800/70">
              {stats.emptyLayers.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Every declared layer currently contains at least one artifact.
                </p>
              ) : (
                stats.emptyLayers.map((layerId) => {
                  const meta = LAYER_METADATA[layerId];
                  return (
                    <div
                      key={layerId}
                      className="flex items-start justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                          {layerId}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {meta?.description ?? 'Reserved slot awaiting future placement.'}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0 dark:text-slate-500">
                        0 files
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Governing Rules Strip */}
      <section className="border-t border-slate-200 pt-6 space-y-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Governing Scaffold Rules
          </h2>
          <button
            type="button"
            onClick={() => onNavigateView('governance')}
            className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            Open governance review
          </button>
        </div>

        <ol className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          {manifest.rules.map((rule, idx) => (
            <li
              key={rule}
              className="border-t border-slate-200 pt-3 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300"
            >
              <span className="mr-2 font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              {rule}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
