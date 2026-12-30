import React, { useMemo } from 'react';
import type { CatalogFilters } from '@web/utils/hashRouter';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  Search,
  Users,
} from 'lucide-react';
import type { DevelopmentPhase, Modality } from '@library/schema/schemas';
import { CASE_SUMMARIES, type CaseSummary } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS, type TrackId } from '@web/data/curriculumTracks';
import { ModalityPill, VerificationBadge } from '@web/components/Badges';

export type CatalogGroupBy = 'TRACK' | 'PHASE' | 'MODALITY' | 'TA';

const PHASES: DevelopmentPhase[] = [
  'Pre-IND / FIH',
  'Phase 1',
  'Phase 1b / 2',
  'Phase 2b / 3',
  'NDA / BLA Filing',
  'Post-Marketing',
];

const MODALITIES: Modality[] = [
  'Small Molecule',
  'mAb',
  'ADC',
  'BsAb / TCE',
  'Radiopharmaceutical',
  'Oligonucleotide',
  'Cell & Gene Therapy',
];

interface CaseCatalogViewProps {
  completedCaseIds: string[];
  filters: CatalogFilters;
  onFiltersChange: (filters: CatalogFilters) => void;
  searchQuery: string;
  onSearch: (value: string) => void;
  onSelectCase: (caseId: string) => void;
}

