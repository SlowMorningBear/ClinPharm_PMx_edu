import { readCourseItem } from './utils/courseStorage';
import { initialLanguage, LANGUAGE_KEY, LanguageContext, useLanguage, useText } from './i18n';
import { errorText } from './i18n/errors';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Compass,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  GraduationCap,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { PageBoundary } from './components/ResourceRecovery';
import { LIBRARY_COUNTS } from './data/libraryMeta';
import { learningTarget } from './data/curriculumTracks';
import { LifecycleMapView } from './pages/LifecycleMapView';
import { CaseCatalogView } from './pages/CaseCatalogView';
import {
  buildHashUrl,
  parseHashRoute,
  type NavTab, type AppRouteState, type CatalogFilters,
} from './utils/hashRouter';
import {
  recordCampaignRun,
  recordClinicLabCompleted,
  recordMainDecision,
  recordMiniDecision,
  toggleCaseCompleted,
  type CampaignRunInput,
  type DecisionVerdict,
} from './utils/learningProfile';

import { useLearningProfile } from './utils/useLearningProfile';
import { recentLesson, rememberLesson } from './utils/recentLesson';
import { downloadProfile } from './utils/profileStore';

const CampaignSimulatorView = lazy(() =>
  import('./pages/CampaignSimulatorView').then((m) => ({ default: m.CampaignSimulatorView }))
);
const CaseStudioView = lazy(() =>
  import('./pages/CaseStudioView').then((m) => ({ default: m.CaseStudioView }))
);
const SandboxLabView = lazy(() =>
  import('./pages/SandboxLabView').then((m) => ({ default: m.SandboxLabView }))
);
const KnowledgeVaultView = lazy(() =>
  import('./pages/KnowledgeVaultView').then((m) => ({ default: m.KnowledgeVaultView }))
);

type ThemeMode = 'light' | 'dark';
const THEME_KEY = 'ClinPharm_PMx_edu_theme_v1';

const LazyFallback: React.FC = () => (
  <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-[#dadce0] bg-white p-10 text-sm font-medium text-[#5f6368]">
    {useText()('正在按需加载模块数据与定量计算引擎...', 'Loading course materials…')}
  </div>
);

export const App: React.FC = () => {
  const [language, setLanguage] = useState(initialLanguage);
  // Preserve the visible paragraph or control when the other language reflows
  // a long lesson. A raw scroll offset can otherwise land several screens away.
  const readingAnchor = React.useRef<{ element: Element; top: number } | null>(null);
  React.useLayoutEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.title = language === 'zh' ? 'ClinPharm_PMx_edu · 临床药理与定量药理' : 'ClinPharm_PMx_edu — Clinical Pharmacology & Pharmacometrics Studio';
    const anchor = readingAnchor.current;
    readingAnchor.current = null;
    if (anchor?.element.isConnected && anchor.element.getClientRects().length) {
      window.scrollBy(0, anchor.element.getBoundingClientRect().top - anchor.top);
    }
  }, [language]);
  const switchLanguage = () => {
    if (window.scrollY > 0) {
      const header = document.querySelector('header');
      const y = (header?.getBoundingClientRect().bottom ?? 0) + 48;
      const element = document.elementsFromPoint(window.innerWidth * 0.33, y)
        .find(el => el.closest('main') && el.getBoundingClientRect().height < window.innerHeight);
      if (element) readingAnchor.current = { element, top: element.getBoundingClientRect().top };
    }
    const next = language === 'zh' ? 'en' : 'zh';
    setLanguage(next);
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Keep the in-memory preference. */ }
  };
  // Keep the router, lessons and simulations mounted across language changes.
  return <LanguageContext.Provider value={language}>
    <Workspace switchLanguage={switchLanguage} />
  </LanguageContext.Provider>;
};

