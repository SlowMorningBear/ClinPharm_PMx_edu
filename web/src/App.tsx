import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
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
  const [route, setRoute] = useState(() => parseHashRoute(typeof window === 'undefined' ? '' : window.location.hash));
  const [lastView, setLastView] = useState<Partial<Record<NavTab, AppRouteState>>>({});
  const { tab } = route;
  const activeCaseId = (tab === 'studio' ? route.caseId : lastView.studio?.caseId) ?? 'C01';
  const [catalogQuery, setCatalogQuery] = useState('');

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  useEffect(() => {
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

  const { profile, save: setProfile, replace, error: storageError, raw, backup } = useLearningProfile();

  const go = useCallback((state: Partial<AppRouteState> & { tab: NavTab }, scroll = false) => {
    const hash = buildHashUrl(state);
    if (window.location.hash !== hash) window.location.hash = hash;
    if (scroll) window.scrollTo({ top: 0 });
  }, []);

  const navigateTab = (next: NavTab) => go(lastView[next] ?? { tab: next }, true);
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
      {/* Google Workspace / Material 3 Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#dadce0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <button
            onClick={() => navigateTab('map')}
            className="group flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1a73e8] font-display text-xs font-bold tracking-tight text-white shadow-sm transition group-hover:bg-[#1557b0]">
              PMx
            </div>
            <div>
              <div className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight text-[#1f1f1f]">
                PMx_edu
                <span className="rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[10px] font-medium text-[#137333]">
                  教学版
                </span>
              </div>
              <div className="text-[11px] text-[#5f6368]">
                Clinical Pharmacology & Pharmacometrics
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <nav className="flex flex-wrap items-center gap-1" aria-label="Primary Navigation">
              <NavButton
                active={tab === 'map'}
                onClick={() => navigateTab('map')}
                icon={Compass}
                label="概览"
              />
              <NavButton
                active={tab === 'catalog'}
                onClick={() => navigateTab('catalog')}
                icon={FolderKanban}
                label={`分类案例库 (${LIBRARY_COUNTS.cases})`}
              />
              <NavButton
                active={tab === 'campaign'}
                onClick={() => navigateTab('campaign')}
                icon={Gamepad2}
                label="定量模拟盘"
              />
              <NavButton
                active={tab === 'studio'}
                onClick={() => navigateTab('studio')}
                icon={GraduationCap}
                label={`实战工坊 (${activeCaseId})`}
              />
              <NavButton
                active={tab === 'sandbox'}
                onClick={() => navigateTab('sandbox')}
                icon={FlaskConical}
                label="定量实验室"
              />
              <NavButton
                active={tab === 'vault'}
                onClick={() => navigateTab('vault')}
                icon={BookMarked}
                label="法规档案库"
              />
            </nav>

            <div className="mx-1 hidden h-5 w-px bg-[#dadce0] sm:block" />

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? '切换深色主题 (Material Dark)' : '切换浅色主题 (Material Light)'}
              aria-label="Toggle color theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#444746] transition hover:bg-[#f0f4f9]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {storageError && (
        <div role="alert" className="mx-auto mt-4 max-w-5xl rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p>当前更改未保存。{storageError}</p>
          <div className="mt-2 flex flex-wrap gap-4 font-medium underline">
            <button onClick={() => downloadProfile(profile)}>下载本页记录</button>
            {raw && <button onClick={() => downloadProfile(raw)}>下载原档案</button>}
            <button onClick={() => setProfile(p => p)}>重试保存</button>
            <button onClick={() => window.location.reload()}>刷新并读取已存档案</button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-9">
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
            completedCaseIds={completedCaseIds}
            profile={profile}
            onImportProfile={replace}
            backup={backup}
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
}> = ({ active, onClick, icon: Icon, label }) => (
  <button
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition ${
      active
        ? 'bg-[#d3e3fd] text-[#041e49]'
        : 'text-[#444746] hover:bg-[#f0f4f9] hover:text-[#1f1f1f]'
    }`}
  >
    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#0b57d0]' : 'text-[#5f6368]'}`} />
    <span>{label}</span>
  </button>
);

export default App;
