import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  FlaskConical,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { CaseModule, DevelopmentPhase, Modality } from '@library/schema/schemas';
import { CASES, GUIDANCES, PLAYBOOKS, PRECEDENTS } from '@web/data/libraryBundle';
import { ModalityPill, VerificationBadge } from '@web/components/Badges';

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

interface LifecycleMapViewProps {
  completedCaseIds: string[];
  onSelectCase: (caseId: string) => void;
  onNavigateTab: (tab: 'map' | 'studio' | 'sandbox' | 'vault') => void;
}

export const LifecycleMapView: React.FC<LifecycleMapViewProps> = ({
  completedCaseIds,
  onSelectCase,
  onNavigateTab,
}) => {
  const [selectedPhase, setSelectedPhase] = useState<string>('ALL');
  const [selectedModality, setSelectedModality] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CASES.filter((c) => {
      const phaseOk =
        selectedPhase === 'ALL' || c.phases.includes(selectedPhase as DevelopmentPhase);
      const modOk = selectedModality === 'ALL' || c.modality === selectedModality;
      const queryOk =
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.titleZh.toLowerCase().includes(q) ||
        c.titleEn.toLowerCase().includes(q) ||
        c.subtitleZh.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q)) ||
        c.functionalGroups.some((fg) => fg.toLowerCase().includes(q));
      return phaseOk && modOk && queryOk;
    });
  }, [selectedPhase, selectedModality, searchQuery]);

  const progressPct = Math.round((completedCaseIds.length / Math.max(CASES.length, 1)) * 100);

  return (
    <div className="space-y-8">
      {/* Executive Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-pharma-950 via-pharma-900 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-200 ring-1 ring-white/15">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              US Pharma Clinical Pharmacology & Pharmacometrics Executive Studio
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              从 FIH 到 NDA/BLA：美国药企临床药理与定量药理实战交互课程
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-200">
              每个模块均以真实美企研发危机（FDA IR、EOP1/EOP2 博弈、跨部门冲突）开场，结合经过 Python
              与 TypeScript 双重校验的交互式 PK/PD/E-R/剂量学模拟器、2024–2026 最新 FDA/ICH
              权威指南与真实审评先例，助您打通科学深度与跨部门实战落地。
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onSelectCase(CASES[0]?.id ?? 'C01')}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-400"
              >
                开始实战案例学习
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigateTab('sandbox')}
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
              >
                <FlaskConical className="h-4 w-4 text-sky-300" />
                进入定量模拟实验室
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <StatTile label="交互实战案例 (全 12 课)" value={`${CASES.length}`} sub="覆盖全部 7 大 Modality" />
            <StatTile label="FDA / ICH 权威指南" value={`${GUIDANCES.length}`} sub="同步至 2026 ICH M15" />
            <StatTile label="真实 FDA 审评先例" value={`${PRECEDENTS.length}`} sub="含 NDA/BLA 与 PMR" />
            <StatTile label="跨部门实战剧本" value={`${PLAYBOOKS.length}`} sub="6 大核心职能部门" />
          </div>
        </div>

        {/* Learning progress bar */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Sparkles className="h-4 w-4 text-amber-300" />
            学习掌握进度：已完成{' '}
            <strong className="text-white">
              {completedCaseIds.length} / {CASES.length}
            </strong>{' '}
            个旗舰案例 ({progressPct}%)
          </div>
          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Interactive Lifecycle Pipeline Filter Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-pharma-600" />
            <h2 className="text-sm font-bold text-slate-900">
              药物研发全生命周期导航（点击阶段快速筛选）
            </h2>
          </div>
          {(selectedPhase !== 'ALL' || selectedModality !== 'ALL' || searchQuery.trim() !== '') && (
            <button
              onClick={() => {
                setSelectedPhase('ALL');
                setSelectedModality('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-pharma-600 hover:text-pharma-800"
            >
              清除全部筛选
            </button>
          )}
        </div>

        <div className="mb-4 relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="快速检索案例关键词（如 MABEL、Project Optimus、ICH M12、QTc、CAR-T、Biostats、Pluvicto）..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-pharma-500 focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {PHASES.map((phase, idx) => {
            const count = CASES.filter((c) => c.phases.includes(phase)).length;
            const active = selectedPhase === phase;
            return (
              <button
                key={phase}
                onClick={() => setSelectedPhase(active ? 'ALL' : phase)}
                className={`group flex flex-col items-start rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-pharma-500 bg-pharma-50 ring-2 ring-pharma-500/20'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Stage 0{idx + 1}
                </span>
                <span
                  className={`mt-0.5 text-xs font-bold ${
                    active ? 'text-pharma-800' : 'text-slate-800'
                  }`}
                >
                  {phase}
                </span>
                <span className="mt-1.5 inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                  {count} 个实战案例
                </span>
              </button>
            );
          })}
        </div>

        {/* Modality Filter Pills */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            药物模态 (Modality)：
          </span>
          <button
            onClick={() => setSelectedModality('ALL')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedModality === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            全部 ({CASES.length})
          </button>
          {MODALITIES.map((mod) => {
            const count = CASES.filter((c) => c.modality === mod).length;
            const active = selectedModality === mod;
            return (
              <button
                key={mod}
                onClick={() => setSelectedModality(active ? 'ALL' : mod)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-pharma-600 text-white'
                    : count > 0
                    ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    : 'bg-slate-50 text-slate-400 ring-1 ring-slate-200/70'
                }`}
              >
                {mod} {count > 0 ? `(${count})` : '(Wave 2)'}
              </button>
            );
          })}
        </div>
      </section>

      {/* Case Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            全生命周期 × 全模态旗舰实战案例库 ({filteredCases.length})
          </h2>
          <span className="text-xs text-slate-500">
            每项案例包含：职场触发 → 跨部门决策 → 交互模拟器 & 代码 → FDA 博弈 → 话术模板
          </span>
        </div>

        {filteredCases.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            当前筛选条件下暂无 Wave 1 案例（该模态归属 Wave 2 扩展计划，您可点击“清除全部筛选”浏览全部已上线案例，或前往本地知识库查看对应指南与先例）。
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCases.map((c) => (
              <CaseCard
                key={c.id}
                item={c}
                completed={completedCaseIds.includes(c.id)}
                onOpen={() => onSelectCase(c.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string; sub: string }> = ({ label, value, sub }) => (
  <div className="rounded-xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-sm">
    <div className="text-[11px] font-medium text-sky-200">{label}</div>
    <div className="mt-1 font-mono text-2xl font-bold text-white">{value}</div>
    <div className="mt-0.5 text-[10px] text-slate-300">{sub}</div>
  </div>
);

const CaseCard: React.FC<{
  item: CaseModule;
  completed: boolean;
  onOpen: () => void;
}> = ({ item, completed, onOpen }) => (
  <div
    onClick={onOpen}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-pharma-300 hover:shadow-md"
  >
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-9 items-center justify-center rounded-lg bg-pharma-50 font-mono text-xs font-bold text-pharma-700 ring-1 ring-pharma-200">
            {item.id}
          </span>
          <ModalityPill modality={item.modality} />
        </div>
        {completed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            已完成
          </span>
        ) : (
          <VerificationBadge status={item.verificationStatus} />
        )}
      </div>

      <h3 className="mt-3 text-base font-bold leading-snug text-slate-900 group-hover:text-pharma-700">
        {item.titleZh}
      </h3>
      <p className="mt-1 font-mono text-[11px] text-slate-400">{item.titleEn}</p>
      <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-slate-600">{item.subtitleZh}</p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.phases.map((p) => (
          <span
            key={p}
            className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
          >
            {p}
          </span>
        ))}
        <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
          {item.therapeuticArea}
        </span>
      </div>
    </div>

    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          {item.estimatedMinutes} min
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          {item.functionalGroups.length} 部门
        </span>
      </div>
      <span className="inline-flex items-center gap-1 font-semibold text-pharma-600 group-hover:translate-x-0.5 transition">
        进入实战
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </div>
  </div>
);
