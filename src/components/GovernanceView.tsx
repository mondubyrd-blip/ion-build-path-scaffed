import { Check } from 'lucide-react';
import type {
  ArtifactReview,
  CprDomain,
  CprResolutionState,
  RuleCheckState,
  ScaffoldArtifact,
  ScaffoldManifest,
} from '../types/scaffold';
import { CPR_DOMAINS } from '../data/ionScaffold';
import { formatBytes, getArtifactKey, getLayerFromPath } from '../utils/format';
import { ReviewText, StatusText } from './StatusText';

interface GovernanceViewProps {
  manifest: ScaffoldManifest;
  reviews: Record<string, ArtifactReview>;
  ruleChecks: Record<number, RuleCheckState>;
  cprResolutions: Record<CprDomain, CprResolutionState>;
  onUpdateRuleCheck: (index: number, next: Partial<RuleCheckState>) => void;
  onUpdateCprResolution: (domain: CprDomain, next: Partial<CprResolutionState>) => void;
  onInspectArtifact: (artifact: ScaffoldArtifact) => void;
}

export function GovernanceView({
  manifest,
  reviews,
  ruleChecks,
  cprResolutions,
  onUpdateRuleCheck,
  onUpdateCprResolution,
  onInspectArtifact,
}: GovernanceViewProps) {
  const pendingArtifacts = manifest.artifacts.filter(
    (a) => a.status === 'pending_ingestion'
  );
  const mateArtifacts = manifest.artifacts.filter(
    (a) => getLayerFromPath(a.target_path) === '08_reference_only_mate_engine_study'
  );
  const acknowledgedCount = manifest.rules.filter(
    (_, idx) => ruleChecks[idx]?.acknowledged
  ).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Governance &amp; Conflict Resolution
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Rules, Layered CPR &amp; Selective Ingestion
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Track compliance across the six governing rules, resolve conflicts across the six CPR
            layers, and classify donor modules prior to integration. Notes persist locally in your
            browser and export inside the augmented JSON manifest.
          </p>
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-500 shrink-0 dark:text-slate-400">
          {acknowledgedCount} / {manifest.rules.length} rules reviewed
        </p>
      </div>

      {/* Section 1: Governing Rules */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          01. Governing Rules
        </h2>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
          {manifest.rules.map((rule, idx) => {
            const state = ruleChecks[idx] ?? { acknowledged: false, note: '' };
            return (
              <div key={rule} className="p-4 space-y-2.5">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={state.acknowledged}
                    aria-label={`Mark rule ${idx + 1} as reviewed`}
                    onClick={() =>
                      onUpdateRuleCheck(idx, { acknowledged: !state.acknowledged })
                    }
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      state.acknowledged
                        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                        : 'border-slate-300 bg-white hover:border-slate-400 dark:border-slate-600 dark:bg-slate-950'
                    }`}
                  >
                    {state.acknowledged && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      <span className="mr-2 font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {rule}
                    </p>
                    <input
                      type="text"
                      value={state.note}
                      onChange={(e) => onUpdateRuleCheck(idx, { note: e.target.value })}
                      placeholder="Add local verification or compliance note…"
                      aria-label={`Note for rule ${idx + 1}`}
                      className="mt-2 w-full rounded-md border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Layered CPR Conflict Resolution Matrix */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            02. Layered CPR Conflict Resolution Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Per Rule 03, conflicts are resolved across identity, body, runtime, license, security,
            and validation layers.
          </p>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-4 py-2.5 w-32">CPR Layer</th>
                  <th className="px-3 py-2.5">Resolution Scope &amp; Anchor Files</th>
                  <th className="px-3 py-2.5 w-36">Status</th>
                  <th className="px-4 py-2.5 w-64">Decision Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {CPR_DOMAINS.map((domain) => {
                  const state = cprResolutions[domain.id] ?? {
                    status: 'pending',
                    note: '',
                  };
                  return (
                    <tr key={domain.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {domain.label}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          {domain.description}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                          {domain.keyFocus}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <label className="sr-only" htmlFor={`cpr-status-${domain.id}`}>
                          {domain.label} CPR status
                        </label>
                        <select
                          id={`cpr-status-${domain.id}`}
                          value={state.status}
                          onChange={(e) =>
                            onUpdateCprResolution(domain.id, {
                              status: e.target.value as CprResolutionState['status'],
                            })
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                        >
                          <option value="pending">Pending</option>
                          <option value="reviewed">Reviewed</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={state.note}
                          onChange={(e) =>
                            onUpdateCprResolution(domain.id, { note: e.target.value })
                          }
                          placeholder="Record decision…"
                          aria-label={`${domain.label} CPR note`}
                          className="w-full rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3: Selective Ingestion Triage + Reference Study */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              03. Selective Ingestion Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Layer 07 artifacts held pending manual classification. Click any row to record a
              decision.
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
            {pendingArtifacts.map((artifact) => {
              const review = reviews[getArtifactKey(artifact)]?.decision ?? 'unreviewed';
              return (
                <button
                  key={artifact.target_path}
                  type="button"
                  onClick={() => onInspectArtifact(artifact)}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/40"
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
                    <ReviewText decision={review} />
                    <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                      {formatBytes(artifact.size_bytes)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              04. Mate Engine Reference Study
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Layer 08 archives are strictly reference-only. Native Presence Engine remains the
              preferred body runtime.
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
            {mateArtifacts.map((artifact) => (
              <button
                key={artifact.target_path}
                type="button"
                onClick={() => onInspectArtifact(artifact)}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                    {artifact.source_file}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {artifact.purpose}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText status={artifact.status} compact />
                  <span className="w-14 text-right font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                    {formatBytes(artifact.size_bytes)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
