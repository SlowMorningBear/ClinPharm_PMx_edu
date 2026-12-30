import { shuffledOptions, visibleOptionLabel } from '@web/utils/assessment';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clipboard,
  Code2,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Link2,
  Mail,
  MessageSquare,
  Play,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { CaseModule, Guidance, Precedent } from '@library/schema/schemas';
import { CASE_SUMMARIES } from '@web/data/libraryMeta';
import { loadCaseById, loadGuidances, loadPrecedents } from '@web/data/libraryLoader';
import { CURRICULUM_TRACKS, getTrackForCase } from '@web/data/curriculumTracks';
import { ModalityPill, ProvenanceBadge, VerificationBadge } from '@web/components/Badges';
import { MathFormula } from '@web/components/MathFormula';
import { SimulatorHost } from '@web/components/simulators/SimulatorHost';
import {
  MiddStrategyMatrixPanel,
  MultiIssueDecisionWorkbench,
  ProgramCascadeMap,
  RegulatoryPushbackQAPanel,
  StudyDesignBlueprintPanel,
} from '@web/components/ProgramDossierPanels';
import { buildAbsoluteShareUrl } from '@web/utils/hashRouter';
import type { CaseDecisionRecord, DecisionVerdict } from '@web/utils/learningProfile';

interface CaseStudioViewProps {
  caseId: string;
  initialAct?: number;
  initialQuestion?: string;
  completedCaseIds: string[];
  savedCaseDecision?: CaseDecisionRecord;
  onSelectCase: (id: string) => void;
  onActChange?: (act: number) => void;
  onToggleComplete: (id: string) => void;
  onRecordMainDecision?: (caseId: string, optionId: string, verdict: DecisionVerdict) => void;
  onRecordMiniDecision?: (
    caseId: string,
    issueId: string,
    optionId: string,
    verdict: DecisionVerdict
  ) => void;
  onBackToMap: () => void;
}

const ACTS = [
  { num: 1, label: 'Act 1 · 触发 & 问题链', icon: Mail },
  { num: 2, label: 'Act 2 · 多议题决策', icon: Users },
  { num: 3, label: 'Act 3 · 模拟 & MIDD', icon: FlaskConical },
  { num: 4, label: 'Act 4 · FDA 攻防', icon: Scale },
  { num: 5, label: 'Act 5 · 蓝图 & 模板', icon: MessageSquare },
] as const;

