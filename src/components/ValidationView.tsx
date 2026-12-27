import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  Info,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  HashVerificationResult,
  ManifestDiffResult,
  ScaffoldArtifact,
  ScaffoldManifest,
} from '../types/scaffold';
import {
  computeFileSha256,
  diffManifests,
  formatBytes,
  runStructuralAudit,
  truncateHash,
} from '../utils/format';

interface ValidationViewProps {
  manifest: ScaffoldManifest;
  onInspectArtifact: (artifact: ScaffoldArtifact) => void;
  onImportManifest: (next: ScaffoldManifest) => void;
  onResetManifest: () => void;
  isCustomManifest: boolean;
}

export function ValidationView({
  manifest,
  onInspectArtifact,
  onImportManifest,
  onResetManifest,
  isCustomManifest,
}: ValidationViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isHashing, setIsHashing] = useState(false);
  const [results, setResults] = useState<HashVerificationResult[]>([]);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [diffResult, setDiffResult] = useState<ManifestDiffResult | null>(null);
  const [pendingImport, setPendingImport] = useState<ScaffoldManifest | null>(null);

  const auditChecks = useMemo(() => runStructuralAudit(manifest), [manifest]);
  const passCount = auditChecks.filter((c) => c.status === 'pass').length;
  const warnCount = auditChecks.filter((c) => c.status === 'warn').length;
  const failCount = auditChecks.filter((c) => c.status === 'fail').length;

  const verifyFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setIsHashing(true);
    const byHash = new Map(manifest.artifacts.map((a) => [a.sha256.toLowerCase(), a]));
    const byName = new Map(manifest.artifacts.map((a) => [a.source_file.toLowerCase(), a]));

    const nextResults: HashVerificationResult[] = [];
    for (const file of fileArray) {
      const hash = await computeFileSha256(file);
      const exactByHash = byHash.get(hash.toLowerCase());
      if (exactByHash) {
        nextResults.push({
          fileName: file.name,
          fileSize: file.size,
          computedHash: hash,
          outcome: 'exact_match',
          matchedArtifact: exactByHash,
          expectedHash: exactByHash.sha256,
        });
        continue;
      }
      const matchByName = byName.get(file.name.toLowerCase());
      if (matchByName) {
        nextResults.push({
          fileName: file.name,
          fileSize: file.size,
          computedHash: hash,
          outcome: 'hash_mismatch',
          matchedArtifact: matchByName,
          expectedHash: matchByName.sha256,
        });
        continue;
      }
      nextResults.push({
        fileName: file.name,
        fileSize: file.size,
        computedHash: hash,
        outcome: 'unknown_file',
      });
    }

    setResults((prev) => [...nextResults, ...prev].slice(0, 50));
    setIsHashing(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      await verifyFiles(e.dataTransfer.files);
    }
  };

  const parseAndDiffManifest = (raw: string) => {
    setImportError(null);
    setDiffResult(null);
    setPendingImport(null);
    try {
      const parsed = JSON.parse(raw) as Partial<ScaffoldManifest>;
      if (!parsed || !Array.isArray(parsed.artifacts) || !Array.isArray(parsed.prime_layer_order)) {
        setImportError(
          'JSON must include "artifacts" and "prime_layer_order" arrays matching the scaffold schema.'
        );
        return;
      }
      const normalized: ScaffoldManifest = {
        created_at: typeof parsed.created_at === 'string' ? parsed.created_at : new Date().toISOString(),
        name: typeof parsed.name === 'string' ? parsed.name : 'Imported ION Prime Manifest',
        purpose: typeof parsed.purpose === 'string' ? parsed.purpose : 'Imported scaffold manifest.',
        rules: Array.isArray(parsed.rules) ? parsed.rules : [],
        artifacts: parsed.artifacts,
        missing_sources: Array.isArray(parsed.missing_sources) ? parsed.missing_sources : [],
        prime_layer_order: parsed.prime_layer_order,
      };
      setPendingImport(normalized);
      setDiffResult(diffManifests(manifest, normalized));
    } catch {
      setImportError('Invalid JSON syntax. Please check the pasted or uploaded manifest file.');
    }
  };

  const handleManifestFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    parseAndDiffManifest(text);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Integrity &amp; Comparison Workbench
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manifest Validation &amp; File Verifier
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Run deterministic structural checks, verify local files cryptographically in your
            browser using Web Crypto SHA-256, or diff an updated manifest JSON.
          </p>
        </div>

        <div className="text-left sm:text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {passCount} passed · {warnCount} attention · {failCount} failed
        </div>
      </div>

      {/* Explicit Rule 6 Reminder */}
      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-100/70 px-4 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
        <p>
          <strong className="font-semibold text-slate-900 dark:text-white">Scope boundary:</strong>{' '}
          Scaffold verification is not target-machine runtime proof. Cryptographic checks below run
          entirely client-side—no files leave your browser.
        </p>
      </div>

      {/* Section 1: Local File SHA-256 Verifier */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              01. Verify Local Files (SHA-256)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drop one or more artifacts to compute their SHA-256 digest and match against all{' '}
              {manifest.artifacts.length} manifest entries.
            </p>
          </div>
          {results.length > 0 && (
            <button
              type="button"
              onClick={() => setResults([])}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              Clear results
            </button>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-8 text-center transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/60 dark:border-blue-400 dark:bg-blue-950/30'
              : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          <Upload className="h-6 w-6 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {isHashing
                ? 'Computing SHA-256 checksums…'
                : 'Drop local scaffold files here to verify'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Matches by exact SHA-256 digest first, then falls back to filename to flag mismatches.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={(e) => {
              if (e.target.files) verifyFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={isHashing}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Select Local Files
          </button>
        </div>

        {results.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-4 py-2.5">Local File</th>
                    <th className="px-3 py-2.5">Result</th>
                    <th className="px-3 py-2.5 text-right">Size</th>
                    <th className="px-4 py-2.5">Computed SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {results.map((res, idx) => (
                    <tr key={`${res.fileName}-${idx}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                          {res.fileName}
                        </p>
                        {res.matchedArtifact && (
                          <button
                            type="button"
                            onClick={() => onInspectArtifact(res.matchedArtifact!)}
                            className="mt-0.5 text-[11px] text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Matched: {res.matchedArtifact.target_path}
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {res.outcome === 'exact_match' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Exact Match</span>
                          </span>
                        )}
                        {res.outcome === 'hash_mismatch' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hash Mismatch</span>
                          </span>
                        )}
                        {res.outcome === 'unknown_file' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Not in Manifest</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        {formatBytes(res.fileSize)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        <div>{truncateHash(res.computedHash, 14, 10)}</div>
                        {res.outcome === 'hash_mismatch' && res.expectedHash && (
                          <div className="text-red-600 dark:text-red-400">
                            expected: {truncateHash(res.expectedHash, 14, 10)}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Deterministic Structural Audit */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          02. Manifest Structural Audit
        </h2>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
          {auditChecks.map((check) => (
            <div
              key={check.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                {check.status === 'pass' && (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                )}
                {check.status === 'warn' && (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                )}
                {check.status === 'fail' && (
                  <XCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {check.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{check.detail}</p>
                </div>
              </div>
              <span className="pl-7 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap sm:pl-0 dark:text-slate-300">
                {check.metric}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Manifest JSON Import & Diff */}
      <section className="space-y-4 border-t border-slate-200 pt-6 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              03. Compare or Import Manifest JSON
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upload or paste another scaffold manifest JSON to diff added, removed, or changed
              artifacts before replacing the active workspace manifest.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isCustomManifest && (
              <button
                type="button"
                onClick={onResetManifest}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Restore Default Manifest
              </button>
            )}
            <input
              ref={manifestInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleManifestFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => manifestInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload JSON</span>
            </button>
          </div>
        </div>

        <textarea
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          rows={5}
          placeholder='Paste manifest JSON containing "artifacts" and "prime_layer_order"…'
          aria-label="Paste manifest JSON to compare"
          className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:placeholder:text-slate-500"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={() => parseAndDiffManifest(importText)}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Compare Against Active Manifest
          </button>
          {diffResult && pendingImport && (
            <button
              type="button"
              onClick={() => {
                onImportManifest(pendingImport);
                setImportText('');
                setDiffResult(null);
                setPendingImport(null);
              }}
              className="rounded-md border border-blue-700 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200"
            >
              Load as Active Manifest
            </button>
          )}
        </div>

        {importError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{importError}</p>
        )}

        {diffResult && (
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400">
                +{diffResult.added.length} added
              </span>
              <span className="text-red-700 dark:text-red-400">
                -{diffResult.removed.length} removed
              </span>
              <span className="text-amber-700 dark:text-amber-400">
                ~{diffResult.changed.length} changed
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {diffResult.unchangedCount} unchanged
              </span>
            </div>

            {diffResult.added.length === 0 &&
              diffResult.removed.length === 0 &&
              diffResult.changed.length === 0 && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  The compared manifest matches the active manifest artifact-for-artifact.
                </p>
              )}

            {diffResult.added.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Added Artifacts
                </p>
                <ul className="space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {diffResult.added.map((a) => (
                    <li key={a.target_path}>+ {a.target_path}</li>
                  ))}
                </ul>
              </div>
            )}

            {diffResult.removed.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                  Removed Artifacts
                </p>
                <ul className="space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {diffResult.removed.map((a) => (
                    <li key={a.target_path}>- {a.target_path}</li>
                  ))}
                </ul>
              </div>
            )}

            {diffResult.changed.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  Changed Artifacts
                </p>
                <ul className="space-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {diffResult.changed.map((item) => (
                    <li key={item.after.target_path}>
                      ~ {item.after.target_path} ({item.fields.join(', ')})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
