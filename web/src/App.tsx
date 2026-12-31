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
const THEME_KEY = 'pmx_edu_theme_v1';

const LazyFallback: React.FC = () => (
  <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-[#dadce0] bg-white p-10 text-sm font-medium text-[#5f6368]">
    正在按需加载模块数据与定量计算引擎...
  </div>
);

export const App: React.FC = () => {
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
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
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
      <header className="z-30 border-b border-[#dadce0] bg-white lg:sticky lg:top-0">
        <div className="mx-auto grid max-w-[1280px] grid-cols-[1fr_auto] items-center gap-x-3 px-3 pb-1.5 sm:px-6 lg:grid-cols-[1fr_auto_auto] lg:py-2">
          <button onClick={() => navigateTab('map')} className="inline-flex min-h-12 items-center gap-2 justify-self-start text-left">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0b57d0] text-xs font-bold text-white">PMx</span>
            <span className="font-display text-base font-bold tracking-tight">PMx_edu</span>
            <span className="text-xs text-[#5f6368]">教学版</span>
          </button>
          <nav className="col-span-full row-start-2 grid grid-cols-6 gap-0.5 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:flex lg:gap-1" aria-label="Primary Navigation">
            <NavButton
              shortLabel="概览"
              active={tab === 'map'}
              onClick={() => navigateTab('map')}
              icon={Compass}
              label="概览"
            />
            <NavButton
              shortLabel="案例库"
              active={tab === 'catalog'}
              onClick={() => navigateTab('catalog')}
              icon={FolderKanban}
              label="分类案例库"
            />
            <NavButton
              shortLabel="模拟盘"
              active={tab === 'campaign'}
              onClick={() => navigateTab('campaign')}
              icon={Gamepad2}
              label="定量模拟盘"
            />
            <NavButton
              shortLabel="工坊"
              active={tab === 'studio'}
              onClick={() => navigateTab('studio')}
              icon={GraduationCap}
              label={`实战工坊 (${activeCaseId})`}
            />
            <NavButton
              shortLabel="实验室"
              active={tab === 'sandbox'}
              onClick={() => navigateTab('sandbox')}
              icon={FlaskConical}
              label="定量实验室"
            />
            <NavButton
              shortLabel="法规"
              active={tab === 'vault'}
              onClick={() => navigateTab('vault')}
              icon={BookMarked}
              label="法规档案库"
            />
          </nav>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? '切换深色主题' : '切换浅色主题'}
            aria-label="Toggle color theme"
            aria-pressed={theme === 'dark'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#444746] hover:bg-[#f0f4f9]"
          >
            {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </header>

      {storageError && (
        <div role="alert" className="mx-auto mt-4 max-w-5xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>当前更改未保存。{storageError}</p>
          <div className="mt-2 flex flex-wrap gap-4 font-medium underline">
            <button onClick={() => downloadProfile(profile)}>下载本页记录</button>
            {raw !== null && <button onClick={() => downloadProfile(raw)}>下载原档案</button>}
            {!unreadable && <button onClick={() => setProfile(p => p)}>重试保存</button>}
            <button onClick={() => window.location.reload()}>刷新并读取已存档案</button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1280px] px-3 py-4 sm:px-6 sm:py-6">
        <PageBoundary routeKey={buildHashUrl(route) + (route.error ?? '')}>
        {route.error ? (
          <section role="alert" className="rounded-2xl border border-amber-300 bg-white p-6 text-sm">
            <h1 className="mb-2 font-bold">链接无效</h1>
            <p>{route.error}</p>
            <div className="mt-4 flex gap-4 font-semibold text-blue-800">
              <button onClick={() => handleOpenCatalog()}>返回案例库</button>
              <button onClick={() => navigateTab('map')}>返回概览</button>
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
              PMx_edu · {LIBRARY_COUNTS.auditEntries} 条历史台账记录，含批次记录（仅供临床药理教学与培训）
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#5f6368]">
            {LIBRARY_COUNTS.cases} Programs · {LIBRARY_COUNTS.simulators} Simulators · Campaign War Room · {LIBRARY_COUNTS.guidances} Guidances · {LIBRARY_COUNTS.precedents} Precedents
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
    className={`inline-flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium transition lg:flex-row lg:gap-1.5 lg:rounded-full lg:px-3 lg:text-[13px] ${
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
