import { categoryZh } from '../i18n/catalogLabels';
import { useLanguage, useText } from '../i18n';
import { useLocalized } from '../i18n/content';
import React from 'react';
import { ArrowRight, BookMarked, Layers } from 'lucide-react';
import { assignmentCatalog, englishCatalog, hasAssignment } from '@library/assignments/catalog';
import type { DevelopmentPhase } from '@library/schema/schemas';
import { CASE_SUMMARIES as SOURCE_CASES, LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { CURRICULUM_TRACKS as SOURCE_TRACKS, getTrackForCase, type learningTarget, type TrackId } from '@web/data/curriculumTracks';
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
  target: ReturnType<typeof learningTarget>;
  completedCaseIds: string[];
  profile: LearningProfile;
  onImportProfile: (next: LearningProfile) => boolean;
  backup?: LearningProfile;
  unreadable?: 'corrupt' | 'protected';
  original?: string | null;
  onOpenCase: (caseId: string, act?: number, question?: string) => void;
  onOpenCatalog: (opts?: { track?: TrackId | 'ALL'; phase?: DevelopmentPhase | 'ALL' }) => void;
  onLaunchCampaign: () => void;
  onNavigateTab: (tab: 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault') => void;
}

export const LifecycleMapView: React.FC<LifecycleMapViewProps> = ({
  target,
  completedCaseIds,
  profile,
  onImportProfile,
  backup,
  unreadable,
  original,
  onOpenCase,
  onOpenCatalog,
  onLaunchCampaign,
  onNavigateTab,
}) => {
  const t = useText();
  const language = useLanguage();
  const CASE_SUMMARIES = useLocalized(SOURCE_CASES);
  const CURRICULUM_TRACKS = useLocalized(SOURCE_TRACKS);
  const lesson = CASE_SUMMARIES.find(c => c.id === target.caseId)!;
  const track = useLocalized(getTrackForCase(lesson.id));
  const actions: Record<string, string> = {
    '继续学习': 'Resume', '学习下一课': 'Next lesson', '复习案例': 'Review', '开始第一课': 'Start lesson',
  };
  const lessonNumber = track.caseIds.indexOf(lesson.id) + 1;
  const first = lesson.id === 'C105';
  return (
    <div className="space-y-5">
      <section className="flex items-center justify-between gap-6 rounded-3xl bg-[#e8f0fe] p-5 sm:px-9 sm:py-8">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1967d2]">
            {first ? t('基础概念 · 非房室分析', 'Foundations · Noncompartmental analysis') : track.shortTitleZh}{' · '}
            <span className="inline-block">{t(`第 ${lessonNumber} 课，共 ${track.caseIds.length} 课`, `Lesson ${lessonNumber} of ${track.caseIds.length}`)}</span>
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{t("临床药理与定量药理", "Clinical pharmacology & pharmacometrics")}</h1>
          <p className="mt-3 max-w-2xl text-balance text-base font-semibold leading-relaxed">
            {first ? t('采样 48 小时足以估算终末半衰期吗？', 'Is 48 hours of sampling enough to estimate the terminal half-life?') : lesson.titleZh}
          </p>
          <p className="mt-1 text-pretty text-sm leading-relaxed text-[#444746]">
            {target.label === '继续学习'
              ? t(`回到第 ${target.act} 幕。仅记住本标签页的学习位置，模拟参数和作业草稿不会自动保存。`, `Resume at step ${target.act}. This tab remembers your place. Simulator settings and assignment drafts are not saved automatically.`)
              : t(`先做判断，再用模拟和证据核对结论。约 ${lesson.estimatedMinutes} 分钟。`, `Make a decision, then test it against simulations and evidence. About ${lesson.estimatedMinutes} minutes.`)}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-5">
            <button data-start-lesson onClick={() => onOpenCase(lesson.id, target.act, target.question)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0b57d0] px-3 text-sm sm:px-5 font-semibold text-white hover:bg-[#0842a0]">
              {t(target.label, actions[target.label])} · {lesson.id} <ArrowRight className="h-4 w-4" />
            </button>
            <button onClick={() => onOpenCatalog()} className="min-h-11 text-sm font-semibold text-[#0b57d0] hover:underline">
              {t('全部', 'All')} {LIBRARY_COUNTS.cases} {t('课', 'cases')}
            </button>
          </div>
        </div>
        {first && <ExposureSketch />}
      </section>

      <div className="space-y-3">
        <details id="practice" className="rounded-2xl border border-[#dadce0] bg-white">
          <summary className="cursor-pointer p-4 text-sm font-semibold">
            {t("六维练习记录", "My progress")} <span className="ml-1 font-normal text-[#5f6368]">{t('已完成', 'Completed')} {completedCaseIds.length} / {LIBRARY_COUNTS.cases}{t(' 课', '')}</span>
            <span className="mt-1 block pl-4 text-xs font-normal text-[#5f6368]">{t("查看六维能力雷达图、复习错题或导入档案。", "Review six skill scores, revisit missed questions or import your record.")}</span>
          </summary>
          <CompetencyRadarPanel
            profile={profile}
            onImportProfile={onImportProfile}
            backup={backup}
            unreadable={unreadable}
            original={original}
            onOpenCase={onOpenCase}
            onOpenTrack={(trackId) => onOpenCatalog({ track: trackId, phase: 'ALL' })}
            onLaunchCampaign={onLaunchCampaign}
          />
        </details>
        <details id="assignments" className="rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-sm font-semibold text-pharma-800">
            {t("专题独立作业", "Assignments")} · {CURRICULUM_TRACKS.length} {t("组练习", "task pairs")}
          </summary>
          <p className="my-3 text-sm text-slate-600">{t("每组包含一道主作业和一道迁移题。选择专题进入第 5 幕，下载数据并完成作业，再对照参考答案自评。", "Each pair includes a core task and a chance to apply what you learned to a new problem. Choose a track to open step 5, download the data and check your work against the answer key.")}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CURRICULUM_TRACKS.map(track => {
              const id = track.caseIds.find(hasAssignment);
              return id && <button key={id} className="rounded-lg bg-pharma-50 p-3 text-left text-sm text-pharma-900 hover:bg-pharma-100"
                onClick={() => onOpenCase(id, 5)}>
                <span className="block text-xs">{track.shortTitleZh}</span>
                <strong>{id} · {(language === 'en' ? englishCatalog : assignmentCatalog)[id][0]}</strong>
              </button>;
            })}
          </div>
        </details>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("按专题学习", "Learning tracks")}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {CURRICULUM_TRACKS.map(track => {
            const done = track.caseIds.filter(id => completedCaseIds.includes(id)).length;
            return (
              <button key={track.id} onClick={() => onOpenCatalog({ track: track.id, phase: 'ALL' })}
                className="group rounded-2xl border border-[#dadce0] bg-white p-4 text-left hover:border-[#a8c7fa]">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0b57d0]">{track.shortTitleZh}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums text-[#5f6368]">
                    <span className="sr-only">{t('已完成', 'Completed ')}</span>{done} / {track.caseIds.length}
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </span>
                <span className="mt-2 block text-pretty text-sm leading-relaxed text-[#444746]">{track.titleZh}</span>
              </button>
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
              {t("按研发阶段浏览", "Explore by development stage")}
            </h2>
          </div>
          <button
            onClick={() => onNavigateTab('vault')}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-[#1967d2] transition hover:bg-[#e8f0fe]"
          >
            <BookMarked className="h-3.5 w-3.5" />
            {t('查阅', 'Browse')} {LIBRARY_COUNTS.guidances} {t('条指南与项目资料及', 'guidance and program entries and')} {LIBRARY_COUNTS.precedents} {t('项先例', 'precedents')}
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
                  {t('阶段', 'Stage')} 0{idx + 1}
                </span>
                <span className="mt-1 text-xs font-semibold text-[#1f1f1f] group-hover:text-[#1967d2]">
                  {t(categoryZh[phase], phase)}
                </span>
                <span className="mt-2 inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#444746] ring-1 ring-[#dadce0]">
                  {count} {t('案例', count === 1 ? 'case' : 'cases')}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

// A schematic, without measured values or the answer to the exercise.
function ExposureSketch() {
  const t = useText();
  return (
    <svg viewBox="0 0 368 184" className="hidden w-[36%] max-w-md shrink-0 text-[#0b57d0] md:block"
      role="img" aria-label={t("浓度与时间关系示意图，实线连接采样点，虚线表示最后一次采样后的外推", "Concentration over time. A solid line connects the samples. The dashed line extrapolates beyond the last sample.")}>
      <g fill="none" stroke="currentColor" strokeOpacity=".18">
        <path d="M26 47H348M26 83H348M26 119H348M26 27V155H348" />
      </g>
      <path d="M26 155L48 86L79 36L121 61L173 87L252 113V155Z" fill="currentColor" fillOpacity=".1" />
      <g fill="none" stroke="currentColor">
        <path d="M48 86V155M79 36V155M121 61V155M173 87V155M252 113V155" strokeOpacity=".35" />
        <path d="M26 155L48 86L79 36L121 61L173 87L252 113" strokeWidth="2.5" />
        <path d="M252 113Q300 128 348 134" strokeDasharray="5 5" strokeWidth="2.5" />
      </g>
      {[[48,86],[79,36],[121,61],[173,87],[252,113]].map(([x,y]) =>
        <circle key={x} cx={x} cy={y} r="4" fill="var(--md-surface-card)" stroke="currentColor" strokeWidth="2.5" />)}
      <g fill="currentColor" fontSize="12">
        <text x="10" y="19">{t('浓度', 'Concentration')}</text><text x="326" y="174">{t('时间', 'Time')}</text>
        <text x="98" y="119" fontWeight="bold" fontSize="15">AUC</text>
        <text x="282" y="109">{t('外推', 'Extrapolation')}</text><text x="26" y="174">{t("NCA 示意图", "NCA illustration")}</text>
      </g>
    </svg>
  );
}
