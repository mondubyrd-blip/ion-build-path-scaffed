import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ArtifactReview,
  CprDomain,
  ReviewDecision,
  ScaffoldArtifact,
} from '../types/scaffold';
import { CPR_DOMAINS } from '../data/ionScaffold';
import {
  computeFileSha256,
  formatBytes,
  getArtifactKey,
  getLayerFromPath,
  getLayerIndex,
  getLayerLabel,
  REVIEW_LABELS,
} from '../utils/format';
import { StatusText } from './StatusText';

interface ArtifactDetailDrawerProps {
  artifact: ScaffoldArtifact | null;
  allArtifacts: ScaffoldArtifact[];
  review: ArtifactReview | undefined;
  onSaveReview: (artifactKey: string, next: ArtifactReview) => void;
  onSelectArtifact: (artifact: ScaffoldArtifact) => void;
  onClose: () => void;
}

const REVIEW_OPTIONS: ReviewDecision[] = [
  'unreviewed',
  'approved',
  'needs_alteration',
  'quarantined',
  'reference_only',
];

export function ArtifactDetailDrawer({
  artifact,
  allArtifacts,
  review,
  onSaveReview,
  onSelectArtifact,
  onClose,
}: ArtifactDetailDrawerProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [copiedField, setCopiedField] = useState<'path' | 'hash' | null>(null);
  const [verifyState, setVerifyState] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'match'; fileName: string }
    | { status: 'mismatch'; fileName: string; computed: string }
  >({ status: 'idle' });

  useEffect(() => {
    setVerifyState({ status: 'idle' });
    setCopiedField(null);
  }, [artifact?.target_path]);

  useEffect(() => {
    if (!artifact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [artifact, onClose]);

  if (!artifact) return null;

  const key = getArtifactKey(artifact);
  const layerId = getLayerFromPath(artifact.target_path);
  const siblings = allArtifacts.filter(
    (a) =>
      getLayerFromPath(a.target_path) === layerId &&
      a.target_path !== artifact.target_path
  );

  const currentReview: ArtifactReview = review ?? {
    decision: 'unreviewed',
    cprDomains: [],
    note: '',
    updatedAt: new Date().toISOString(),
  };

  const updateReview = (patch: Partial<ArtifactReview>) => {
    onSaveReview(key, {
      ...currentReview,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleDomain = (domain: CprDomain) => {
    const exists = currentReview.cprDomains.includes(domain);
    const next = exists
      ? currentReview.cprDomains.filter((d) => d !== domain)
      : [...currentReview.cprDomains, domain];
    updateReview({ cprDomains: next });
  };

  const copyText = async (value: string, field: 'path' | 'hash') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleVerifyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVerifyState({ status: 'checking' });
    const computed = await computeFileSha256(file);
    if (computed.toLowerCase() === artifact.sha256.toLowerCase()) {
      setVerifyState({ status: 'match', fileName: file.name });
    } else {
      setVerifyState({ status: 'mismatch', fileName: file.name, computed });
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Artifact details for ${artifact.source_file}`}
    >
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Layer {getLayerIndex(layerId)} · {getLayerLabel(layerId)}
            </p>
            <h2 className="mt-1 break-all font-mono text-sm font-semibold text-slate-900 dark:text-white">
              {artifact.source_file}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close artifact inspector"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Purpose & Metadata */}
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {artifact.purpose}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
              <StatusText status={artifact.status} />
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatBytes(artifact.size_bytes)} ({artifact.size_bytes.toLocaleString()} bytes)
              </span>
              <span aria-hidden="true">·</span>
              <span>{artifact.present ? 'Present in scaffold' : 'Missing'}</span>
            </div>
          </div>

          {/* Placement Path */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Target Path
              </span>
              <button
                type="button"
                onClick={() => copyText(artifact.target_path, 'path')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                {copiedField === 'path' ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy path</span>
                  </>
                )}
              </button>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs break-all text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {artifact.target_path}
            </div>
          </div>

          {/* Full SHA-256 + Single File Verification */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                SHA-256 Digest
              </span>
              <button
                type="button"
                onClick={() => copyText(artifact.sha256, 'hash')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                {copiedField === 'hash' ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy digest</span>
                  </>
                )}
              </button>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] break-all leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {artifact.sha256}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                ref={fileRef}
                type="file"
                onChange={handleVerifyFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verify Local Copy</span>
              </button>

              {verifyState.status === 'checking' && (
                <span className="text-xs text-slate-500">Hashing file…</span>
              )}
              {verifyState.status === 'match' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verified match ({verifyState.fileName})</span>
                </span>
              )}
              {verifyState.status === 'mismatch' && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mismatch ({verifyState.fileName})</span>
                </span>
              )}
            </div>
            {verifyState.status === 'mismatch' && (
              <p className="font-mono text-[11px] break-all text-red-600 dark:text-red-400">
                Computed: {verifyState.computed}
              </p>
            )}
          </div>

          {/* Local Selective Ingestion Review */}
          <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Selective Ingestion Review
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved locally and included when you click Export JSON.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-decision"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Classification Decision
              </label>
              <select
                id="review-decision"
                value={currentReview.decision}
                onChange={(e) =>
                  updateReview({ decision: e.target.value as ReviewDecision })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {REVIEW_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {REVIEW_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                CPR Conflict Layers
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CPR_DOMAINS.map((domain) => {
                  const selected = currentReview.cprDomains.includes(domain.id);
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => toggleDomain(domain.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      {domain.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="review-note"
                className="text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Architect Notes
              </label>
              <textarea
                id="review-note"
                rows={3}
                value={currentReview.note}
                onChange={(e) => updateReview({ note: e.target.value })}
                placeholder="Document license checks, alteration requirements, or integration order…"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Sibling Artifacts */}
          {siblings.length > 0 && (
            <div className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Other Artifacts in {getLayerLabel(layerId)} ({siblings.length})
              </h3>
              <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {siblings.map((sib) => (
                  <li key={sib.target_path}>
                    <button
                      type="button"
                      onClick={() => onSelectArtifact(sib)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <span className="truncate font-mono text-slate-800 dark:text-slate-200">
                        {sib.source_file}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0 dark:text-slate-500">
                        {formatBytes(sib.size_bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