function Workspace({ switchLanguage }: { switchLanguage: () => void }) {
  const language = useLanguage();
  const t = useText();
  const [currentHash, setCurrentHash] = useState(() => typeof window === 'undefined' ? '' : window.location.hash);
  const route = useMemo(() => parseHashRoute(currentHash), [currentHash]);
  const [lastView, setLastView] = useState<Partial<Record<NavTab, AppRouteState>>>(() => ({ studio: recentLesson() }));
  const { tab } = route;
  const [catalogQuery, setCatalogQuery] = useState('');

  useEffect(() => {
    const onHashChange = () => setCurrentHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  useEffect(() => {
    if (route.tab === 'studio') rememberLesson(route);
    if (!route.error) setLastView(previous => ({ ...previous, [route.tab]: route }));
  }, [route]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return readCourseItem(localStorage, THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#131314' : '#ffffff');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const { profile, save: setProfile, replace, error: storageError, raw, backup, unreadable, original } = useLearningProfile();

  const go = useCallback((state: Partial<AppRouteState> & { tab: NavTab }, scroll = false) => {
    const hash = buildHashUrl(state);
    if (window.location.hash !== hash) window.location.hash = hash;
    // Controlled filters must reflect the click before the browser's asynchronous
    // hashchange. Back/forward still go through that listener, with identical hashes deduplicated.
    setCurrentHash(window.location.hash);
    if (scroll) window.scrollTo({ top: 0 });
  }, []);

  const target = learningTarget(profile.completedCaseIds, lastView.studio);
  const activeCaseId = tab === 'studio' ? route.caseId : lastView.studio?.caseId ?? target.caseId;
  const navigateTab = (next: NavTab) => go(lastView[next] ?? (next === 'studio'
    ? { tab: next, caseId: target.caseId, act: target.act }
    : { tab: next }), true);
  const handleOpenCase = (caseId: string, act = 1, question?: string) => {
    go({ tab: 'studio', caseId, act, question }, true);
  };
  const handleOpenCatalog = (filters: CatalogFilters = {}) => {
    setCatalogQuery('');
    go({ tab: 'catalog', ...filters }, true);
  };
  const handleToggleComplete = (caseId: string) => {
    setProfile((prev) => toggleCaseCompleted(prev, caseId));
  };

  const handleRecordMainDecision = (caseId: string, optionId: string, verdict: DecisionVerdict) => {
    setProfile((prev) => recordMainDecision(prev, caseId, optionId, verdict));
  };

  const handleRecordMiniDecision = (
    caseId: string,
    issueId: string,
    optionId: string,
    verdict: DecisionVerdict
  ) => {
    setProfile((prev) => recordMiniDecision(prev, caseId, issueId, optionId, verdict));
  };

  const handleRecordCampaignRun = useCallback(
    (run: CampaignRunInput) => {
      setProfile((prev) => recordCampaignRun(prev, run));
    },
    [setProfile]
  );

  const handleCompleteClinicLab = useCallback((labId: string) => {
    setProfile((prev) => recordClinicLabCompleted(prev, labId));
  }, [setProfile]);

  const completedCaseIds = profile.completedCaseIds;

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#1f1f1f]">
      <header className="z-30 border-b border-[#dadce0] bg-white sticky top-0">
        <div className="mx-auto grid max-w-[1280px] grid-cols-[1fr_auto] items-center gap-x-3 px-3 pb-1.5 sm:px-6 lg:grid-cols-[1fr_auto_auto] lg:py-2">
          <button onClick={() => navigateTab('map')} className="inline-flex min-h-12 items-center gap-2 justify-self-start text-left">
            <span aria-hidden="true" className="hidden h-8 w-8 place-items-center rounded-lg bg-[#0b57d0] text-xs font-bold text-white min-[370px]:grid">PMx</span>
            <span className="font-display text-[13px] font-bold tracking-tight sm:text-base">ClinPharm_PMx_edu</span>
            <span className="hidden text-xs text-[#5f6368] xl:inline">{t('教学版', 'Studio')}</span>
          </button>
          <nav className="col-span-full row-start-2 grid grid-cols-6 gap-0.5 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:flex lg:gap-1" aria-label="Primary Navigation">
            <NavButton
              shortLabel={t("概览", "Home")}
              active={tab === 'map'}
              onClick={() => navigateTab('map')}
              icon={Compass}
              label={t("概览", "Home")}
            />
            <NavButton
              shortLabel={t("案例库", "Cases")}
              active={tab === 'catalog'}
              onClick={() => navigateTab('catalog')}
              icon={FolderKanban}
              label={t("分类案例库", "Case library")}
            />
            <NavButton
              shortLabel={t("模拟盘", "Sim")}
              active={tab === 'campaign'}
              onClick={() => navigateTab('campaign')}
              icon={Gamepad2}
              label={t("定量模拟盘", "Campaign")}
            />
            <NavButton
              shortLabel={t("工坊", "Studio")}
              active={tab === 'studio'}
              onClick={() => navigateTab('studio')}
              icon={GraduationCap}
              label={t(`实战工坊 (${activeCaseId})`, `Studio (${activeCaseId})`)}
            />
            <NavButton
              shortLabel={t("实验室", "Lab")}
              active={tab === 'sandbox'}
              onClick={() => navigateTab('sandbox')}
              icon={FlaskConical}
              label={t("定量实验室", "Model lab")}
            />
            <NavButton
              shortLabel={t("法规", "Refs")}
              active={tab === 'vault'}
              onClick={() => navigateTab('vault')}
              icon={BookMarked}
              label={t("法规档案库", "References")}
            />
          </nav>

          <div className="inline-flex items-center justify-end gap-1">
          <button type="button" data-language-switch onClick={switchLanguage}
            aria-label={t('切换至英文 · English', 'Switch to Chinese · 中文')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-2 text-sm font-semibold text-[#0b57d0] hover:bg-[#f0f4f9]">
            <span lang={t('en', 'zh-CN')}>{t('English', '中文')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? t('切换深色主题', 'Use dark theme') : t('切换浅色主题', 'Use light theme')}
            aria-label="Toggle color theme"
            aria-pressed={theme === 'dark'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
          >
            {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
          </button>
          </div>
        </div>
      </header>

      {storageError && (
        <div role="alert" className="mx-auto mt-4 max-w-5xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{t('当前更改未保存。', 'Changes were not saved. ')}{errorText(storageError, language)}</p>
          <div className="mt-2 flex flex-wrap gap-4 font-medium underline">
            <button onClick={() => downloadProfile(profile)}>{t("下载本页记录", "Download this record")}</button>
            {raw !== null && <button onClick={() => downloadProfile(raw)}>{t("下载原档案", "Download original")}</button>}
            {!unreadable && <button onClick={() => setProfile(p => p)}>{t("重试保存", "Retry save")}</button>}
            <button onClick={() => window.location.reload()}>{t("刷新并读取已存档案", "Reload saved record")}</button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1280px] px-3 py-4 sm:px-6 sm:py-6">
        <PageBoundary routeKey={buildHashUrl(route) + (route.error ?? '')}>
        {route.error ? (
          <section role="alert" className="rounded-2xl border border-amber-300 bg-white p-6 text-sm">
            <h1 className="mb-2 font-bold">{t("链接无效", "Invalid link")}</h1>
            <p>{errorText(route.error, language)}</p>
            <div className="mt-4 flex gap-4 font-semibold text-blue-800">
              <button onClick={() => handleOpenCatalog()}>{t("返回案例库", "Case library")}</button>
              <button onClick={() => navigateTab('map')}>{t("返回概览", "Home")}</button>
            </div>
          </section>
        ) : tab === 'map' && (
          <LifecycleMapView
            target={target}
            completedCaseIds={completedCaseIds}
            profile={profile}
            onImportProfile={next => {
              if (!replace(next)) return false;
              rememberLesson();
              setLastView(previous => ({ ...previous, studio: undefined }));
              return true;
            }}
            backup={backup}
            unreadable={unreadable}
            original={original}
            onOpenCase={handleOpenCase}
            onOpenCatalog={handleOpenCatalog}
            onLaunchCampaign={() => navigateTab('campaign')}
            onNavigateTab={navigateTab}
          />
        )}
        {tab === 'catalog' && (
          <CaseCatalogView
            completedCaseIds={completedCaseIds}
            filters={route}
            onFiltersChange={next => go({ ...next, tab: 'catalog' })}
            searchQuery={catalogQuery}
            onSearch={setCatalogQuery}
            onSelectCase={(cid) => handleOpenCase(cid, 1)}
          />
        )}
        <Suspense fallback={<LazyFallback />}>
          {tab === 'campaign' && (
            <CampaignSimulatorView
              initialArchetype={route.archetype}
              initialSeed={route.seed}
              initialDifficulty={route.difficulty}
              initialStartStage={route.startStage}
              initialPortfolioMode={route.portfolioMode}
              onConfigChange={(archetype, seed, difficulty, startStage, portfolioMode) =>
                go({ tab: 'campaign', archetype, seed, difficulty, startStage, portfolioMode })}
              onCampaignComplete={handleRecordCampaignRun}
            />
          )}
          {tab === 'studio' && (
            <CaseStudioView
              key={activeCaseId}
              caseId={activeCaseId}
              initialAct={route.act}
              initialQuestion={route.question}
              completedCaseIds={completedCaseIds}
              savedCaseDecision={profile.caseDecisions[activeCaseId]}
              onSelectCase={(cid) => handleOpenCase(cid, 1)}
              onActChange={(act, question) => go({ tab: 'studio', caseId: activeCaseId, act, question })}
              onToggleComplete={handleToggleComplete}
              onRecordMainDecision={handleRecordMainDecision}
              onRecordMiniDecision={handleRecordMiniDecision}
              onBackToMap={() => navigateTab('catalog')}
            />
          )}
          {tab === 'sandbox' && (
            <SandboxLabView
              initialSimulator={route.simulator}
              initialMode={route.sandboxMode}
              completedClinicIds={profile.completedClinicIds ?? []}
              onSelectSimulator={simulator => go({ tab: 'sandbox', simulator })}
              onModeChange={(sandboxMode, simulator) => go({ tab: 'sandbox', simulator, sandboxMode })}
              onCompleteClinicLab={handleCompleteClinicLab}
              onOpenCase={(cid) => handleOpenCase(cid, 1)}
            />
          )}
          {tab === 'vault' && <KnowledgeVaultView tab={route.vaultTab ?? 'guidances'}
            setTab={vaultTab => go({ tab: 'vault', vaultTab })} />}
        </Suspense>
        </PageBoundary>
      </main>

      <footer className="mt-16 border-t border-[#dadce0] bg-white py-6 text-xs text-[#5f6368]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#137333]" />
            <span>
              ClinPharm_PMx_edu · {t('仅供教学，不能用于临床决策。', 'For education only. Do not use for clinical decisions.')}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#5f6368]">
            {LIBRARY_COUNTS.cases} {t('案例', 'cases')} · {LIBRARY_COUNTS.simulators} {t('模拟器', 'simulators')} · {LIBRARY_COUNTS.guidances} {t('条指南与项目资料', 'guidance and program entries')} · {LIBRARY_COUNTS.precedents} {t('先例', 'precedents')}
          </span>
        </div>
      </footer>
    </div>
  );
};

const NavButton: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.FC<{ className?: string }>;
  label: string;
  shortLabel: string;
}> = ({ active, onClick, icon: Icon, label, shortLabel }) => (
  <button
    onClick={onClick}
    aria-label={label}
    aria-current={active ? 'page' : undefined}
    className={`inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] sm:text-xs font-medium transition lg:flex-row lg:gap-1.5 lg:rounded-full lg:px-2 xl:px-3 lg:text-[13px] ${
      active
        ? 'bg-[#d3e3fd] text-[#041e49]'
        : 'text-[#444746] hover:bg-[#f0f4f9] hover:text-[#1f1f1f]'
    }`}
  >
    <Icon className={`h-4 w-4 ${active ? 'text-[#0b57d0]' : 'text-[#5f6368]'}`} />
    <span className="sm:hidden">{shortLabel}</span>
    <span className="hidden sm:inline">{label}</span>
  </button>
);

export default App;