export const CaseStudioView: React.FC<CaseStudioViewProps> = ({
  caseId,
  initialAct = 1,
  initialQuestion,
  completedCaseIds,
  savedCaseDecision,
  onSelectCase,
  onActChange,
  onToggleComplete,
  onRecordMainDecision,
  onRecordMiniDecision,
  onBackToMap,
}) => {
  const [item, setItem] = useState<CaseModule | null>(null);
  const [guidancesList, setGuidancesList] = useState<Guidance[]>([]);
  const [precedentsList, setPrecedentsList] = useState<Precedent[]>([]);
  const [pyOutputByIdx, setPyOutputByIdx] = useState<Record<number, { running: boolean; text: string }>>({});

  useEffect(() => {
    let active = true;
    setItem(null);
    setPyOutputByIdx({});
    loadCaseById(caseId).then((loaded) => {
      if (active) setItem(loaded);
    });
    Promise.all([loadGuidances(), loadPrecedents()]).then(([g, p]) => {
      if (active) {
        setGuidancesList(g);
        setPrecedentsList(p);
      }
    });
    return () => {
      active = false;
    };
  }, [caseId]);

  const mainOptions = useMemo(() => shuffledOptions(item?.act2Decision.options ?? []), [item]);
  const [act, setAct] = useState<number>(initialAct);
  const [selectedStakeholderIdx, setSelectedStakeholderIdx] = useState<number>(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    savedCaseDecision?.main?.optionId ?? null
  );
  const [decisionLocked, setDecisionLocked] = useState<boolean>(
    Boolean(savedCaseDecision?.main)
  );
  const [showBlindSpotsEarly, setShowBlindSpotsEarly] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeIssueId, setActiveIssueId] = useState<string>('');
  const [issueSelections, setIssueSelections] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(savedCaseDecision?.mini ?? {}).map(([k, v]) => [k, v.optionId])
    )
  );
  const [issueLocked, setIssueLocked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      Object.keys(savedCaseDecision?.mini ?? {}).map((k) => [k, true])
    )
  );

  // Sync act / saved state when caseId or initialAct changes via URL or navigation
  useEffect(() => {
    setAct(initialAct);
  }, [initialAct, caseId]);

  useEffect(() => {
    setSelectedStakeholderIdx(0);
    setShowBlindSpotsEarly(false);
    setActiveIssueId('');
    setSelectedOptionId(savedCaseDecision?.main?.optionId ?? null);
    setDecisionLocked(Boolean(savedCaseDecision?.main));
    setIssueSelections(
      Object.fromEntries(
        Object.entries(savedCaseDecision?.mini ?? {}).map(([k, v]) => [k, v.optionId])
      )
    );
    setIssueLocked(
      Object.fromEntries(
        Object.keys(savedCaseDecision?.mini ?? {}).map((k) => [k, true])
      )
    );
  }, [caseId]);

  useEffect(() => {
    if (!initialQuestion || act !== 2 || item?.id !== caseId) return;
    if (initialQuestion !== 'main') setActiveIssueId(initialQuestion);
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById('decision-' + initialQuestion);
      section?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialQuestion, act, caseId, item]);

  const handleSetAct = (nextAct: number) => {
    setAct(nextAct);
    onActChange?.(nextAct);
  };

  // Reset interactive state when switching cases
  const switchCase = (newId: string) => {
    onSelectCase(newId);
    setAct(1);
    setSelectedStakeholderIdx(0);
    setShowBlindSpotsEarly(false);
    setActiveIssueId('');
  };

  const relatedPrecedents = useMemo(
    () =>
      item
        ? precedentsList.filter((p) => item.act4Resolution.relatedPrecedentIds.includes(p.id))
        : [],
    [item, precedentsList]
  );
  const relatedGuidances = useMemo(
    () =>
      item
        ? guidancesList.filter((g) => item.act4Resolution.relatedGuidanceIds.includes(g.id))
        : [],
    [item, guidancesList]
  );

  if (!item) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
        正在按需加载实战案例 {caseId} 全周期项目档案与定量引擎...
      </div>
    );
  }

  const dossier = item.programDossier;
  const effectiveIssueId =
    activeIssueId && dossier?.lifecycleIssues.some((i) => i.issueId === activeIssueId)
      ? activeIssueId
      : dossier?.lifecycleIssues[0]?.issueId ?? '';

  const totalDecisionPoints = 1 + (dossier?.lifecycleIssues.length ?? 0);
  const completedDecisionPoints =
    (decisionLocked ? 1 : 0) +
    (dossier?.lifecycleIssues.filter((i) => issueLocked[i.issueId]).length ?? 0);

  const isCompleted = completedCaseIds.includes(item.id);
  const selectedOption = item.act2Decision.options.find((o) => o.id === selectedOptionId);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadSnippet = (caseCode: string, language: string, idx: number, code: string) => {
    const ext =
      language === 'NONMEM'
        ? 'ctl'
        : language.startsWith('Python')
        ? 'py'
        : 'R';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseCode}_model_${idx + 1}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunPythonInBrowser = async (idx: number, code: string) => {
    setPyOutputByIdx((p) => ({
      ...p,
      [idx]: { running: true, text: '正在按需加载 Pyodide Python WebAssembly 运行环境并执行脚本...' },
    }));
    try {
      const win = window as unknown as {
        loadPyodide?: (opts?: { indexURL?: string }) => Promise<{
          runPythonAsync: (src: string) => Promise<unknown>;
          loadPackage?: (pkgs: string[]) => Promise<void>;
        }>;
        __pmxPyodideInstance?: {
          runPythonAsync: (src: string) => Promise<unknown>;
          loadPackage?: (pkgs: string[]) => Promise<void>;
        };
      };
      if (!win.loadPyodide) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('无法连接 Pyodide CDN，请下载 .py 文件到本地运行。'));
          document.head.appendChild(script);
        });
      }
      if (!win.__pmxPyodideInstance && win.loadPyodide) {
        win.__pmxPyodideInstance = await win.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
        });
      }
      const py = win.__pmxPyodideInstance!;
      if (
        (code.includes('numpy') ||
          code.includes('scipy') ||
          code.includes('sklearn') ||
          code.includes('pandas')) &&
        py.loadPackage
      ) {
        const pkgs: string[] = [];
        if (code.includes('numpy')) pkgs.push('numpy');
        if (code.includes('scipy')) pkgs.push('scipy');
        if (code.includes('pandas')) pkgs.push('pandas');
        if (code.includes('sklearn')) pkgs.push('scikit-learn');
        await py.loadPackage(pkgs);
      }
      const wrapped = `
import io, sys
_buf = io.StringIO()
_old = sys.stdout
sys.stdout = _buf
try:
${code
  .split('\n')
  .map((line) => '    ' + line)
  .join('\n')}
finally:
    sys.stdout = _old
_buf.getvalue()
`;
      const out = String(await py.runPythonAsync(wrapped));
      setPyOutputByIdx((p) => ({
        ...p,
        [idx]: { running: false, text: out.trim() || '✅ 脚本执行完毕（无控制台标准输出）。' },
      }));
    } catch (err) {
      setPyOutputByIdx((p) => ({
        ...p,
        [idx]: {
          running: false,
          text: `运行提示：${err instanceof Error ? err.message : String(err)}（可点击“下载脚本”在本地 Python 运行）`,
        },
      }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Case Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBackToMap}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回分类案例库
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={item.id}
            onChange={(e) => switchCase(e.target.value)}
            aria-label="快速切换案例"
            className="max-w-xs sm:max-w-md rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm outline-none focus:border-pharma-500"
          >
            {CURRICULUM_TRACKS.map((track) => {
              const trackCases = CASE_SUMMARIES.filter((c) => track.caseIds.includes(c.id));
              if (trackCases.length === 0) return null;
              return (
                <optgroup key={track.id} label={track.shortTitleZh}>
                  {trackCases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {completedCaseIds.includes(c.id) ? '✓ ' : ''}
                      {c.id} · {c.titleZh.slice(0, 34)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>

          <div className="hidden lg:flex items-center gap-1">
            {CASE_SUMMARIES.filter((c) => getTrackForCase(item.id).caseIds.includes(c.id)).map((c) => (
              <button
                key={c.id}
                onClick={() => switchCase(c.id)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-bold transition ${
                  c.id === item.id
                    ? 'bg-pharma-700 text-white shadow-sm'
                    : completedCaseIds.includes(c.id)
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
                title={c.titleZh}
              >
                {c.id}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Case Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-pharma-700 px-2.5 py-1 font-mono text-xs font-bold text-white">
              {item.id}
            </span>
            <ModalityPill modality={item.modality} />
            <ProvenanceBadge tag={item.scenarioProvenance} />
            <VerificationBadge status={item.verificationStatus} date={item.lastVerified} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  'share-case',
                  buildAbsoluteShareUrl({ tab: 'studio', caseId: item.id, act })
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {copiedId === 'share-case' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  已复制直达链接
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  复制直达链接
                </>
              )}
            </button>
            <button
              onClick={() => onToggleComplete(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isCompleted
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isCompleted ? '已掌握本案例' : '标记为已掌握'}
            </button>
          </div>
        </div>

        <h1 className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">{item.titleZh}</h1>
        <p className="mt-0.5 font-mono text-xs text-slate-500">{item.titleEn}</p>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.subtitleZh}</p>

        {/* Disclaimer strip separating illustrative scenario vs verified precedents */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200/80">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pharma-600" />
            <span>{item.scenarioDisclaimerZh}</span>
          </div>
          {dossier && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-md bg-pharma-100 px-2 py-0.5 text-pharma-800">
                全周期档案：1 核心 + {dossier.lifecycleIssues.length} 级联议题
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200">
                决策进度：{completedDecisionPoints} / {totalDecisionPoints}
              </span>
            </div>
          )}
        </div>

        {/* 5-Act Stepper */}
        <div
          role="tablist"
          aria-label="Case 5-Act Navigation"
          className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5"
        >
          {ACTS.map(({ num, label, icon: Icon }) => {
            const active = act === num;
            return (
              <button
                key={num}
                role="tab"
                aria-selected={active}
                onClick={() => handleSetAct(num)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-pharma-600 bg-pharma-600 text-white shadow-sm'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ACT 1: THE TRIGGER + FULL-LIFECYCLE CASCADE MAP */}
      {act === 1 && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <FileText className="h-4 w-4 text-sky-400" />
                  <span>
                    {item.act1Trigger.artifactType === 'EMAIL' && 'Internal Pharma Email'}
                    {item.act1Trigger.artifactType === 'FDA_IR' && 'FDA Information Request / Feedback'}
                    {item.act1Trigger.artifactType === 'EOP2_MINUTES' && 'FDA Preliminary Written Responses'}
                    {item.act1Trigger.artifactType === 'TEAM_DECK' && 'Global Development Team Slide'}
                  </span>
                </div>
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/30">
                  {item.act1Trigger.urgencyTag}
                </span>
              </div>

              <div className="space-y-1.5 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500">From: </span>
                  <span className="font-medium text-slate-800">{item.act1Trigger.sender}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">To: </span>
                  <span className="text-slate-700">{item.act1Trigger.recipient}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Subject: </span>
                  <span className="font-bold text-slate-900">{item.act1Trigger.subject}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  {item.act1Trigger.timestamp}
                </div>
              </div>

              <div className="whitespace-pre-line px-5 py-4 font-sans text-sm leading-relaxed text-slate-800">
                {item.act1Trigger.bodyEn}
              </div>
            </div>

            <div className="rounded-2xl border border-pharma-200 bg-pharma-50/60 p-5">
              <h3 className="text-sm font-bold text-pharma-950">中文场景导读与核心矛盾</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {item.act1Trigger.walkthroughZh}
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                项目分子档案 (Asset Profile)
              </h3>
              <dl className="mt-3 divide-y divide-slate-100">
                {item.act1Trigger.assetProfile.map((row) => (
                  <div key={row.label} className="py-2.5">
                    <dt className="text-[11px] font-semibold text-slate-500">{row.label}</dt>
                    <dd className="mt-0.5 text-xs font-medium text-slate-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                本案例核心学习目标
              </h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
                {item.learningObjectivesZh.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-pharma-100 font-mono text-[10px] font-bold text-pharma-700">
                      {idx + 1}
                    </span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          </div>

          {dossier && (
            <ProgramCascadeMap
              dossier={dossier}
              onJumpToIssueDecision={(issId) => {
                setActiveIssueId(issId);
                setAct(2);
              }}
            />
          )}
        </div>
      )}

      {/* ACT 2: STAKEHOLDERS & DECISION */}
      {act === 2 && (
        <div className="space-y-6">
          {/* Stakeholder Consultation Room */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  第一步：跨部门听证室（阅读各方原始发言与立场上报）
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  默认开启<strong>盲审实战模式</strong>：提交最终拍板前隐藏各方“潜台词与专业盲区”，还原真实会议现场。
                </p>
              </div>
              {!decisionLocked && (
                <button
                  onClick={() => setShowBlindSpotsEarly((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  {showBlindSpotsEarly ? '隐藏盲区提示' : '临时查看部门盲区提示'}
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {item.act2Decision.stakeholders.map((st, idx) => (
                <button
                  key={st.group}
                  onClick={() => setSelectedStakeholderIdx(idx)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedStakeholderIdx === idx
                      ? 'border-pharma-600 bg-pharma-50 text-pharma-800 shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                  }`}
                >
                  {st.group}
                </button>
              ))}
            </div>

            {(() => {
              const st = item.act2Decision.stakeholders[selectedStakeholderIdx] ?? item.act2Decision.stakeholders[0];
              return (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                  <div className="text-xs font-bold text-pharma-700">
                    {st.personaTitle} · {st.group}
                  </div>
                  <blockquote className="mt-2 border-l-4 border-pharma-400 bg-white p-3.5 text-sm italic leading-relaxed text-slate-800">
                    "{st.quoteEn}"
                  </blockquote>
                  {(decisionLocked || showBlindSpotsEarly) ? (
                    <>
                      <p className="mt-3 text-xs leading-relaxed text-slate-700">
                        <strong>潜台词解析：</strong>
                        {st.subtextZh}
                      </p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900">
                          <div className="font-bold">合理关切 (Valid Concern)</div>
                          <p className="mt-1 leading-relaxed">{st.validConcernZh}</p>
                        </div>
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                          <div className="font-bold">专业盲区 (Blind Spot)</div>
                          <p className="mt-1 leading-relaxed">{st.blindSpotZh}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="mt-2.5 text-[11px] text-slate-500">
                      🔒 潜台词与专业盲区解析将在你提交战略决策后自动解锁（可点击右上角手动提前查阅）。
                    </p>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Decision Point */}
          <div id="decision-main" tabIndex={-1} className="scroll-mt-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">第二步：做出你的战略决策</h2>
            <p className="mt-1 text-sm text-slate-600">{item.act2Decision.promptZh}</p>

            <div className="mt-4 grid gap-3">
              {mainOptions.map((opt) => {
                const chosen = selectedOptionId === opt.id;
                const cleanLabel = visibleOptionLabel(opt.label);
                const verdictStyle =
                  opt.verdict === 'OPTIMAL'
                    ? 'border-emerald-400 bg-emerald-50/50'
                    : opt.verdict === 'SUBOPTIMAL'
                    ? 'border-amber-400 bg-amber-50/50'
                    : 'border-rose-400 bg-rose-50/50';
                return (
                  <button
                    key={opt.id}
                    onClick={() => setSelectedOptionId(opt.id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      decisionLocked
                        ? chosen
                          ? `${verdictStyle} ring-2 ring-offset-1 ring-pharma-500/30`
                          : opt.verdict === 'OPTIMAL'
                          ? 'border-emerald-300 bg-emerald-50/30'
                          : 'border-slate-200 bg-white opacity-85 hover:opacity-100'
                        : chosen
                        ? 'border-pharma-600 bg-pharma-50/80 ring-2 ring-pharma-500/25'
                        : 'border-slate-200 bg-white hover:border-pharma-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{cleanLabel}</span>
                      {decisionLocked && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            opt.verdict === 'OPTIMAL'
                              ? 'bg-emerald-600 text-white'
                              : opt.verdict === 'SUBOPTIMAL'
                              ? 'bg-amber-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {opt.verdict === 'OPTIMAL' && '✓ 本题最优 (OPTIMAL)'}
                          {opt.verdict === 'SUBOPTIMAL' && '△ 似是而非 / 次优 (SUBOPTIMAL)'}
                          {opt.verdict === 'HIGH_RISK' && '✕ 高监管/科学风险 (HIGH RISK)'}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{opt.summaryZh}</p>
                  </button>
                );
              })}
            </div>

            {!decisionLocked && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200">
                <span className="text-xs text-slate-600">
                  {selectedOption
                    ? `已暂选「${visibleOptionLabel(selectedOption.label).slice(0, 32)}...」，点击右侧按钮正式锁定并揭晓专家盲审结果。`
                    : '请先审慎阅读全部 4 个备选方案并点选你的战略决策（点击前不会剧透对错）。'}
                </span>
                <button
                  disabled={!selectedOption}
                  onClick={() => {
                    setDecisionLocked(true);
                    if (selectedOption) {
                      onRecordMainDecision?.(item.id, selectedOption.id, selectedOption.verdict);
                    }
                  }}
                  className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                    selectedOption
                      ? 'bg-pharma-700 text-white shadow-sm hover:bg-pharma-800'
                      : 'cursor-not-allowed bg-slate-200 text-slate-400'
                  }`}
                >
                  🔒 确认提交决策并揭晓评审
                </button>
              </div>
            )}

            {decisionLocked && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <button className="rounded-full border border-blue-300 px-4 py-2 font-bold text-blue-800" onClick={() => {
                  setSelectedOptionId(null);
                  setDecisionLocked(false);
                  setShowBlindSpotsEarly(false);
                }}>重新作答主决策</button>
                <span>提交后更新最近成绩，保留首次结果。查看其他选项不会改变成绩。</span>
              </div>
            )}
            {decisionLocked && selectedOption && (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-900 p-5 text-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    {selectedOption.verdict === 'OPTIMAL' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-400" />
                    )}
                    深度评估复盘：{visibleOptionLabel(selectedOption.label)}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    提示：点击上方任意其他方案即可逐一对比为什么其余备选暗藏陷阱
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-sky-300">FDA 监管评估</div>
                    <p className="mt-1 text-slate-200">{selectedOption.regulatoryRiskZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-emerald-300">科学定量剖析</div>
                    <p className="mt-1 text-slate-200">{selectedOption.scientificCritiqueZh}</p>
                  </div>
                  <div className="rounded-lg bg-white/10 p-3">
                    <div className="font-bold text-amber-300">跨部门落地影响</div>
                    <p className="mt-1 text-slate-200">{selectedOption.crossFunctionalImpactZh}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {dossier && (
            <MultiIssueDecisionWorkbench
              dossier={dossier}
              activeIssueId={effectiveIssueId}
              onSelectIssue={(issId) => setActiveIssueId(issId)}
              selections={issueSelections}
              locked={issueLocked}
              onChooseOption={(issId, optId) =>
                setIssueSelections((prev) => ({ ...prev, [issId]: optId }))
              }
              onRetryIssue={(issId) => {
                setIssueLocked(prev => ({ ...prev, [issId]: false }));
                setIssueSelections(prev => ({ ...prev, [issId]: '' }));
              }}
              onLockIssue={(issId) => {
                setIssueLocked((prev) => ({ ...prev, [issId]: true }));
                const chosenOptId = issueSelections[issId];
                const issue = dossier.lifecycleIssues.find((x) => x.issueId === issId);
                const chosenOpt = issue?.miniDecision.options.find((o) => o.id === chosenOptId);
                if (chosenOpt) {
                  onRecordMiniDecision?.(item.id, issId, chosenOpt.id, chosenOpt.verdict);
                }
              }}
            />
          )}
        </div>
      )}

      {/* ACT 3: INTERACTIVE SIMULATOR, FORMULAS & CODE */}
      {act === 3 && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {item.act3Quantitative.simulatorTitleZh}
                </h2>
                <p className="text-xs text-slate-500">
                  所有数学方程均经过 Python/NumPy 参考实现与 Vitest 单元测试双重校验
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Python ↔ TS 数值校验通过
              </span>
            </div>
            <SimulatorHost
              type={item.act3Quantitative.simulatorType}
              preset={item.act3Quantitative.simulatorPreset}
              caseId={item.id}
            />
          </div>

          {/* Guided Experiments */}
          <div className="grid gap-4 md:grid-cols-2">
            {item.act3Quantitative.guidedExperimentsZh.map((exp, idx) => (
              <div key={idx} className="rounded-2xl border border-pharma-200 bg-pharma-50/50 p-4">
                <div className="text-xs font-bold text-pharma-800">{exp.title}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                  <strong>操作指引：</strong>
                  {exp.instructionZh}
                </p>
                <p className="mt-2 rounded-lg bg-white p-2.5 text-xs leading-relaxed text-slate-800 ring-1 ring-pharma-100">
                  <strong>核心洞见：</strong>
                  {exp.takeawayZh}
                </p>
              </div>
            ))}
          </div>

          {dossier && <MiddStrategyMatrixPanel dossier={dossier} />}

          {/* Mathematical Formulas (KaTeX) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">核心定量公式推导与量纲说明</h3>
            <div className="mt-4 space-y-4">
              {item.act3Quantitative.formulas.map((f, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="text-xs font-bold text-slate-800">{f.title}</div>
                  <div className="my-2 rounded-lg bg-white px-4 py-2 ring-1 ring-slate-200/70">
                    <MathFormula latex={f.latex} />
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {f.variablesZh.map((v, vi) => (
                      <li key={vi}>• {v}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs font-medium text-pharma-800">
                    物理/药理意义：{f.interpretationZh}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* NONMEM / mrgsolve / R Code Snippets */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-pharma-600" />
              <h3 className="text-sm font-bold text-slate-900">
                定量药理工业界实操代码参考（NONMEM / mrgsolve / R）
              </h3>
            </div>
            <div className="mt-4 space-y-4">
              {item.act3Quantitative.codeSnippets.map((snip, idx) => (
                <div key={idx} className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-2.5 text-xs text-white">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                        {snip.language}
                      </span>
                      <span className="font-semibold">{snip.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {snip.language.startsWith('Python') && (
                        <button
                          type="button"
                          disabled={pyOutputByIdx[idx]?.running}
                          onClick={() => handleRunPythonInBrowser(idx, snip.code)}
                          className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30 disabled:opacity-50"
                        >
                          <Play className="h-3 w-3" />
                          {pyOutputByIdx[idx]?.running ? '运行中...' : '浏览器在线运行 (WASM)'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadSnippet(item.id, snip.language, idx, snip.code)}
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
                      >
                        <Download className="h-3 w-3" />
                        下载脚本
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(`code-${idx}`, snip.code)}
                        className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
                      >
                        {copiedId === `code-${idx}` ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-300" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Clipboard className="h-3 w-3" />
                            复制代码
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="bg-slate-50 px-4 py-2 text-xs text-slate-600 border-b border-slate-200">
                    {snip.purposeZh}
                  </div>
                  <pre className="overflow-x-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-sky-100">
                    <code>{snip.code}</code>
                  </pre>
                  {pyOutputByIdx[idx] && (
                    <div className="border-t border-slate-800 bg-slate-900 p-3 font-mono text-[11px] text-emerald-300">
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Pyodide WebAssembly 实时输出
                      </div>
                      <pre className="whitespace-pre-wrap">{pyOutputByIdx[idx].text}</pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACT 4: REGULATORY RESOLUTION & VERIFIED PRECEDENTS */}
      {act === 4 && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">权威监管解题总览</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {item.act4Resolution.executiveSummaryZh}
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {item.act4Resolution.stepByStepStrategyZh.map((st, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="text-xs font-bold text-pharma-800">{st.stepTitle}</div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{st.detailZh}</p>
                  <div className="mt-3 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200">
                    关键交付物：{st.deliverable}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs font-bold text-amber-900">FDA 真实审评博弈与监管动态解析</div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-950">
                {item.act4Resolution.fdaNegotiationDynamicsZh}
              </p>
            </div>
          </div>

          {dossier && <RegulatoryPushbackQAPanel dossier={dossier} />}

          {/* Linked Verified FDA Precedents */}
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-blue-600" />
              关联真实 FDA 审评先例档案（Verified FDA Precedents）
            </h3>
            {relatedPrecedents.map((p) => (
              <div key={p.id} className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {p.brandName} ({p.drugName})
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {p.applicationNumber} · {p.applicationNumber.includes('Discontinued') ? `Published ${p.approvalYear}` : p.approvalYear}
                    </span>
                    <ProvenanceBadge tag={p.provenanceTag} />
                  </div>
                  <VerificationBadge status={p.verificationStatus} date={p.lastVerified} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Sponsor: {p.sponsor} · Approved Regimen: <strong>{p.approvedRegimen}</strong>
                </p>

                <div className="mt-4 grid gap-3 md:grid-cols-3 text-xs leading-relaxed">
                  <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
                    <div className="font-bold text-slate-800">申办方主张 (Sponsor Position)</div>
                    <p className="mt-1 text-slate-600">{p.sponsorPositionZh}</p>
                  </div>
                  <div className="rounded-xl bg-rose-50/60 p-3 ring-1 ring-rose-200/70">
                    <div className="font-bold text-rose-900">FDA 审评挑战 (FDA Challenge)</div>
                    <p className="mt-1 text-rose-950/85">{p.fdaChallengeZh}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 p-3 ring-1 ring-emerald-200/70">
                    <div className="font-bold text-emerald-900">最终监管结局 (Resolution)</div>
                    <p className="mt-1 text-emerald-950/85">{p.regulatoryResolutionZh}</p>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {p.keyQuantitativeFacts.map((qf, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 text-xs">
                      <div className="text-[11px] font-semibold text-slate-500">{qf.parameter}</div>
                      <div className="mt-0.5 font-mono font-bold text-pharma-800">{qf.value}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{qf.context}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Linked Official Guidances & Citations */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">核心 FDA / ICH 指南依据与一手引用</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {relatedGuidances.map((g) => (
                <div key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-pharma-700">{g.code}</span>
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                      {g.status} · {g.effectiveDate}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{g.titleZh}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{g.summaryZh}</p>
                  {g.citations[0] && (
                    <a
                      href={g.citations[0].url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-pharma-600 hover:underline"
                    >
                      查看官方来源
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACT 5: CROSS-FUNCTIONAL PLAYBOOK, STUDY BLUEPRINT & WORKPLACE TEMPLATE */}
      {act === 5 && (
        <div className="space-y-6">
          {dossier && <StudyDesignBlueprintPanel dossier={dossier} />}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              跨部门沟通与谈判实战话术（How to Talk to Functional Partners）
            </h2>
            <div className="mt-4 space-y-4">
              {item.act5Playbook.talkingPoints.map((tp, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-pharma-700 px-2.5 py-1 text-xs font-bold text-white">
                      对象：{tp.group}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      核心目标：{tp.objectiveZh}
                    </span>
                  </div>
                  <blockquote className="mt-3 rounded-lg border-l-4 border-emerald-500 bg-white p-3.5 text-xs leading-relaxed text-slate-800">
                    "{tp.whatToSayEn}"
                  </blockquote>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-lg bg-emerald-50/70 p-2.5 text-emerald-900">
                      <strong>为什么有效：</strong>
                      {tp.whyItWorksZh}
                    </div>
                    <div className="rounded-lg bg-rose-50/70 p-2.5 text-rose-900">
                      <strong>避坑警示：</strong>
                      {tp.pitfallToAvoidZh}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Copyable Workplace Template */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-5 py-3 text-white">
              <div>
                <div className="text-xs font-bold text-sky-300">
                  {item.act5Playbook.workplaceTemplate.templateType}
                </div>
                <div className="text-sm font-bold">{item.act5Playbook.workplaceTemplate.title}</div>
              </div>
              <button
                onClick={() =>
                  handleCopy('tpl', item.act5Playbook.workplaceTemplate.contentEn)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400"
              >
                {copiedId === 'tpl' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已复制到剪贴板
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3.5 w-3.5" />
                    一键复制英文工作模板
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap bg-slate-50 p-5 font-mono text-xs leading-relaxed text-slate-800">
              {item.act5Playbook.workplaceTemplate.contentEn}
            </pre>
            <div className="border-t border-slate-200 bg-pharma-50/50 px-5 py-3 text-xs text-slate-700">
              <strong>使用说明：</strong>
              {item.act5Playbook.workplaceTemplate.usageNotesZh}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Prev/Next Act Navigation */}
      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        <button
          disabled={act <= 1}
          onClick={() => setAct((a) => Math.max(1, a - 1))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          上一幕
        </button>

        {act < 5 ? (
          <button
            onClick={() => setAct((a) => Math.min(5, a + 1))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pharma-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-pharma-600"
          >
            进入 Act {act + 1}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            onClick={() => {
              if (!isCompleted) onToggleComplete(item.id);
              const nextIdx = CASE_SUMMARIES.findIndex((c) => c.id === item.id) + 1;
              if (nextIdx < CASE_SUMMARIES.length) {
                switchCase(CASE_SUMMARIES[nextIdx].id);
              } else {
                onBackToMap();
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            完成本案例并继续下一课
          </button>
        )}
      </div>
    </div>
  );
};
