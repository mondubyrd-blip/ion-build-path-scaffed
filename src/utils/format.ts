import type {
  ArtifactReview,
  ArtifactStatus,
  AuditCheck,
  FileCategory,
  ManifestDiffResult,
  PersistedWorkspaceState,
  ReviewDecision,
  ScaffoldArtifact,
  ScaffoldManifest,
} from '../types/scaffold';
import { LAYER_METADATA } from '../data/ionScaffold';

export const STATUS_LABELS: Record<ArtifactStatus, string> = {
  required: 'Required',
  supporting: 'Supporting',
  pending_ingestion: 'Pending Ingestion',
  reference_only: 'Reference Only',
};

export const REVIEW_LABELS: Record<ReviewDecision, string> = {
  unreviewed: 'Unreviewed',
  approved: 'Approved',
  needs_alteration: 'Needs Alteration',
  quarantined: 'Quarantined',
  reference_only: 'Reference Only',
};

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function getLayerFromPath(targetPath: string): string {
  return targetPath.split('/')[0] || 'unknown';
}

export function getLayerLabel(layerId: string): string {
  return LAYER_METADATA[layerId]?.label ?? layerId.replace(/^\d+_/, '').replace(/_/g, ' ');
}

export function getLayerIndex(layerId: string): string {
  const match = layerId.match(/^(\d+)_/);
  return match ? match[1] : '—';
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx === -1 ? '' : filename.slice(idx).toLowerCase();
}

export function getFileCategory(filename: string): Exclude<FileCategory, 'all'> {
  const ext = getFileExtension(filename);
  if (ext === '.zip') return 'archive';
  if (ext === '.md') return 'markdown';
  if (ext === '.json' || ext === '.sha256') return 'manifest';
  if (ext === '.py' || ext === '.js' || ext === '.txt' || ext === '.skill') return 'code';
  return 'asset';
}

export function truncateHash(hash: string, prefix = 10, suffix = 6): string {
  if (hash.length <= prefix + suffix + 1) return hash;
  return `${hash.slice(0, prefix)}…${hash.slice(-suffix)}`;
}

