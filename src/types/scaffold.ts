export type ArtifactStatus =
  | 'required'
  | 'supporting'
  | 'pending_ingestion'
  | 'reference_only';

export type ReviewDecision =
  | 'unreviewed'
  | 'approved'
  | 'needs_alteration'
  | 'quarantined'
  | 'reference_only';

export type CprDomain =
  | 'identity'
  | 'body'
  | 'runtime'
  | 'license'
  | 'security'
  | 'validation';

export type AppView =
  | 'overview'
  | 'artifacts'
  | 'layers'
  | 'governance'
  | 'validation';

export type FileCategory = 'all' | 'archive' | 'markdown' | 'manifest' | 'code' | 'asset';

export interface ScaffoldArtifact {
  source_file: string;
  target_path: string;
  status: ArtifactStatus;
  purpose: string;
  sha256: string;
  size_bytes: number;
  present: boolean;
}

export interface ScaffoldManifest {
  created_at: string;
  name: string;
  purpose: string;
  rules: string[];
  artifacts: ScaffoldArtifact[];
  missing_sources: string[];
  prime_layer_order: string[];
}

export interface ArtifactReview {
  decision: ReviewDecision;
  cprDomains: CprDomain[];
  note: string;
  updatedAt: string;
}

export interface RuleCheckState {
  acknowledged: boolean;
  note: string;
}

export interface CprResolutionState {
  status: 'pending' | 'reviewed' | 'resolved';
  note: string;
}

export interface PlannedInput {
  id: string;
  layer: string;
  filename: string;
  purpose: string;
  addedAt: string;
}

export interface PersistedWorkspaceState {
  reviews: Record<string, ArtifactReview>;
  ruleChecks: Record<number, RuleCheckState>;
  cprResolutions: Record<CprDomain, CprResolutionState>;
  plannedInputs: PlannedInput[];
  theme: 'light' | 'dark';
}

export interface AuditCheck {
  id: string;
  label: string;
  detail: string;
  status: 'pass' | 'warn' | 'fail';
  metric: string;
}

export interface HashVerificationResult {
  fileName: string;
  fileSize: number;
  computedHash: string;
  outcome: 'exact_match' | 'hash_mismatch' | 'unknown_file';
  matchedArtifact?: ScaffoldArtifact;
  expectedHash?: string;
}

export interface ManifestDiffResult {
  added: ScaffoldArtifact[];
  removed: ScaffoldArtifact[];
  changed: Array<{
    before: ScaffoldArtifact;
    after: ScaffoldArtifact;
    fields: string[];
  }>;
  unchangedCount: number;
}
