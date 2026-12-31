import { categoryZh } from '../i18n/catalogLabels';
import { useText } from '../i18n';
import React from 'react';
import { ShieldCheck, FlaskConical, BookOpen, Sparkles } from 'lucide-react';
import type {
  Modality,
  Guidance,
  VerificationStatus,
  ProvenanceTag,
  IssueProvenance,
} from '@library/schema/schemas';

const guidanceStatusZh: Record<Guidance['status'], string> = {
  Final: '终稿',
  Draft: '草案',
  'Final Q&A': '问答终稿',
  'Program overview': '项目简介',
};

export const GuidanceStatus = ({ status }: { status: Guidance['status'] }) => {
  const t = useText();
  return <>{t(guidanceStatusZh[status], status)}</>;
};

export const IssueProvenanceBadge: React.FC<{
  tag: IssueProvenance;
  compact?: boolean;
}> = ({ tag, compact = false }) => {
  const t = useText();
  if (tag === 'TEACHING_ADAPTATION') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
        <ShieldCheck className="h-3 w-3 shrink-0" />
        {compact ? t('教学改写', 'Teaching adaptation') : t('教学改写 · 详见背景资料', 'Teaching adaptation · See background')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-[11px] font-medium text-[#b06000]">
      <Sparkles className="h-3 w-3 shrink-0" />
      {compact ? t('假设推演', 'Hypothetical') : t('假设推演 · 课堂情景', 'Hypothetical classroom scenario')}
    </span>
  );
};

export const VerificationBadge: React.FC<{
  status: VerificationStatus;
  date?: string;
}> = ({ status, date }) => {
  const t = useText();
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2.5 py-0.5 text-xs font-medium text-[#137333]">
        <ShieldCheck className="h-3.5 w-3.5" />
        {t('历史复核', 'Previously reviewed')}{date ? ` · ${date}` : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef7e0] px-2.5 py-0.5 text-xs font-medium text-[#b06000]">
      {t('待核查', 'Pending review')}
    </span>
  );
};

export const ProvenanceBadge: React.FC<{ tag: ProvenanceTag }> = ({ tag }) => {
  const t = useText();
  if (tag === 'VERIFIED_FDA_PRECEDENT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f0fe] px-2.5 py-0.5 text-xs font-medium text-[#1967d2]">
        <BookOpen className="h-3.5 w-3.5" />
        {t('审评与历史资料', 'Regulatory reviews and historical sources')}
      </span>
    );
  }
  if (tag === 'ILLUSTRATIVE_COMPOSITE_SCENARIO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#f3e8fd] px-2.5 py-0.5 text-xs font-medium text-[#7627bb]">
        <FlaskConical className="h-3.5 w-3.5" />
        {t('行业情景示例', 'Illustrative industry scenario')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#f0f4f9] px-2.5 py-0.5 text-xs font-medium text-[#444746]">
      {t('官方指南', 'Official guidance')}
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

export const ModalityPill: React.FC<{ modality: Modality }> = ({ modality }) => {
  const t = useText();
  const cls = MODALITY_COLORS[modality] ?? 'bg-[#f0f4f9] text-[#444746]';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {t(categoryZh[modality], modality)}
    </span>
  );
};
