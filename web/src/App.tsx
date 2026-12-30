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
import type { DevelopmentPhase, SimulatorType } from '@library/schema/schemas';
import { LIBRARY_COUNTS } from './data/libraryMeta';
import type { TrackId } from './data/curriculumTracks';
import type { CampaignArchetypeId } from './engine/campaignEngine';
import { LifecycleMapView } from './pages/LifecycleMapView';
import { CaseCatalogView } from './pages/CaseCatalogView';
import {
  buildHashUrl,
  parseHashRoute,
  type NavTab,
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

import { useLearningProfile } from './utils/useLearningProfile';
import { downloadProfile } from './utils/profileStore';

type ThemeMode = 'light' | 'dark';
const THEME_KEY = 'pmx_edu_theme_v1';

const LazyFallback: React.FC = () => (
  <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-[#dadce0] bg-white p-10 text-sm font-medium text-[#5f6368]">
    正在按需加载模块数据与定量计算引擎...
  </div>
);

export const App: React.FC = () => {
  const initialRoute = parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '');

  const [tab, setTab] = useState<NavTab>(initialRoute.tab);
  const [activeCaseId, setActiveCaseId] = useState<string>(initialRoute.caseId || 'C01');
  const [question, setQuestion] = useState(initialRoute.question);
  const [activeAct, setActiveAct] = useState<number>(initialRoute.act ?? 1);
  const [catalogInitTrack, setCatalogInitTrack] = useState<TrackId | 'ALL'>(
    initialRoute.track ?? 'ALL'
  );
  const [catalogInitPhase, setCatalogInitPhase] = useState<DevelopmentPhase | 'ALL'>(
    initialRoute.phase ?? 'ALL'
  );
  const [catalogKey, setCatalogKey] = useState<number>(0);
  const [activeSimulator, setActiveSimulator] = useState<SimulatorType | undefined>(
    initialRoute.simulator
  );
  const [sandboxMode, setSandboxMode] = useState<'SIMULATORS' | 'PMX_CLINIC'>(
    initialRoute.sandboxMode ?? 'SIMULATORS'
  );
  const [campaignArchetype, setCampaignArchetype] = useState<CampaignArchetypeId | undefined>(
    initialRoute.archetype
  );
  const [campaignSeed, setCampaignSeed] = useState<number | undefined>(initialRoute.seed);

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

  const pushHash = useCallback((nextHash: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, []);

  // Listen for browser Back/Forward or pasted deep links
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash);
      setTab(parsed.tab);
      if (parsed.tab === 'studio') {
        setActiveCaseId(parsed.caseId);
        setActiveAct(parsed.act ?? 1);
        setQuestion(parsed.question);
      } else if (parsed.tab === 'catalog') {
        setCatalogInitTrack(parsed.track ?? 'ALL');
        setCatalogInitPhase(parsed.phase ?? 'ALL');
        setCatalogKey((k) => k + 1);
      } else if (parsed.tab === 'sandbox') {
        setSandboxMode(parsed.sandboxMode ?? 'SIMULATORS');
        if (parsed.simulator) setActiveSimulator(parsed.simulator);
      } else if (parsed.tab === 'campaign') {
        if (parsed.archetype) setCampaignArchetype(parsed.archetype);
        if (parsed.seed) setCampaignSeed(parsed.seed);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTab = (nextTab: NavTab) => {
    setTab(nextTab);
    if (nextTab === 'studio') {
      pushHash(buildHashUrl({ tab: 'studio', caseId: activeCaseId, act: activeAct }));
    } else if (nextTab === 'sandbox') {
      pushHash(buildHashUrl({ tab: 'sandbox', simulator: activeSimulator, sandboxMode }));
    } else if (nextTab === 'campaign') {
      pushHash(
        buildHashUrl({ tab: 'campaign', archetype: campaignArchetype, seed: campaignSeed })
      );
    } else {
      pushHash(buildHashUrl({ tab: nextTab }));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCase = (caseId: string, act = 1, question?: string) => {
    setQuestion(question);
    setActiveCaseId(caseId);
    setActiveAct(act);
    setTab('studio');
    setProfile((p) => ({ ...p, lastVisitedCaseId: caseId }));
    pushHash(buildHashUrl({ tab: 'studio', caseId, act, question }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActChange = (nextAct: number) => {
    setActiveAct(nextAct);
    pushHash(buildHashUrl({ tab: 'studio', caseId: activeCaseId, act: nextAct }));
  };

  const handleOpenCatalog = (opts?: { track?: TrackId | 'ALL'; phase?: DevelopmentPhase | 'ALL' }) => {
    const tr = opts?.track ?? 'ALL';
    const ph = opts?.phase ?? 'ALL';
    setCatalogInitTrack(tr);
    setCatalogInitPhase(ph);
    setCatalogKey((k) => k + 1);
    setTab('catalog');
    pushHash(buildHashUrl({ tab: 'catalog', track: tr, phase: ph }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    []
  );

  const handleSelectSimulator = (sim: SimulatorType) => {
    setSandboxMode('SIMULATORS');
    setActiveSimulator(sim);
    pushHash(buildHashUrl({ tab: 'sandbox', simulator: sim, sandboxMode: 'SIMULATORS' }));
  };

  const handleSandboxModeChange = (mode: 'SIMULATORS' | 'PMX_CLINIC') => {
    setSandboxMode(mode);
    pushHash(buildHashUrl({ tab: 'sandbox', simulator: activeSimulator, sandboxMode: mode }));
  };

  const handleCompleteClinicLab = useCallback((labId: string) => {
    setProfile((prev) => recordClinicLabCompleted(prev, labId));
  }, []);

  const handleCampaignConfigChange = useCallback(
    (archetype: CampaignArchetypeId, seed: number) => {
      setCampaignArchetype(archetype);
      setCampaignSeed(seed);
      pushHash(buildHashUrl({ tab: 'campaign', archetype, seed }));
    },
    [pushHash]
  );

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
                  Verified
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
                onClick={() => handleOpenCatalog({ track: 'ALL', phase: 'ALL' })}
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
        {tab === 'map' && (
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
            key={catalogKey}
            completedCaseIds={completedCaseIds}
            initialTrack={catalogInitTrack}
            initialPhase={catalogInitPhase}
            onSelectCase={(cid) => handleOpenCase(cid, 1)}
          />
        )}
        <Suspense fallback={<LazyFallback />}>
          {tab === 'campaign' && (
            <CampaignSimulatorView
              initialArchetype={campaignArchetype}
              initialSeed={campaignSeed}
              onConfigChange={handleCampaignConfigChange}
              onCampaignComplete={handleRecordCampaignRun}
            />
          )}
          {tab === 'studio' && (
            <CaseStudioView
              caseId={activeCaseId}
              initialAct={activeAct}
              initialQuestion={question}
              completedCaseIds={completedCaseIds}
              savedCaseDecision={profile.caseDecisions[activeCaseId]}
              onSelectCase={(cid) => handleOpenCase(cid, 1)}
              onActChange={handleActChange}
              onToggleComplete={handleToggleComplete}
              onRecordMainDecision={handleRecordMainDecision}
              onRecordMiniDecision={handleRecordMiniDecision}
              onBackToMap={() => handleOpenCatalog({ track: 'ALL', phase: 'ALL' })}
            />
          )}
          {tab === 'sandbox' && (
            <SandboxLabView
              initialSimulator={activeSimulator}
              initialMode={sandboxMode}
              completedClinicIds={profile.completedClinicIds ?? []}
              onSelectSimulator={handleSelectSimulator}
              onModeChange={handleSandboxModeChange}
              onCompleteClinicLab={handleCompleteClinicLab}
              onOpenCase={(cid) => handleOpenCase(cid, 1)}
            />
          )}
          {tab === 'vault' && <KnowledgeVaultView />}
        </Suspense>
      </main>

      <footer className="mt-16 border-t border-[#dadce0] bg-white py-6 text-xs text-[#5f6368]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#137333]" />
            <span>
              PMx_edu · 本地权威知识库驱动 · {LIBRARY_COUNTS.auditEntries} 项独立核查记录保障（仅供临床药理教学与培训）
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#5f6368]">
            {LIBRARY_COUNTS.cases} Programs · 40 Simulators · Campaign War Room · {LIBRARY_COUNTS.guidances} Guidances · {LIBRARY_COUNTS.precedents} Precedents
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
