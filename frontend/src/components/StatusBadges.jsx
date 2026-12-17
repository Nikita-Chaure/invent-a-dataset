import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Copy,
  Sparkles,
  Info,
} from 'lucide-react';

export function ValidationBadge({ status, score }) {
  const styles = {
    Valid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Warning: 'bg-amber-50 text-amber-700 border-amber-200',
    Invalid: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const icons = {
    Valid: <CheckCircle2 className="w-3.5 h-3.5" />,
    Warning: <AlertTriangle className="w-3.5 h-3.5" />,
    Invalid: <XCircle className="w-3.5 h-3.5" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || styles.Warning
      }`}
    >
      {icons[status] || icons.Warning}
      {status}
      {typeof score === 'number' && <span className="opacity-80">({score}%)</span>}
    </span>
  );
}

export function ReviewStatusBadge({ status }) {
  const map = {
    approved: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      label: 'Approved',
    },
    rejected: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: <XCircle className="w-3.5 h-3.5" />,
      label: 'Rejected',
    },
    pending: {
      cls: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <Clock className="w-3.5 h-3.5" />,
      label: 'Pending',
    },
  };
  const cfg = map[status] || map.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.cls}`}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export function DuplicateBadge({ isDuplicate, similarityScore }) {
  if (!isDuplicate) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
        Unique
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
      <Copy className="w-3 h-3" />
      Duplicate {typeof similarityScore === 'number' ? `(${Math.round(similarityScore * 100)}%)` : ''}
    </span>
  );
}

export function GenerationModeBadge({ mode }) {
  if (mode === 'demo') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <Sparkles className="w-3 h-3" />
        Demo Mode
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
      <Sparkles className="w-3 h-3" />
      Live LLM
    </span>
  );
}

export function QualityDisclaimerBanner({ compact = false }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 text-slate-700 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-sm'
      }`}
    >
      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
      <span>
        <strong className="text-navy-900">Quality Score Indicator:</strong> Automated quality scores
        measure topic relevance, completeness, formatting, missing values, and repetition. They serve as
        an engineering indicator only and are <strong>not proof of factual correctness</strong>.
      </span>
    </div>
  );
}
