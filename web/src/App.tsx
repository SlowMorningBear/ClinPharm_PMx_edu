import React, { useEffect, useState } from 'react';
import { BookMarked, Compass, FlaskConical, GraduationCap, ShieldCheck } from 'lucide-react';
import { LifecycleMapView } from './pages/LifecycleMapView';
import { CaseStudioView } from './pages/CaseStudioView';
import { SandboxLabView } from './pages/SandboxLabView';
import { KnowledgeVaultView } from './pages/KnowledgeVaultView';

type NavTab = 'map' | 'studio' | 'sandbox' | 'vault';

const STORAGE_KEY = 'pmx_edu_completed_cases_v1';

export const App: React.FC = () => {
  const [tab, setTab] = useState<NavTab>('map');
  const [activeCaseId, setActiveCaseId] = useState<string>('C01');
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

  const handleToggleComplete = (caseId: string) => {
    setCompletedCaseIds((prev) =>
      prev.includes(caseId) ? prev.filter((id) => id !== caseId) : [...prev, caseId]
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Sticky Executive Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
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
              label="全生命周期地图"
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
              label="定量模拟实验室"
            />
            <NavButton
              active={tab === 'vault'}
              onClick={() => setTab('vault')}
              icon={BookMarked}
              label="本地法规与档案库"
            />
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {tab === 'map' && (
          <LifecycleMapView
            completedCaseIds={completedCaseIds}
            onSelectCase={handleOpenCase}
            onNavigateTab={setTab}
          />
        )}
        {tab === 'studio' && (
          <CaseStudioView
            caseId={activeCaseId}
            completedCaseIds={completedCaseIds}
            onSelectCase={setActiveCaseId}
            onToggleComplete={handleToggleComplete}
            onBackToMap={() => setTab('map')}
          />
        )}
        {tab === 'sandbox' && <SandboxLabView onOpenCase={handleOpenCase} />}
        {tab === 'vault' && <KnowledgeVaultView />}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <div className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              PMx_edu — 本地权威知识库驱动 · 四重严谨复核保障（仅供参考教学与培训，不替代具体监管递交法律意见）
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Wave 1 + Wave 2 Complete (12 Cases · 7 Modalities) · ICH M12 / E11A / Project Optimus / ICH M15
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
    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
      active
        ? 'bg-white text-pharma-800 shadow-sm'
        : 'text-slate-600 hover:text-slate-900'
    }`}
  >
    <Icon className="h-3.5 w-3.5" />
    <span>{label}</span>
  </button>
);

export default App;
