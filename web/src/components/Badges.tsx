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
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
        <ShieldCheck className="h-3 w-3 shrink-0" />
        {compact ? '真实已发生' : '真实已发生先例 · Verified'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-[11px] font-medium text-[#b06000]">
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
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-xs font-medium text-[#137333]">
        <ShieldCheck className="h-3.5 w-3.5" />
        Verified{date ? ` · ${date}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-xs font-medium text-[#b06000]">
      Pending Audit
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ tag: ProvenanceTag }> = ({ tag }) => {
  if (tag === 'VERIFIED_FDA_PRECEDENT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-xs font-medium text-[#1967d2]">
        <BookOpen className="h-3.5 w-3.5" />
        Verified FDA Precedent
      </span>
    );
  }
  if (tag === 'ILLUSTRATIVE_COMPOSITE_SCENARIO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#f3e8fd] px-2.5 py-0.5 text-xs font-medium text-[#7627bb]">
        <FlaskConical className="h-3.5 w-3.5" />
        Illustrative Industry Scenario
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f4f9] px-2.5 py-0.5 text-xs font-medium text-[#444746]">
      Official Guidance
    </span>
  );
};

// Calm Google Material Design 3 Tonal Modality Pills
const MODALITY_COLORS: Record<string, string> = {
  'Small Molecule': 'bg-[#e8f0fe] text-[#1967d2]',
  mAb: 'bg-[#e4f7fb] text-[#007b83]',
  ADC: 'bg-[#fce8e6] text-[#c5221f]',
  'BsAb / TCE': 'bg-[#f3e8fd] text-[#7627bb]',
  Radiopharmaceutical: 'bg-[#fef7e0] text-[#b06000]',
  Oligonucleotide: 'bg-[#e6f4ea] text-[#137333]',
  'Cell & Gene Therapy': 'bg-[#e8f0fe] text-[#0b57d0]',
};

export const ModalityPill: React.FC<{ modality: string }> = ({ modality }) => {
  const cls = MODALITY_COLORS[modality] ?? 'bg-[#f0f4f9] text-[#444746]';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {modality}
    </span>
  );
};
