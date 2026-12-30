import React from 'react';
import {
  ArrowRight,
  BookMarked,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { assignmentCatalog, hasAssignment } from '@library/assignments/catalog';
import type { DevelopmentPhase } from '@library/schema/schemas';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS, type TrackId } from '@web/data/curriculumTracks';
import { CompetencyRadarPanel } from '@web/components/CompetencyRadarPanel';
import type { LearningProfile } from '@web/utils/learningProfile';

const PHASES: DevelopmentPhase[] = [
  'Pre-IND / FIH',
  'Phase 1',
  'Phase 1b / 2',
  'Phase 2b / 3',
  'NDA / BLA Filing',
  'Post-Marketing',
];

interface LifecycleMapViewProps {
  completedCaseIds: string[];
  profile: LearningProfile;
  onImportProfile: (next: LearningProfile) => boolean;
  backup?: LearningProfile;
  onOpenCase: (caseId: string, act?: number, question?: string) => void;
  onOpenCatalog: (opts?: { track?: TrackId | 'ALL'; phase?: DevelopmentPhase | 'ALL' }) => void;
  onLaunchCampaign: () => void;
  onNavigateTab: (tab: 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault') => void;
}

export const LifecycleMapView: React.FC<LifecycleMapViewProps> = ({
  completedCaseIds,
  profile,
  onImportProfile,
  backup,
  onOpenCase,
  onOpenCatalog,
  onLaunchCampaign,
  onNavigateTab,
}) => {
  const progressPct = Math.round((completedCaseIds.length / Math.max(LIBRARY_COUNTS.cases, 1)) * 100);

  return (
    <div className="space-y-10">
      {/* Google Material Design 3 Editorial Light Hero — Calm, Airy, Authoritative */}
      <section className="rounded-[28px] border border-[#dadce0] bg-[#f0f4f9] p-7 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#1967d2] shadow-sm ring-1 ring-[#dadce0]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#137333]" />
              US Pharma Clinical Pharmacology & Pharmacometrics Studio
            </div>

            <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight text-[#1f1f1f] sm:text-[34px] sm:leading-[1.2]">
              从 Pre-IND 到 FDA Filing：
              <br className="hidden sm:block" />
              美国药企临床药理与定量药理实战平台
            </h1>

            <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#444746]">
              整合 <strong className="font-semibold text-[#1f1f1f]">{LIBRARY_COUNTS.cases} 个分类分级旗舰实战案例（含 8 课 Track 0 入门阶梯与 45 课 Pre-IND/FIH 专题）</strong>、
              <strong className="font-semibold text-[#1f1f1f]">{LIBRARY_COUNTS.simulators} 套交互模拟器与 {LIBRARY_COUNTS.clinic} 套 PMx 脏数据/NONMEM 排错工坊</strong>、
              <strong className="font-semibold text-[#1f1f1f]">
                {LIBRARY_COUNTS.guidances} 份权威 FDA/ICH/EMA 指南与 {LIBRARY_COUNTS.precedents} 项审评与历史案例
              </strong>
              ，以及 <strong className="font-semibold text-[#1f1f1f]">9 原型 × 8 阶段新药研发定量模拟盘（Campaign War Room）</strong>——从入门基石到 FDA 上市申报一站贯通。
            </p>

            {/* Google Material 3 Pill Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onLaunchCampaign}
                className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#1557b0] hover:shadow-md"
              >
                <Gamepad2 className="h-4 w-4" />
                启动新药研发模拟盘
              </button>
              <button
                onClick={() => onOpenCatalog({ track: 'ALL', phase: 'ALL' })}
                className="inline-flex items-center gap-2 rounded-full bg-[#d3e3fd] px-5 py-2.5 text-sm font-medium text-[#041e49] transition hover:bg-[#c2d8fc]"
              >
                <FolderKanban className="h-4 w-4 text-[#0b57d0]" />
                浏览分类案例库 ({LIBRARY_COUNTS.cases})
              </button>
              <button
                onClick={() => onNavigateTab('sandbox')}
                className="inline-flex items-center gap-2 rounded-full border border-[#dadce0] bg-white px-5 py-2.5 text-sm font-medium text-[#1f1f1f] transition hover:bg-[#f8f9fa]"
              >
                <FlaskConical className="h-4 w-4 text-[#1967d2]" />
                定量实验室 ({LIBRARY_COUNTS.simulators} 引擎)
              </button>
            </div>
          </div>

          {/* Clean Google Cloud-style Flat Metric Tiles */}
          <div className="grid grid-cols-2 gap-3.5 lg:col-span-5">
            <StatTile label="分类旗舰案例" value={`${LIBRARY_COUNTS.cases}`} sub={`${CURRICULUM_TRACKS.length} 大路线 · 入门至 Principal`} accent="text-[#1a73e8]" />
            <StatTile label="交互定量引擎" value={String(LIBRARY_COUNTS.simulators)} sub={String(LIBRARY_COUNTS.numericalChecks) + " 项数值对照 · " + LIBRARY_COUNTS.clinic + " 道排错题"} accent="text-[#007b83]" />
            <StatTile label="FDA / ICH / EMA 指南" value={`${LIBRARY_COUNTS.guidances}`} sub={"全库 " + LIBRARY_COUNTS.citations + " 条引文记录"} accent="text-[#137333]" />
            <StatTile label="审评与历史先例" value={`${LIBRARY_COUNTS.precedents}`} sub={`${LIBRARY_COUNTS.playbooks} 大职能协作剧本`} accent="text-[#7627bb]" />
          </div>
        </div>

        {/* Clean Minimal Progress Bar */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#dadce0] pt-4 text-xs text-[#444746]">
          <div className="flex items-center gap-2">
            <span>整体课程掌握进度</span>
            <span className="font-mono font-semibold text-[#1f1f1f]">
              {completedCaseIds.length} / {LIBRARY_COUNTS.cases} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#dadce0]/80">
            <div
              className="h-full rounded-full bg-[#1a73e8] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Google Cloud / Vertex AI-Style Elevated Feature Card for Campaign War Room */}
      <section className="rounded-[24px] border border-[#dadce0] border-l-4 border-l-[#1a73e8] bg-white p-6 shadow-m3-1 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-9">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fe] px-3 py-1 text-[11px] font-semibold text-[#1967d2]">
                Campaign War Room
              </span>
              <span className="text-xs font-medium text-[#5f6368]">
                9 大市场竞品原型 · 8 阶段全链路因果叠加 · PMx 诊断/CTS · USPI 标审 · 双管线组合博弈
              </span>
            </div>

            <h2 className="font-display text-xl font-semibold tracking-tight text-[#1f1f1f]">
              新药研发定量模拟盘（Causal + PMx Diagnostics + USPI Redline War Room）
            </h2>

            <p className="text-[13.5px] leading-relaxed text-[#444746]">
              覆盖全 7 大模态与肿瘤/自免/CNS/心代/抗感染 9 大原型（支持双管线组合模式与战报 JSON 导出导入）：多物种 PK → GLP TK → SAD/MAD + Backfill → PopPK 诊断工坊（条件数 κ · η/ε-Shrinkage · NPDE · Beal M3）→ 跨部门危机 → 虚拟 Ph3 CTS 贝叶斯确信度 → 48h FDA IR 与 USPI 标审红线挑错。
            </p>

            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5">
                <div className="text-xs font-semibold text-[#1f1f1f]">01 · 新队列 PopPK 失配诊断</div>
                <p className="mt-1 text-xs leading-relaxed text-[#5f6368]">
                  检视 DV vs PRED 与 CWRES 残差，排查剂型/食物/酶抑/CRO 偏倚并观察 ΔOFV 跃降。
                </p>
              </div>
              <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5">
                <div className="text-xs font-semibold text-[#1f1f1f]">02 · CMC 剂型切换与桥接</div>
                <p className="mt-1 text-xs leading-relaxed text-[#5f6368]">
                  FFP 库存告急切商业片，定量权衡 rBA + PopPK 池化、盲换暴露偏移与重产延期。
                </p>
              </div>
              <div className="rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5">
                <div className="text-xs font-semibold text-[#1f1f1f]">03 · 采血容差与 USPI 红线</div>
                <p className="mt-1 text-xs leading-relaxed text-[#5f6368]">
                  评估 Actual vs Nominal 时间对 Cmax/Shrinkage 的影响，并在终局逐条审核 USPI 草案。
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2.5 lg:col-span-3">
            <button
              onClick={onLaunchCampaign}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1a73e8] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#1557b0] hover:shadow-md"
            >
              立即进入模拟盘
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="text-center text-[11px] text-[#5f6368]">
              支持自定义随机种子 · 终局揭晓隐藏真值与多学科成绩单
            </div>
          </div>
        </div>
      </section>

      {/* Personal 6-Dimension Competency Radar & Wrong-Answer Notebook */}
      <CompetencyRadarPanel
        profile={profile}
        onImportProfile={onImportProfile}
        backup={backup}
        onOpenCase={onOpenCase}
        onOpenTrack={(trackId) => onOpenCatalog({ track: trackId, phase: 'ALL' })}
        onLaunchCampaign={onLaunchCampaign}
      />

      {/* Curated Learning Tracks — Calm Editorial Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1f1f1f]">
              十三大核心专题学习路线（含 Track 0 入门阶梯与四大 Pre-IND / FIH 专项路线）
            </h2>
            <p className="mt-0.5 text-xs text-[#5f6368]">
              全部 {LIBRARY_COUNTS.cases} 个实战案例按专业模块整合至 {CURRICULUM_TRACKS.length} 大专题（Track 0 覆盖 8 课中级入门基石，Track 1–4 深度覆盖 FIH 转化，Track 12 覆盖 12 课核心 PMx 建模大师课）。
            </p>
          </div>
          <button
            onClick={() => onOpenCatalog({ track: 'ALL', phase: 'ALL' })}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#1967d2] transition hover:bg-[#e8f0fe]"
          >
            查看全部 {LIBRARY_COUNTS.cases} 课分类目录
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <details id="assignments" className="rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer font-semibold text-pharma-800">
            专题独立作业 · {CURRICULUM_TRACKS.length} 份主作业与迁移题
          </summary>
          <p className="my-3 text-sm text-slate-600">选择专题进入第五幕，下载数据、完成作品，再对照参考答案自评。</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CURRICULUM_TRACKS.map(track => {
              const id = track.caseIds.find(hasAssignment);
              return id && <button key={id} className="rounded-lg bg-pharma-50 p-3 text-left text-sm text-pharma-900 hover:bg-pharma-100"
                onClick={() => onOpenCase(id, 5)}>
                <span className="block text-xs">{track.shortTitleZh}</span>
                <strong>{id} · {assignmentCatalog[id][0]}</strong>
              </button>;
            })}
          </div>
        </details>

        <div className="grid gap-4 md:grid-cols-2">
          {CURRICULUM_TRACKS.map((track) => {
            const done = track.caseIds.filter((id) => completedCaseIds.includes(id)).length;
            const pct = Math.round((done / track.caseIds.length) * 100);
            return (
              <div
                key={track.id}
                onClick={() => onOpenCatalog({ track: track.id, phase: 'ALL' })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onOpenCatalog({ track: track.id, phase: 'ALL' })}
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#dadce0] bg-white p-5 transition duration-200 hover:border-[#a8c7fa] hover:shadow-m3-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${track.badgeColor}`}>
                      {track.shortTitleZh}
                    </span>
                    <span className="font-mono text-xs text-[#5f6368]">
                      {done}/{track.caseIds.length}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-[15px] font-semibold leading-snug text-[#1f1f1f] transition group-hover:text-[#1967d2]">
                    {track.titleZh}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] text-[#5f6368]">{track.titleEn}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#444746]">{track.descriptionZh}</p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-[#e8eaed] pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {track.caseIds.map((id) => (
                        <span
                          key={id}
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium ${
                            completedCaseIds.includes(id)
                              ? 'bg-[#e6f4ea] text-[#137333]'
                              : 'bg-[#f0f4f9] text-[#444746]'
                          }`}
                        >
                          {id}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1967d2] transition group-hover:translate-x-0.5">
                      进入路线
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[#e8eaed]">
                    <div
                      className="h-full rounded-full bg-[#1a73e8] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Drug Development Lifecycle Quick Navigation */}
      <section className="rounded-[24px] border border-[#dadce0] bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#1967d2]" />
            <h2 className="font-display text-sm font-semibold text-[#1f1f1f]">
              按新药研发全生命周期快速直达
            </h2>
          </div>
          <button
            onClick={() => onNavigateTab('vault')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[#1967d2] transition hover:bg-[#e8f0fe]"
          >
            <BookMarked className="h-3.5 w-3.5" />
            查阅 {LIBRARY_COUNTS.guidances} 份 FDA/ICH 指南与 {LIBRARY_COUNTS.precedents} 项先例
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {PHASES.map((phase, idx) => {
            const count = CASE_SUMMARIES.filter((c) => c.phases.includes(phase)).length;
            return (
              <button
                key={phase}
                onClick={() => onOpenCatalog({ track: 'ALL', phase })}
                className="group flex flex-col items-start rounded-2xl border border-[#e8eaed] bg-[#f8f9fa] p-3.5 text-left transition hover:border-[#a8c7fa] hover:bg-[#e8f0fe]/50"
              >
                <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#5f6368]">
                  Stage 0{idx + 1}
                </span>
                <span className="mt-1 text-xs font-semibold text-[#1f1f1f] group-hover:text-[#1967d2]">
                  {phase}
                </span>
                <span className="mt-2 inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#444746] ring-1 ring-[#dadce0]">
                  {count} 案例
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

const StatTile: React.FC<{ label: string; value: string; sub: string; accent: string }> = ({
  label,
  value,
  sub,
  accent,
}) => (
  <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-sm">
    <div className="text-xs font-medium text-[#5f6368]">{label}</div>
    <div className={`mt-1.5 font-display text-[28px] font-semibold leading-none ${accent}`}>
      {value}
    </div>
    <div className="mt-1.5 text-[11px] text-[#5f6368]">{sub}</div>
  </div>
);