export const CaseCatalogView: React.FC<CaseCatalogViewProps> = ({
  completedCaseIds, filters, onFiltersChange, searchQuery, onSearch, onSelectCase,
}) => {
  const { track: selectedTrack = 'ALL', phase: selectedPhase = 'ALL',
    modality: selectedModality = 'ALL', onlyIncomplete = false } = filters;
  const groupBy = filters.group ?? (selectedPhase !== 'ALL' ? 'PHASE' : 'TRACK');
  const update = (patch: CatalogFilters) => onFiltersChange({ ...filters, group: groupBy, ...patch });

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeTrackObj =
      selectedTrack === 'ALL'
        ? null
        : CURRICULUM_TRACKS.find((t) => t.id === selectedTrack) ?? null;

    return CASE_SUMMARIES.filter((c) => {
      if (activeTrackObj && !activeTrackObj.caseIds.includes(c.id)) return false;
      if (selectedPhase !== 'ALL' && !c.phases.includes(selectedPhase)) return false;
      if (selectedModality !== 'ALL' && c.modality !== selectedModality) return false;
      if (onlyIncomplete && completedCaseIds.includes(c.id)) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.titleZh.toLowerCase().includes(q) ||
        c.titleEn.toLowerCase().includes(q) ||
        c.subtitleZh.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q)) ||
        c.functionalGroups.some((fg) => fg.toLowerCase().includes(q))
      );
    });
  }, [selectedTrack, selectedPhase, selectedModality, onlyIncomplete, searchQuery, completedCaseIds]);

  const sections = useMemo(() => {
    if (groupBy === 'TRACK') {
      return CURRICULUM_TRACKS.map((track) => ({
        key: track.id,
        title: track.shortTitleZh,
        subtitle: `${track.titleEn} — ${track.descriptionZh}`,
        badgeClass: track.badgeColor,
        cases: filteredCases.filter(c => track.caseIds.includes(c.id))
          .sort((a, b) => track.caseIds.indexOf(a.id) - track.caseIds.indexOf(b.id)),
      })).filter((sec) => sec.cases.length > 0);
    }

    if (groupBy === 'PHASE') {
      return PHASES.map((phase, idx) => ({
        key: phase,
        title: `Stage 0${idx + 1} · ${phase}`,
        subtitle: '',
        badgeClass: 'bg-sky-100 text-sky-800 ring-sky-200',
        cases: filteredCases.filter((c) => c.phases.includes(phase)),
      })).filter((sec) => sec.cases.length > 0);
    }

    if (groupBy === 'MODALITY') {
      return MODALITIES.map((mod) => ({
        key: mod,
        title: `药物模态 · ${mod}`,
        subtitle: '',
        badgeClass: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
        cases: filteredCases.filter((c) => c.modality === mod),
      })).filter((sec) => sec.cases.length > 0);
    }

    // Group by Therapeutic Area
    const tas = Array.from(new Set(filteredCases.map((c) => c.therapeuticArea)));
    return tas.map((ta) => ({
      key: ta,
      title: `治疗领域 · ${ta}`,
      subtitle: '',
      badgeClass: 'bg-amber-100 text-amber-800 ring-amber-200',
      cases: filteredCases.filter((c) => c.therapeuticArea === ta),
    }));
  }, [groupBy, filteredCases]);

  const hasFilters =
    selectedTrack !== 'ALL' ||
    selectedPhase !== 'ALL' ||
    selectedModality !== 'ALL' ||
    onlyIncomplete ||
    searchQuery.trim() !== '' || filters.group !== undefined;

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <div className="space-y-3 rounded-2xl border border-[#dadce0] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">
            分类案例库 <span className="text-sm font-normal text-[#5f6368]" role="status">匹配 {filteredCases.length} / {CASE_SUMMARIES.length} 课</span>
          </h1>
          {hasFilters && (
            <button onClick={() => { onFiltersChange({}); onSearch(''); }}
              className="min-h-9 text-sm font-semibold text-[#0b57d0] hover:underline">
              重置筛选
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 basis-full sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5f6368]" />
            <input type="search" aria-label="搜索案例" value={searchQuery} onChange={e => onSearch(e.target.value)}
              placeholder="输入编号或关键词，如 C105、NCA"
              className="min-h-11 w-full rounded-xl border border-[#dadce0] bg-[#f0f4f9] pl-9 pr-2 text-sm" />
          </div>
          <select value={groupBy} aria-label="案例分组" onChange={e => update({ group: e.target.value as CatalogGroupBy })}
            className="min-h-11 rounded-xl border border-[#dadce0] bg-white px-2 text-sm">
            <option value="TRACK">按专题</option>
            <option value="PHASE">按阶段</option>
            <option value="MODALITY">按模态</option>
            <option value="TA">按治疗领域</option>
          </select>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 text-sm">
            <input type="checkbox" checked={onlyIncomplete} onChange={e => update({ onlyIncomplete: e.target.checked })}
              className="h-4 w-4" />
            仅看未完成
          </label>
        </div>
        <details>
          <summary className="cursor-pointer py-1.5 text-sm font-semibold text-[#0b57d0]">
            <Filter className="mr-1 inline-block h-4 w-4" />
            {[selectedTrack === 'ALL' ? '' : CURRICULUM_TRACKS.find(t => t.id === selectedTrack)?.shortTitleZh,
              selectedPhase === 'ALL' ? '' : selectedPhase, selectedModality === 'ALL' ? '' : selectedModality]
              .filter(Boolean).join(' · ') || '筛选专题、阶段或模态'}
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
            <select
              aria-label="专题路线"
              value={selectedTrack}
              onChange={(e) => update({ track: e.target.value as TrackId | 'ALL' })}
              className="min-h-11 w-full min-w-0 rounded-xl border border-[#dadce0] bg-white px-2 text-sm"
            >
              <option value="ALL">全部专题路线 ({CURRICULUM_TRACKS.length})</option>
              {CURRICULUM_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortTitleZh}
                </option>
              ))}
            </select>

            <select
              aria-label="研发阶段"
              value={selectedPhase}
              onChange={(e) => update({ phase: e.target.value as DevelopmentPhase | 'ALL' })}
              className="min-h-11 w-full min-w-0 rounded-xl border border-[#dadce0] bg-white px-2 text-sm"
            >
              <option value="ALL">全部研发阶段 ({PHASES.length})</option>
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="药物模态"
              value={selectedModality}
              onChange={(e) => update({ modality: e.target.value as Modality | 'ALL' })}
              className="min-h-11 w-full min-w-0 rounded-xl border border-[#dadce0] bg-white px-2 text-sm"
            >
              <option value="ALL">全部模态 ({MODALITIES.length})</option>
              {MODALITIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

          </div>
        </details>
      </div>

      {/* Grouped Case Sections */}
      {sections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          当前筛选条件下未匹配到案例，请尝试清空检索词或重置筛选条件。
        </div>
      ) : (
        <div className="space-y-6">
          {sections.map((sec) => {
            const doneCount = sec.cases.filter((c) => completedCaseIds.includes(c.id)).length;
            return (
              <section key={sec.key} className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{sec.title}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${sec.badgeClass}`}
                      >
                        已完成 {doneCount} / {sec.cases.length} 课
                      </span>
                    </div>
                    {sec.subtitle && (
                      <details className="mt-1 text-sm text-slate-600">
                        <summary className="cursor-pointer py-1 text-[#0b57d0]">查看专题介绍</summary>
                        <p className="mt-1 leading-relaxed">{sec.subtitle}</p>
                      </details>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {sec.cases.map((c) => (
                    <CatalogCaseCard
                      key={`${sec.key}-${c.id}`}
                      item={c}
                      completed={completedCaseIds.includes(c.id)}
                      onOpen={() => onSelectCase(c.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

const CatalogCaseCard: React.FC<{
  item: CaseSummary;
  completed: boolean;
  onOpen: () => void;
}> = ({ item, completed, onOpen }) => (
  <button type="button" onClick={onOpen}
    className="group flex min-w-0 cursor-pointer text-left flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-pharma-300 hover:shadow-md"
  >
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-6 w-8 items-center justify-center rounded-md bg-pharma-50 font-mono text-[11px] font-bold text-pharma-700 ring-1 ring-pharma-200">
            {item.id}
          </span>
          <ModalityPill modality={item.modality} />
          {item.wave >= 4 && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              W{item.wave}
            </span>
          )}
        </div>
        {completed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            已完成
          </span>
        ) : (
          <VerificationBadge status={item.verificationStatus} />
        )}
      </div>

      <h3 className="mt-2.5 text-sm font-bold leading-snug text-slate-900 group-hover:text-pharma-700">
        {item.titleZh}
      </h3>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{item.subtitleZh}</p>

      <div className="mt-2.5 flex flex-wrap gap-1">
        {item.phases.map((p) => (
          <span
            key={p}
            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
          >
            {p}
          </span>
        ))}
        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
          {item.therapeuticArea}
        </span>
        {item.issueCount > 0 && (
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200/70">
            +{item.issueCount} 全周期议题
          </span>
        )}
      </div>
    </div>

    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
      <div className="flex items-center gap-3 text-[11px]">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3 text-slate-400" />
          {item.estimatedMinutes} min
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="h-3 w-3 text-slate-400" />
          {item.functionalGroups.length} 部门
        </span>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-pharma-600 transition group-hover:translate-x-0.5">
        进入 5 幕实战
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </div>
  </button>
);
