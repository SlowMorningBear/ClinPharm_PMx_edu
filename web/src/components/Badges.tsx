import React from 'react';
import { ShieldCheck, FlaskConical, BookOpen, Sparkles } from 'lucide-react';
import type {
  VerificationStatus,
  ProvenanceTag,
  IssueProvenance,
} from '@library/schema/schemas';

export const IssueProvenanceBadge: React.FC<{
  tag: IssueProvenance;
  compact?: boolean;
}> = ({ tag, compact = false }) => {
  if (tag === 'VERIFIED_REAL_WORLD_EVENT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/25">
        <ShieldCheck className="h-3 w-3 shrink-0" />
        {compact ? '真实已发生' : '真实已发生先例 · Verified'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">
      <Sparkles className="h-3 w-3 shrink-0" />
      {compact ? '高概率推演' : '高概率可能发生场景 · Derived'}
    </span>
  );
};

export const VerificationBadge: React.FC<{
  status: VerificationStatus;
  date?: string;
}> = ({ status, date }) => {
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <ShieldCheck className="h-3.5 w-3.5" />
        Verified{date ? ` · ${date}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
      Pending Audit
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ tag: ProvenanceTag }> = ({ tag }) => {
  if (tag === 'VERIFIED_FDA_PRECEDENT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-700/15">
        <BookOpen className="h-3.5 w-3.5" />
        Verified FDA Precedent
      </span>
    );
  }
  if (tag === 'ILLUSTRATIVE_COMPOSITE_SCENARIO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-700/15">
        <FlaskConical className="h-3.5 w-3.5" />
        Illustrative Industry Scenario
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      Official Guidance
    </span>
  );
};

const MODALITY_COLORS: Record<string, string> = {
  'Small Molecule': 'bg-sky-50 text-sky-700 ring-sky-600/20',
  mAb: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  ADC: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  'BsAb / TCE': 'bg-purple-50 text-purple-700 ring-purple-600/20',
  Radiopharmaceutical: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  Oligonucleotide: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  'Cell & Gene Therapy': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export const ModalityPill: React.FC<{ modality: string }> = ({ modality }) => {
  const cls = MODALITY_COLORS[modality] ?? 'bg-slate-100 text-slate-700 ring-slate-500/20';
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      {modality}
    </span>
  );
};
