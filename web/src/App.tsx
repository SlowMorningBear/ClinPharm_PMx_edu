import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  BookMarked,
  Compass,
  FlaskConical,
  FolderKanban,
  Gamepad2,
  GraduationCap,
  ShieldCheck,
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

const STORAGE_KEY = 'pmx_edu_completed_cases_v1';

const LazyFallback: React.FC = () => (
  <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
    正在按需加载模块数据与交互定量引擎...
  </div>
);

export const App: React.FC = () => {
  const [tab, setTab] = useState<NavTab>('map');
  const [activeCaseId, setActiveCaseId] = useState<string>('C01');
  const [catalogInitTrack, setCatalogInitTrack] = useState<TrackId | 'ALL'>('ALL');
  const [catalogInitPhase, setCatalogInitPhase] = useState<DevelopmentPhase | 'ALL'>('ALL');
  const [catalogKey, setCatalogKey] = useState<number>(0);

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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Sticky Executive Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            onClick={() => setTab('map')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pharma-700 to-pharma-950 font-mono text-sm font-bold text-white shadow-sm">
              PMx
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-slate-900">
                PMx_edu
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  VERIFIED
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                US Pharma Clinical Pharmacology & Pharmacometrics
              </div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            <NavButton
              active={tab === 'map'}
              onClick={() => setTab('map')}
              icon={Compass}
              label="总览首页"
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
              accent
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
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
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

      <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <div className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              PMx_edu — 本地权威知识库驱动 · {LIBRARY_COUNTS.auditEntries} 项独立核查记录保障（仅供临床药理教学与培训）
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Waves 1–11 Complete ({LIBRARY_COUNTS.cases} Cases · 32 Simulators · War Room v4.0 · {LIBRARY_COUNTS.guidances} Guidances)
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
  accent?: boolean;
}> = ({ active, onClick, icon: Icon, label, accent }) => (
  <button
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
      active
        ? accent
          ? 'bg-slate-900 text-amber-300 shadow-sm'
          : 'bg-white text-pharma-800 shadow-sm'
        : accent
        ? 'text-amber-900 bg-amber-100/70 hover:bg-amber-200/70'
        : 'text-slate-600 hover:text-slate-900'
    }`}
  >
    <Icon className="h-3.5 w-3.5" />
    <span>{label}</span>
  </button>
);

export default App;
