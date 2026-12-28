import React, { Suspense, lazy, useEffect, useState } from 'react';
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
import type { DevelopmentPhase } from '@library/schema/schemas';
import { LIBRARY_COUNTS } from './data/libraryMeta';
import type { TrackId } from './data/curriculumTracks';
import { LifecycleMapView } from './pages/LifecycleMapView';
import { CaseCatalogView } from './pages/CaseCatalogView';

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

type NavTab = 'map' | 'catalog' | 'campaign' | 'studio' | 'sandbox' | 'vault';
type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'pmx_edu_completed_cases_v1';
const THEME_KEY = 'pmx_edu_theme_v1';

const LazyFallback: React.FC = () => (
  <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-[#dadce0] bg-white p-10 text-sm font-medium text-[#5f6368]">
    正在按需加载模块数据与定量计算引擎...
  </div>
);

export const App: React.FC = () => {
  const [tab, setTab] = useState<NavTab>('map');
  const [activeCaseId, setActiveCaseId] = useState<string>('C01');
  const [catalogInitTrack, setCatalogInitTrack] = useState<TrackId | 'ALL'>('ALL');
  const [catalogInitPhase, setCatalogInitPhase] = useState<DevelopmentPhase | 'ALL'>('ALL');
  const [catalogKey, setCatalogKey] = useState<number>(0);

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

  const [completedCaseIds, setCompletedCaseIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedCaseIds));
    } catch {
      // ignore storage errors
    }
  }, [completedCaseIds]);

  const handleOpenCase = (caseId: string) => {
    setActiveCaseId(caseId);
    setTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCatalog = (opts?: { track?: TrackId | 'ALL'; phase?: DevelopmentPhase | 'ALL' }) => {
    setCatalogInitTrack(opts?.track ?? 'ALL');
    setCatalogInitPhase(opts?.phase ?? 'ALL');
    setCatalogKey((k) => k + 1);
    setTab('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleComplete = (caseId: string) => {
    setCompletedCaseIds((prev) =>
      prev.includes(caseId) ? prev.filter((id) => id !== caseId) : [...prev, caseId]
    );
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#1f1f1f]">
      {/* Google Workspace / Material 3 Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#dadce0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <button
            onClick={() => setTab('map')}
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
                onClick={() => setTab('map')}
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
                onClick={() => setTab('campaign')}
                icon={Gamepad2}
                label="定量模拟盘"
              />
              <NavButton
                active={tab === 'studio'}
                onClick={() => setTab('studio')}
                icon={GraduationCap}
                label={`实战工坊 (${activeCaseId})`}
              />
              <NavButton
                active={tab === 'sandbox'}
                onClick={() => setTab('sandbox')}
                icon={FlaskConical}
                label="定量实验室"
              />
              <NavButton
                active={tab === 'vault'}
                onClick={() => setTab('vault')}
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

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-9">
        {tab === 'map' && (
          <LifecycleMapView
            completedCaseIds={completedCaseIds}
            onOpenCatalog={handleOpenCatalog}
            onLaunchCampaign={() => setTab('campaign')}
            onNavigateTab={setTab}
          />
        )}
        {tab === 'catalog' && (
          <CaseCatalogView
            key={catalogKey}
            completedCaseIds={completedCaseIds}
            initialTrack={catalogInitTrack}
            initialPhase={catalogInitPhase}
            onSelectCase={handleOpenCase}
          />
        )}
        <Suspense fallback={<LazyFallback />}>
          {tab === 'campaign' && <CampaignSimulatorView />}
          {tab === 'studio' && (
            <CaseStudioView
              caseId={activeCaseId}
              completedCaseIds={completedCaseIds}
              onSelectCase={setActiveCaseId}
              onToggleComplete={handleToggleComplete}
              onBackToMap={() => setTab('catalog')}
            />
          )}
          {tab === 'sandbox' && <SandboxLabView onOpenCase={handleOpenCase} />}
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
            v9.0 · {LIBRARY_COUNTS.cases} Cases (43 FIH) · 40 Simulators · War Room v4.0 · {LIBRARY_COUNTS.guidances} Guidances · {LIBRARY_COUNTS.precedents} Precedents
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
