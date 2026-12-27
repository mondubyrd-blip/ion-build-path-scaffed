import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Search, X } from 'lucide-react';
import type {
  ArtifactReview,
  ArtifactStatus,
  FileCategory,
  ScaffoldArtifact,
} from '../types/scaffold';
import {
  formatBytes,
  getArtifactKey,
  getFileCategory,
  getLayerFromPath,
  getLayerIndex,
  getLayerLabel,
  truncateHash,
} from '../utils/format';
import { ReviewText, StatusText } from './StatusText';

interface ArtifactsViewProps {
  artifacts: ScaffoldArtifact[];
  reviews: Record<string, ArtifactReview>;
  selectedLayer: string;
  onClearLayer: () => void;
  statusFilter: ArtifactStatus | 'all';
  onStatusFilterChange: (status: ArtifactStatus | 'all') => void;
  onInspectArtifact: (artifact: ScaffoldArtifact) => void;
  activeArtifactKey: string | null;
}

type SortKey = 'layer' | 'name' | 'status' | 'size' | 'review';
type SortDir = 'asc' | 'desc';

const STATUS_TABS: Array<{ id: ArtifactStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'required', label: 'Required' },
  { id: 'supporting', label: 'Supporting' },
  { id: 'pending_ingestion', label: 'Pending' },
  { id: 'reference_only', label: 'Reference' },
];

const FILE_CATEGORIES: Array<{ id: FileCategory; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'archive', label: '.zip' },
  { id: 'markdown', label: '.md' },
  { id: 'manifest', label: '.json / .sha256' },
  { id: 'code', label: '.py / .js / .txt / .skill' },
  { id: 'asset', label: '.glb / .pdf' },
];

const STATUS_ORDER: Record<ArtifactStatus, number> = {
  required: 0,
  supporting: 1,
  pending_ingestion: 2,
  reference_only: 3,
};

export function ArtifactsView({
  artifacts,
  reviews,
  selectedLayer,
  onClearLayer,
  statusFilter,
  onStatusFilterChange,
  onInspectArtifact,
  activeArtifactKey,
}: ArtifactsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FileCategory>('all');
  const [sortKey, setSortKey] = useState<SortKey>('layer');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const handleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'size' ? 'desc' : 'asc');
    }
  };

  const layerScoped = useMemo(() => {
    if (selectedLayer === 'all') return artifacts;
    return artifacts.filter((a) => getLayerFromPath(a.target_path) === selectedLayer);
  }, [artifacts, selectedLayer]);

  const statusCounts = useMemo(() => {
    const counts: Record<ArtifactStatus | 'all', number> = {
      all: layerScoped.length,
      required: 0,
      supporting: 0,
      pending_ingestion: 0,
      reference_only: 0,
    };
    for (const a of layerScoped) {
      counts[a.status] += 1;
    }
    return counts;
  }, [layerScoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = layerScoped.filter((artifact) => {
      if (statusFilter !== 'all' && artifact.status !== statusFilter) return false;
      if (category !== 'all' && getFileCategory(artifact.source_file) !== category) return false;
      if (!q) return true;
      return (
        artifact.source_file.toLowerCase().includes(q) ||
        artifact.target_path.toLowerCase().includes(q) ||
        artifact.purpose.toLowerCase().includes(q) ||
        artifact.sha256.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'layer') {
        cmp = a.target_path.localeCompare(b.target_path);
      } else if (sortKey === 'name') {
        cmp = a.source_file.localeCompare(b.source_file);
      } else if (sortKey === 'status') {
        cmp = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      } else if (sortKey === 'size') {
        cmp = a.size_bytes - b.size_bytes;
      } else if (sortKey === 'review') {
        const ra = reviews[getArtifactKey(a)]?.decision ?? 'unreviewed';
        const rb = reviews[getArtifactKey(b)]?.decision ?? 'unreviewed';
        cmp = ra.localeCompare(rb);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [layerScoped, statusFilter, category, query, sortKey, sortDir, reviews]);

  const totalFilteredBytes = useMemo(
    () => filtered.reduce((sum, a) => sum + a.size_bytes, 0),
    [filtered]
  );

  const handleCopyHash = async (e: React.MouseEvent, hash: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash((prev) => (prev === hash ? null : prev)), 1500);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Artifact Registry
            {selectedLayer !== 'all' && ` / ${getLayerIndex(selectedLayer)} ${getLayerLabel(selectedLayer)}`}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {selectedLayer === 'all' ? 'All Scaffold Artifacts' : getLayerLabel(selectedLayer)}
          </h1>
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {filtered.length} shown · {formatBytes(totalFilteredBytes)}
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative w-full lg:max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search filename, target path, purpose, or SHA-256…"
              aria-label="Search artifacts"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-9 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* File category select */}
            <label className="sr-only" htmlFor="file-type-filter">
              Filter by file type
            </label>
            <select
              id="file-type-filter"
              value={category}
              onChange={(e) => setCategory(e.target.value as FileCategory)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {FILE_CATEGORIES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {selectedLayer !== 'all' && (
              <button
                type="button"
                onClick={onClearLayer}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Clear layer filter</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Status Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1 w-fit max-w-full dark:bg-slate-800">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-400">
                  {statusCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {selectedLayer !== 'all' && layerScoped.length === 0
                ? `${selectedLayer} is currently a reserved empty layer.`
                : 'No artifacts match the active filters.'}
            </p>
            <p className="max-w-md text-xs text-slate-500 dark:text-slate-400">
              {selectedLayer !== 'all' && layerScoped.length === 0
                ? 'This slot is declared in prime_layer_order with zero placed files yet.'
                : 'Try clearing your search query, status filter, or file type selector.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                onStatusFilterChange('all');
                onClearLayer();
              }}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Show All Artifacts
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Artifact &amp; Target Path</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('layer')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Layer</span>
                      {renderSortIcon('layer')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Status</span>
                      {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('size')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Size</span>
                      {renderSortIcon('size')}
                    </button>
                  </th>
                  <th className="px-3 py-2.5 whitespace-nowrap">SHA-256</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('review')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Review</span>
                      {renderSortIcon('review')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((artifact) => {
                  const key = getArtifactKey(artifact);
                  const isSelected = activeArtifactKey === key;
                  const layerId = getLayerFromPath(artifact.target_path);
                  const review = reviews[key]?.decision ?? 'unreviewed';
                  const isCopied = copiedHash === artifact.sha256;

                  return (
                    <tr
                      key={key}
                      onClick={() => onInspectArtifact(artifact)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInspectArtifact(artifact);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`Inspect ${artifact.source_file}`}
                      className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="max-w-[340px] px-4 py-2.5 align-top">
                        <p className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                          {artifact.source_file}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {artifact.purpose}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 align-top whitespace-nowrap">
                        <span className="font-mono text-[11px] tabular-nums text-slate-400 mr-1.5 dark:text-slate-500">
                          {getLayerIndex(layerId)}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {getLayerLabel(layerId)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <StatusText status={artifact.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right align-top font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {formatBytes(artifact.size_bytes)}
                      </td>
                      <td className="px-3 py-2.5 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => handleCopyHash(e, artifact.sha256)}
                          title={`Copy full SHA-256: ${artifact.sha256}`}
                          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                        >
                          <span>{truncateHash(artifact.sha256, 8, 6)}</span>
                          {isCopied ? (
                            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-60" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 align-top">
                        <ReviewText decision={review} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
