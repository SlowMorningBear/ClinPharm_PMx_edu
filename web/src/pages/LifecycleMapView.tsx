import React from 'react';
import {
  ArrowRight,
  BookMarked,
  Dices,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DevelopmentPhase } from '@library/schema/schemas';
import { CASE_SUMMARIES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS, type TrackId } from '@web/data/curriculumTracks';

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
  onOpenCatalog: (opts?: { track?: TrackId | 'ALL'; phase?: DevelopmentPhase | 'ALL' }) => void;
  onLaunchCampaign: () => void;
  onNavigateTab: (tab: 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault') => void;
}

export const LifecycleMapView: React.FC<LifecycleMapViewProps> = ({
  completedCaseIds,
  onOpenCatalog,
  onLaunchCampaign,
  onNavigateTab,
}) => {
  const progressPct = Math.round((completedCaseIds.length / Math.max(LIBRARY_COUNTS.cases, 1)) * 100);

  return (
    <div className="space-y-8">
      {/* Executive Hero Banner — Clean Overview without 18-card clutter */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-pharma-950 via-pharma-900 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-200 ring-1 ring-white/15">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              US Pharma Clinical Pharmacology & Pharmacometrics Executive Studio
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              从 Pre-IND 到 FDA Filing：美国药企临床药理与定量药理实战平台
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-200">
              整合 <strong>{LIBRARY_COUNTS.cases} 个分类分级旗舰实战案例</strong>、<strong>32 套双重数学校验交互模拟器</strong>、
              <strong>{LIBRARY_COUNTS.guidances} 份权威 FDA/ICH 指南与 {LIBRARY_COUNTS.precedents} 项真实审评先例</strong>，以及深度升级的 <strong>9 原型 × 8 阶段新药研发定量模拟盘（War Room v4.0）</strong>——从专题研学到真实随机资产跨部门推演一站贯通。
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={onLaunchCampaign}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-sm transition hover:bg-amber-300"
              >
                <Gamepad2 className="h-4 w-4" />
                启动新药研发模拟盘（War Room）
              </button>
              <button
                onClick={() => onOpenCatalog({ track: 'ALL', phase: 'ALL' })}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-400"
              >
                <FolderKanban className="h-4 w-4" />
                浏览分类实战案例库 ({LIBRARY_COUNTS.cases})
              </button>
              <button
                onClick={() => onNavigateTab('sandbox')}
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
              >
                <FlaskConical className="h-4 w-4 text-sky-300" />
                定量实验室 (32 引擎)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-4">
            <StatTile label="分类旗舰案例" value={`${LIBRARY_COUNTS.cases}`} sub="9 大路线 · 全 7 模态" />
            <StatTile label="FDA / ICH 权威指南" value={`${LIBRARY_COUNTS.guidances}`} sub="同步至 2026 最新稿" />
            <StatTile label="真实 FDA 审评先例" value={`${LIBRARY_COUNTS.precedents}`} sub="含 NDA/BLA 与 ODAC" />
            <StatTile label="跨部门实战剧本" value={`${LIBRARY_COUNTS.playbooks}`} sub="6 大核心职能部门" />
          </div>
        </div>

        {/* Learning progress bar */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Sparkles className="h-4 w-4 text-amber-300" />
            整体课程掌握进度：已完成{' '}
            <strong className="text-white">
              {completedCaseIds.length} / {LIBRARY_COUNTS.cases}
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

      {/* Flagship Spotlight: Interactive Quantitative Campaign Simulator ("模拟盘") */}
      <section className="rounded-2xl border border-amber-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-md">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2.5 lg:col-span-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/30">
              <Dices className="h-3.5 w-3.5" />
              WAR ROOM v4.0 · 9 大竞品原型 · 8 阶段全链路因果叠加 + PMx 诊断/CTS + USPI 标审 + 组合博弈
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              新药研发定量模拟盘 v4.0（Causal + PMx Diagnostics + USPI Redline War Room）
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              覆盖全部 7 大模态与肿瘤/自免/CNS/心代/抗感染 <strong>9 大竞品原型</strong>（支持双管线组合模式 & 战报 JSON 导入导出）：多物种 PK ↔ GLP TK ↔ SAD/MAD + Backfill ↔ <strong>PopPK 诊断工坊（κ · η/ε-Shrinkage · NPDE · Beal M3）</strong> ↔ 跨部门危机 ↔ <strong>虚拟 Ph3 CTS 贝叶斯确信度</strong> ↔ <strong>48h FDA IR + USPI 标审红线挑错</strong>！
            </p>
            <div className="grid gap-2 pt-1 text-[11px] text-slate-200 sm:grid-cols-3">
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/10">
                <strong className="text-amber-300">① 新队列 PopPK 失配</strong>
                <div className="mt-0.5 text-slate-300">实时检视 DV vs PRED 与 CWRES 残差，排查剂型/食物/酶抑制/CRO 偏倚并观察 ΔOFV 暴跌！</div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/10">
                <strong className="text-amber-300">② CMC 突停 FFP 剂型</strong>
                <div className="mt-0.5 text-slate-300">库存告急被迫切商业片，权衡 rBA+PopPK 池化、盲换风险与重产停摆！</div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5 ring-1 ring-white/10">
                <strong className="text-amber-300">③ ClinOps 放宽采血窗</strong>
                <div className="mt-0.5 text-slate-300">蒙特卡洛仿真 Actual Time vs Nominal Time 对 Cmax 偏倚与 η-Shrinkage 的真实冲击！</div>
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2.5 lg:col-span-4">
            <button
              onClick={onLaunchCampaign}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow transition hover:bg-amber-300"
            >
              <Gamepad2 className="h-4 w-4" />
              立即进入定量模拟盘
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="text-center text-[11px] text-slate-400">
              支持自由切换随机种子 · 终局揭晓隐藏真值与 FDA 多学科审评成绩单
            </div>
          </div>
        </div>
      </section>

      {/* 4 Curated Learning Tracks (Clean Categorized Entry — NO 18-card wall!) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              九大核心专题学习路线（点击路线进入对应分类案例目录）
            </h2>
            <p className="text-xs text-slate-500">
              全部 {LIBRARY_COUNTS.cases} 个实战案例按专业模块整合至九大专题（含 Track 9 核心 PMx 建模大师课 10 讲），保持母页清爽高效，方便按需精准研学。
            </p>
          </div>
          <button
            onClick={() => onOpenCatalog({ track: 'ALL', phase: 'ALL' })}
            className="inline-flex items-center gap-1 text-xs font-semibold text-pharma-700 hover:text-pharma-900"
          >
            查看全部 {LIBRARY_COUNTS.cases} 课分类目录
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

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
                className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-pharma-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${track.badgeColor}`}
                    >
                      {track.shortTitleZh}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {done}/{track.caseIds.length} 已完成
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900 group-hover:text-pharma-700">
                    {track.titleZh}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">{track.titleEn}</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{track.descriptionZh}</p>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {track.caseIds.map((id) => (
                        <span
                          key={id}
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            completedCaseIds.includes(id)
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {id}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-pharma-700 group-hover:translate-x-0.5 transition">
                      进入该路线
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-pharma-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compact Drug Development Lifecycle Quick Jump */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-pharma-600" />
            <h2 className="text-sm font-bold text-slate-900">
              按新药研发全生命周期快速直达（点击阶段跳转对应分类目录）
            </h2>
          </div>
          <button
            onClick={() => onNavigateTab('vault')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-pharma-700"
          >
            <BookMarked className="h-3.5 w-3.5" />
            查阅 {LIBRARY_COUNTS.guidances} 份 FDA/ICH 指南与 {LIBRARY_COUNTS.precedents} 项真品先例
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {PHASES.map((phase, idx) => {
            const count = CASE_SUMMARIES.filter((c) => c.phases.includes(phase)).length;
            return (
              <button
                key={phase}
                onClick={() => onOpenCatalog({ track: 'ALL', phase })}
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-pharma-400 hover:bg-pharma-50/50"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Stage 0{idx + 1}
                </span>
                <span className="mt-0.5 text-xs font-bold text-slate-800 group-hover:text-pharma-800">
                  {phase}
                </span>
                <span className="mt-1.5 inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                  {count} 个实战案例 →
                </span>
              </button>
            );
          })}
        </div>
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
