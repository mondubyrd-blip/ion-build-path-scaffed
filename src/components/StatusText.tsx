import { AlertTriangle, BookOpen, CheckCircle2, CircleDot, Clock3, ShieldAlert } from 'lucide-react';
import type { ArtifactStatus, ReviewDecision } from '../types/scaffold';
import { REVIEW_LABELS, STATUS_LABELS } from '../utils/format';

interface StatusTextProps {
  status: ArtifactStatus;
  compact?: boolean;
}

export function StatusText({ status, compact = false }: StatusTextProps) {
  switch (status) {
    case 'required':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{compact ? 'Req' : STATUS_LABELS[status]}</span>
        </span>
      );
    case 'supporting':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
          <CircleDot className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <span>{compact ? 'Sup' : STATUS_LABELS[status]}</span>
        </span>
      );
    case 'pending_ingestion':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{compact ? 'Pending' : STATUS_LABELS[status]}</span>
        </span>
      );
    case 'reference_only':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{compact ? 'Ref' : STATUS_LABELS[status]}</span>
        </span>
      );
  }
}

interface ReviewTextProps {
  decision: ReviewDecision;
}

export function ReviewText({ decision }: ReviewTextProps) {
  switch (decision) {
    case 'approved':
      return (
        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          {REVIEW_LABELS[decision]}
        </span>
      );
    case 'needs_alteration':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{REVIEW_LABELS[decision]}</span>
        </span>
      );
    case 'quarantined':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{REVIEW_LABELS[decision]}</span>
        </span>
      );
    case 'reference_only':
      return (
        <span className="text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
          {REVIEW_LABELS[decision]}
        </span>
      );
    default:
      return (
        <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
          {REVIEW_LABELS[decision]}
        </span>
      );
  }
}
