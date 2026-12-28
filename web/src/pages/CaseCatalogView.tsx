import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  FolderKanban,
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
  initialTrack?: TrackId | 'ALL';
  initialPhase?: DevelopmentPhase | 'ALL';
  onSelectCase: (caseId: string) => void;
}

export const CaseCatalogView: React.FC<CaseCatalogViewProps> = ({
  completedCaseIds,
  initialTrack = 'ALL',
  initialPhase = 'ALL',
  onSelectCase,
}) => {
  const [groupBy, setGroupBy] = useState<CatalogGroupBy>(
    initialPhase !== 'ALL' ? 'PHASE' : 'TRACK'
  );
  const [selectedTrack, setSelectedTrack] = useState<TrackId | 'ALL'>(initialTrack);
  const [selectedPhase, setSelectedPhase] = useState<DevelopmentPhase | 'ALL'>(initialPhase);
  const [selectedModality, setSelectedModality] = useState<Modality | 'ALL'>('ALL');
  const [onlyIncomplete, setOnlyIncomplete] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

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
        title: track.titleZh,
        subtitle: `${track.titleEn} — ${track.descriptionZh}`,
        badgeClass: track.badgeColor,
        cases: filteredCases.filter((c) => track.caseIds.includes(c.id)),
      })).filter((sec) => sec.cases.length > 0);
    }

    if (groupBy === 'PHASE') {
      return PHASES.map((phase, idx) => ({
        key: phase,
        title: `Stage 0${idx + 1} · ${phase}`,
        subtitle: `覆盖处于 ${phase} 关键节点的核心临床药理与定量药理决策场景`,
        badgeClass: 'bg-sky-100 text-sky-800 ring-sky-200',
        cases: filteredCases.filter((c) => c.phases.includes(phase)),
      })).filter((sec) => sec.cases.length > 0);
    }

    if (groupBy === 'MODALITY') {
      return MODALITIES.map((mod) => ({
        key: mod,
        title: `药物模态 · ${mod}`,
        subtitle: `针对 ${mod} 特有生物机制与 FDA 审评要点的深度案例集合`,
        badgeClass: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
        cases: filteredCases.filter((c) => c.modality === mod),
      })).filter((sec) => sec.cases.length > 0);
    }

    // Group by Therapeutic Area
    const tas = Array.from(new Set(filteredCases.map((c) => c.therapeuticArea)));
    return tas.map((ta) => ({
      key: ta,
      title: `治疗领域 · ${ta}`,
      subtitle: `${ta} 领域典型美企临床药理与监管博弈实战案例`,
      badgeClass: 'bg-amber-100 text-amber-800 ring-amber-200',
      cases: filteredCases.filter((c) => c.therapeuticArea === ta),
    }));
  }, [groupBy, filteredCases]);

  const hasFilters =
    selectedTrack !== 'ALL' ||
    selectedPhase !== 'ALL' ||
    selectedModality !== 'ALL' ||
    onlyIncomplete ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Header & Grouping Controls — Google Material 3 */}
      <div className="space-y-4 rounded-[24px] border border-[#dadce0] bg-white p-6 shadow-m3-1">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1967d2]">
              <FolderKanban className="h-4 w-4" />
              Structured Case Curriculum · 全 {CASE_SUMMARIES.length} 课分类课程库
            </div>
            <h1 className="mt-1 font-display text-xl font-semibold text-[#1f1f1f]">
              分类实战案例目录（12 大专题路线 · 6 研发阶段 · 7 药物模态）
            </h1>
            <p className="mt-1 text-xs text-[#5f6368]">
              全部 {CASE_SUMMARIES.length} 个旗舰案例均通过独立事实核查官审查（Verified），覆盖小分子、PROTAC、共价抑制剂、环肽、单抗、FcRn、生物类似药、ADC、CD3 双抗、β/α 核药、siRNA、鞘内 ASO、mRNA-LNP、CRISPR 与 CAR-T/AAV。
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#f0f4f9] p-1">
            {(
              [
                { id: 'TRACK', label: '按 12 大专题' },
                { id: 'PHASE', label: '按 6 阶段' },
                { id: 'MODALITY', label: '按 7 模态' },
                { id: 'TA', label: '按治疗领域' },
              ] as Array<{ id: CatalogGroupBy; label: string }>
            ).map((btn) => (
              <button
                key={btn.id}
                onClick={() => setGroupBy(btn.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  groupBy === btn.id
                    ? 'bg-[#1a73e8] text-white shadow-sm'
                    : 'text-[#444746] hover:text-[#1f1f1f]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search + Filter Controls */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#5f6368]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="检索案例关键词（MCP-Mod、Rhodin、Khoury、OIP、PROTAC、UGT1A1...）"
              className="w-full rounded-full border border-[#dadce0] bg-[#f0f4f9] py-2 pl-10 pr-4 text-xs text-[#1f1f1f] outline-none transition focus:border-[#1a73e8] focus:bg-white focus:ring-2 focus:ring-[#1a73e8]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-7">
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value as TrackId | 'ALL')}
              className="rounded-full border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#444746] outline-none focus:border-[#1a73e8]"
            >
              <option value="ALL">全部专题路线 ({CURRICULUM_TRACKS.length})</option>
              {CURRICULUM_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortTitleZh}
                </option>
              ))}
            </select>

            <select
              value={selectedPhase}
              onChange={(e) => setSelectedPhase(e.target.value as DevelopmentPhase | 'ALL')}
              className="rounded-full border border-[#dadce0] bg-white px-3.5 py-2 text-xs font-medium text-[#444746] outline-none focus:border-[#1a73e8]"
            >
              <option value="ALL">全部研发阶段 (6)</option>
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={selectedModality}
              onChange={(e) => setSelectedModality(e.target.value as Modality | 'ALL')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 outline-none focus:border-pharma-500"
            >
              <option value="ALL">全部模态 (7)</option>
              {MODALITIES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyIncomplete}
                onChange={(e) => setOnlyIncomplete(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-pharma-600"
              />
              仅看未完成
            </label>

            {hasFilters && (
              <button
                onClick={() => {
                  setSelectedTrack('ALL');
                  setSelectedPhase('ALL');
                  setSelectedModality('ALL');
                  setOnlyIncomplete(false);
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-pharma-600 hover:text-pharma-800"
              >
                <Filter className="h-3 w-3" />
                重置筛选
              </button>
            )}
          </div>
        </div>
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
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{sec.title}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${sec.badgeClass}`}
                      >
                        {sec.cases.length} 课 · 已掌握 {doneCount}/{sec.cases.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{sec.subtitle}</p>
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
  <div
    onClick={onOpen}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-pharma-300 hover:shadow-md"
  >
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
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

    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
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
  </div>
);