export function getArtifactKey(artifact: ScaffoldArtifact): string {
  return artifact.target_path;
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function runStructuralAudit(manifest: ScaffoldManifest): AuditCheck[] {
  const artifacts = manifest.artifacts;
  const total = artifacts.length;
  const presentCount = artifacts.filter((a) => a.present).length;
  const missingFlagCount = total - presentCount;

  // Duplicate target paths
  const pathSet = new Set<string>();
  let dupPaths = 0;
  for (const a of artifacts) {
    if (pathSet.has(a.target_path)) dupPaths += 1;
    pathSet.add(a.target_path);
  }

  // Duplicate SHA-256 digests
  const hashSet = new Set<string>();
  let dupHashes = 0;
  for (const a of artifacts) {
    if (hashSet.has(a.sha256)) dupHashes += 1;
    hashSet.add(a.sha256);
  }

  // Invalid SHA-256 format check (must be 64 hex chars)
  const invalidHashes = artifacts.filter((a) => !/^[a-f0-9]{64}$/i.test(a.sha256));

  // Pending ingestion count
  const pending = artifacts.filter((a) => a.status === 'pending_ingestion');

  // Layer population
  const populatedLayers = new Set(artifacts.map((a) => getLayerFromPath(a.target_path)));
  const emptyLayers = manifest.prime_layer_order.filter((l) => !populatedLayers.has(l));

  // Unknown layer placement
  const knownLayerSet = new Set(manifest.prime_layer_order);
  const orphanLayers = artifacts.filter((a) => !knownLayerSet.has(getLayerFromPath(a.target_path)));

  // Reference-only Mate Engine enforcement
  const mateOutOfRef = artifacts.filter(
    (a) =>
      a.source_file.toLowerCase().includes('mateengine') &&
      a.status !== 'reference_only'
  );

  return [
    {
      id: 'presence',
      label: 'Artifact Presence Check',
      detail:
        missingFlagCount === 0 && manifest.missing_sources.length === 0
          ? 'Every artifact listed in the manifest is marked present with zero missing sources.'
          : `${missingFlagCount} artifacts not marked present; ${manifest.missing_sources.length} missing source entries.`,
      status: missingFlagCount === 0 && manifest.missing_sources.length === 0 ? 'pass' : 'fail',
      metric: `${presentCount} / ${total}`,
    },
    {
      id: 'sha256_format',
      label: 'SHA-256 Digest Format',
      detail:
        invalidHashes.length === 0
          ? 'All digests are valid 64-character hexadecimal SHA-256 strings.'
          : `${invalidHashes.length} artifact(s) have non-64-char SHA-256 digests: ${invalidHashes.map((a) => a.source_file).join(', ')}.`,
      status: invalidHashes.length === 0 ? 'pass' : 'warn',
      metric: `${total - invalidHashes.length} / ${total}`,
    },
    {
      id: 'unique_paths',
      label: 'Target Path Uniqueness',
      detail:
        dupPaths === 0
          ? 'No placement collisions detected across target paths.'
          : `${dupPaths} duplicate target path collision(s) detected.`,
      status: dupPaths === 0 ? 'pass' : 'fail',
      metric: `${dupPaths} collisions`,
    },
    {
      id: 'unique_hashes',
      label: 'Content Digest Uniqueness',
      detail:
        dupHashes === 0
          ? 'All artifacts carry distinct SHA-256 fingerprints with no redundant copies.'
          : `${dupHashes} duplicate content digest(s) detected.`,
      status: dupHashes === 0 ? 'pass' : 'warn',
      metric: `${dupHashes} duplicates`,
    },
    {
      id: 'layer_alignment',
      label: 'Prime Layer Order Alignment',
      detail:
        orphanLayers.length === 0
          ? 'Every artifact maps inside one of the 13 declared prime layers.'
          : `${orphanLayers.length} artifact(s) target undeclared layers.`,
      status: orphanLayers.length === 0 ? 'pass' : 'fail',
      metric: `${orphanLayers.length} unmapped`,
    },
    {
      id: 'mate_engine_policy',
      label: 'Mate Engine Reference-Only Policy',
      detail:
        mateOutOfRef.length === 0
          ? 'All Mate Engine artifacts are correctly isolated as reference_only.'
          : `${mateOutOfRef.length} Mate Engine artifact(s) are not marked reference_only.`,
      status: mateOutOfRef.length === 0 ? 'pass' : 'fail',
      metric: `${mateOutOfRef.length} violations`,
    },
    {
      id: 'pending_quarantine',
      label: 'Pending Ingestion Queue',
      detail:
        pending.length > 0
          ? `${pending.length} external donor artifact(s) require manual review and are not auto-executed.`
          : 'No pending donor artifacts await ingestion review.',
      status: pending.length > 0 ? 'warn' : 'pass',
      metric: `${pending.length} pending`,
    },
    {
      id: 'reserved_layers',
      label: 'Reserved Downstream Layers',
      detail:
        emptyLayers.length > 0
          ? `${emptyLayers.length} declared layers have zero placed artifacts (${emptyLayers.map(getLayerIndex).join(', ')}).`
          : 'All declared layers contain placed artifacts.',
      status: emptyLayers.length > 0 ? 'warn' : 'pass',
      metric: `${manifest.prime_layer_order.length - emptyLayers.length} / ${manifest.prime_layer_order.length} populated`,
    },
  ];
}

export function diffManifests(base: ScaffoldManifest, next: ScaffoldManifest): ManifestDiffResult {
  const baseMap = new Map(base.artifacts.map((a) => [a.target_path, a]));
  const nextMap = new Map(next.artifacts.map((a) => [a.target_path, a]));

  const added: ScaffoldArtifact[] = [];
  const removed: ScaffoldArtifact[] = [];
  const changed: ManifestDiffResult['changed'] = [];
  let unchangedCount = 0;

  for (const [path, nextItem] of nextMap.entries()) {
    const baseItem = baseMap.get(path);
    if (!baseItem) {
      added.push(nextItem);
      continue;
    }
    const fields: string[] = [];
    if (baseItem.sha256 !== nextItem.sha256) fields.push('sha256');
    if (baseItem.size_bytes !== nextItem.size_bytes) fields.push('size_bytes');
    if (baseItem.status !== nextItem.status) fields.push('status');
    if (baseItem.purpose !== nextItem.purpose) fields.push('purpose');
    if (baseItem.present !== nextItem.present) fields.push('present');
    if (baseItem.source_file !== nextItem.source_file) fields.push('source_file');

    if (fields.length > 0) {
      changed.push({ before: baseItem, after: nextItem, fields });
    } else {
      unchangedCount += 1;
    }
  }

  for (const [path, baseItem] of baseMap.entries()) {
    if (!nextMap.has(path)) {
      removed.push(baseItem);
    }
  }

  return { added, removed, changed, unchangedCount };
}

export function exportAugmentedManifest(
  manifest: ScaffoldManifest,
  workspace: PersistedWorkspaceState
): string {
  const payload = {
    ...manifest,
    exported_at: new Date().toISOString(),
    artifacts: manifest.artifacts.map((artifact) => {
      const review: ArtifactReview | undefined = workspace.reviews[getArtifactKey(artifact)];
      return review
        ? {
            ...artifact,
            local_review: review,
          }
        : artifact;
    }),
    governance_review: {
      rule_checks: workspace.ruleChecks,
      cpr_resolutions: workspace.cprResolutions,
    },
    planned_inputs: workspace.plannedInputs,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadTextFile(content: string, filename: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
