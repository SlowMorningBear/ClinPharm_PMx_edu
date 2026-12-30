import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileCheck2,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  loadGuidances,
  loadLedger,
  loadPlaybooks,
  loadPrecedents,
} from '@web/data/libraryLoader';
import type { Guidance, Playbook, Precedent, VerificationLedger } from '@library/schema/schemas';
import { LIBRARY_COUNTS } from '@web/data/libraryMeta';
import { ModalityPill, ProvenanceBadge, VerificationBadge } from '@web/components/Badges';

import type { VaultTab } from '@web/utils/hashRouter';
import { ResourceRecovery } from '@web/components/ResourceRecovery';

import { GuidanceSources } from '@web/components/GuidanceSources';
import { EvidenceRegister } from '@web/components/EvidenceRegister';
import type { EvidenceIndex } from '@library/evidence';

export { GuidanceSources };

export const KnowledgeVaultView: React.FC<{ tab: VaultTab; setTab: (tab: VaultTab) => void }> = ({ tab, setTab }) => {
  const [failed, setFailed] = useState(false);
  const [retries, setRetries] = useState(0);
  useEffect(() => { setRetries(0); setQuery(''); }, [tab]);
  const [query, setQuery] = useState('');
  const [guidances, setGuidances] = useState<Guidance[] | null>(null);
  const [precedents, setPrecedents] = useState<Precedent[] | null>(null);
  const [playbooks, setPlaybooks] = useState<Playbook[] | null>(null);
  const [evidence, setEvidence] = useState<EvidenceIndex | null>(null);
  const [ledger, setLedger] = useState<VerificationLedger | null>(null);

  // Split lazy-load strictly per active tab
  useEffect(() => {
    let active = true;
    setFailed(false);
    const onError = () => { if (active) setFailed(true); };
    if (tab === 'guidances' && !guidances) {
      loadGuidances().then((d) => active && setGuidances(d), onError);
    } else if (tab === 'precedents' && !precedents) {
      loadPrecedents().then((d) => active && setPrecedents(d), onError);
    } else if (tab === 'playbooks' && !playbooks) {
      loadPlaybooks().then((d) => active && setPlaybooks(d), onError);
    } else if (tab === 'audit' && !ledger) {
      Promise.all([loadLedger(), import('@web/data/vault/evidence.json')]).then(([d, module]) => {
        if (active) {
          setEvidence(module.default as EvidenceIndex);
          setLedger(d);
        }
      }, onError);
    }
    return () => {
      active = false;
    };
  }, [tab, guidances, precedents, playbooks, ledger, retries]);

  const vault = {
    guidances: guidances ?? [],
    precedents: precedents ?? [],
    playbooks: playbooks ?? [],
    ledger: ledger ?? { schemaVersion: '', entries: [], lastUpdated: '', policySummary: '' },
  };
  const activeTabLoading =
    (tab === 'guidances' && !guidances) ||
    (tab === 'precedents' && !precedents) ||
    (tab === 'playbooks' && !playbooks) ||
    (tab === 'audit' && !ledger);

  const q = query.trim().toLowerCase();

  const filteredGuidances = useMemo(
    () =>
      vault.guidances.filter(
        (g) =>
          !q ||
          g.code.toLowerCase().includes(q) ||
          g.titleEn.toLowerCase().includes(q) ||
          g.titleZh.toLowerCase().includes(q) ||
          g.summaryZh.toLowerCase().includes(q)
      ),
    [guidances, q]
  );

  const filteredPrecedents = useMemo(
    () =>
      vault.precedents.filter(
        (p) =>
          !q ||
          p.drugName.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.applicationNumber.toLowerCase().includes(q) ||
          p.indication.toLowerCase().includes(q) ||
          p.modality.toLowerCase().includes(q)
      ),
    [precedents, q]
  );

  const filteredPlaybooks = useMemo(
    () =>
      vault.playbooks.filter(
        (pb) =>
          !q ||
          pb.group.toLowerCase().includes(q) ||
          pb.titleZh.toLowerCase().includes(q) ||
          pb.missionOverlapZh.toLowerCase().includes(q)
      ),
    [playbooks, q]
  );

  const search = {
    guidances: { label: '搜索指南编号或关键词', count: filteredGuidances.length },
    precedents: { label: '搜索药名、适应症或申请号', count: filteredPrecedents.length },
    playbooks: { label: '搜索职能部门或手册', count: filteredPlaybooks.length },
    audit: null,
  }[tab];

  if (failed) return <ResourceRecovery message="档案资源加载失败。" retry={retries < 2 ? () => setRetries(r => r + 1) : undefined} />;

  if (activeTabLoading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
        正在按需加载对应档案分块数据...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#dadce0] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#1f1f1f]">
              知识库、监管档案与复核记录
            </h1>
            <p className="mt-1 text-xs text-[#5f6368]">
              历史复核标记仅对应当时的检查范围。书目信息核对与原文对教学结论的支持程度需要分别评估。
            </p>
          </div>

          {search && <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#5f6368]" />
            <input
              type="search" aria-label={search.label}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={search.label}
              className="w-full rounded-full border border-[#dadce0] bg-[#f0f4f9] py-2 pl-10 pr-4 text-xs text-[#1f1f1f] outline-none transition focus:border-[#1a73e8] focus:bg-white focus:ring-2 focus:ring-[#1a73e8]/20"
            />
          </div>}
        </div>

        <nav className="mt-4 grid grid-cols-2 gap-2 border-t border-[#e8eaed] pt-4 sm:flex sm:flex-wrap" aria-label="法规档案分类">
          <VaultTabBtn
            active={tab === 'guidances'}
            onClick={() => setTab('guidances')}
            icon={Scale}
            shortLabel="监管指南"
            label={`EMA / FDA / ICH 指南 (${LIBRARY_COUNTS.guidances})`}
          />
          <VaultTabBtn
            active={tab === 'precedents'}
            onClick={() => setTab('precedents')}
            icon={BookOpen}
            shortLabel="审评先例"
            label={`审评与历史先例 (${LIBRARY_COUNTS.precedents})`}
          />
          <VaultTabBtn
            active={tab === 'playbooks'}
            onClick={() => setTab('playbooks')}
            icon={Users}
            shortLabel="协作手册"
            label={`跨部门实战手册 (${LIBRARY_COUNTS.playbooks})`}
          />
          <VaultTabBtn
            active={tab === 'audit'}
            onClick={() => setTab('audit')}
            icon={FileCheck2}
            shortLabel="复核台账"
            label={`复核台账 (${LIBRARY_COUNTS.auditEntries})`}
          />
        </nav>
        {search && q && <p role="status" className="mt-3 text-sm text-slate-600">
          {search.count ? `本分类找到 ${search.count} 项` : '本分类没有匹配项，请尝试其他关键词或清空搜索。'}
        </p>}
      </div>

      {/* TAB 1: GUIDANCES */}
      {tab === 'guidances' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredGuidances.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-pharma-700 px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {g.code}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {g.agency} · {g.status} · {g.effectiveDate}
                  </span>
                </div>
                <VerificationBadge status={g.verificationStatus} date={g.lastVerified} />
              </div>

              <h3 className="mt-2.5 text-sm font-bold text-slate-900">{g.titleZh}</h3>
              <p className="font-mono text-[11px] text-slate-400">{g.titleEn}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{g.summaryZh}</p>

              <div className="mt-3 space-y-2">
                {g.keyThresholds.map((t, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-slate-800">{t.metric}</span>
                      <span className="font-mono text-[11px] font-bold text-pharma-700">
                        {t.threshold}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{t.implicationZh}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-lg bg-amber-50/60 p-2.5 text-[11px] text-amber-900">
                <strong>常见踩坑：</strong> {g.practicalPitfallsZh.join('；')}
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap gap-1">
                  {g.modalities.slice(0, 4).map((m) => (
                    <ModalityPill key={m} modality={m} />
                  ))}
                </div>
                <GuidanceSources citations={g.citations} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: PRECEDENTS */}
      {tab === 'precedents' && (
        <div className="space-y-4">
          {filteredPrecedents.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-slate-900">
                    {p.brandName} ({p.drugName})
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                    {p.applicationNumber} · {p.applicationNumber.includes('Discontinued') ? `Published ${p.approvalYear}` : p.approvalYear}
                  </span>
                  <ModalityPill modality={p.modality} />
                  <ProvenanceBadge tag={p.provenanceTag} />
                </div>
                <VerificationBadge status={p.verificationStatus} date={p.lastVerified} />
              </div>

              <p className="mt-1.5 text-xs text-slate-600">
                <strong>Sponsor:</strong> {p.sponsor} · <strong>Indication:</strong> {p.indication}{' '}
                · <strong>Approved Regimen:</strong> {p.approvedRegimen}
              </p>

              <div className="mt-3 grid gap-3 md:grid-cols-3 text-xs leading-relaxed">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold text-slate-800">申办方立场</div>
                  <p className="mt-1 text-slate-600">{p.sponsorPositionZh}</p>
                </div>
                <div className="rounded-xl bg-rose-50/60 p-3">
                  <div className="font-bold text-rose-900">FDA 质疑与挑战</div>
                  <p className="mt-1 text-rose-950/85">{p.fdaChallengeZh}</p>
                </div>
                <div className="rounded-xl bg-emerald-50/60 p-3">
                  <div className="font-bold text-emerald-900">最终结局与标签影响</div>
                  <p className="mt-1 text-emerald-950/85">{p.regulatoryResolutionZh}</p>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {p.keyQuantitativeFacts.map((f, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-200 p-2.5 text-xs">
                    <div className="text-[11px] font-semibold text-slate-500">{f.parameter}</div>
                    <div className="font-mono font-bold text-pharma-800">{f.value}</div>
                    <div className="text-[11px] text-slate-500">{f.context}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: PLAYBOOKS */}
      {tab === 'playbooks' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {filteredPlaybooks.map((pb) => (
            <div key={pb.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-pharma-700 px-2.5 py-1 text-xs font-bold text-white">
                  {pb.group}
                </span>
                <VerificationBadge status={pb.verificationStatus} date={pb.lastVerified} />
              </div>
              <h3 className="mt-2.5 text-base font-bold text-slate-900">{pb.titleZh}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{pb.missionOverlapZh}</p>

              <div className="mt-4 space-y-3">
                {pb.commonFrictionPoints.map((fp, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                    <div className="font-bold text-rose-800">高频摩擦：{fp.conflictZh}</div>
                    <p className="mt-1 text-slate-600">
                      <strong>对方动机：</strong>
                      {fp.theirIncentiveZh}
                    </p>
                    <p className="mt-1 text-slate-800">
                      <strong>临药破局：</strong>
                      {fp.cpStrategyZh}
                    </p>
                    <blockquote className="mt-2 rounded bg-white p-2.5 font-sans italic text-slate-700 ring-1 ring-slate-200">
                      "{fp.examplePhraseEn}"
                    </blockquote>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl bg-pharma-50/60 p-3 text-xs">
                <div className="font-bold text-pharma-900">跨部门合作黄金法则</div>
                <ul className="mt-1.5 space-y-1 text-slate-700">
                  {pb.goldenRulesZh.map((r, idx) => (
                    <li key={idx}>• {r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: VERIFICATION AUDIT LEDGER */}
      {tab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {evidence && <EvidenceRegister data={evidence} />}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                历史复核与更正记录
              </div>
              <p className="mt-1 text-xs text-slate-600">{vault.ledger.policySummary}</p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              Last Updated: {vault.ledger.lastUpdated}
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Item ID</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">历史状态</th>
                  <th className="px-3 py-2.5">Auditor & Date</th>
                  <th className="px-3 py-2.5">Checks & Corrections</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vault.ledger.entries.map((entry) => (
                  <tr key={entry.itemId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                      {entry.itemId}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{entry.itemType}</td>
                    <td className="px-3 py-2.5">
                      <VerificationBadge status={entry.status} />
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      <div>{entry.auditor}</div>
                      <div className="font-mono text-[10px] text-slate-400">{entry.auditDate}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      <div>{entry.checksPerformed.join(' · ')}</div>
                      {entry.correctionsMade.length > 0 && (
                        <div className="mt-1 text-[11px] font-medium text-amber-800">
                          审计修正：{entry.correctionsMade.join('；')}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

const VaultTabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.FC<{ className?: string }>;
  label: string;
  shortLabel: string;
}> = ({ active, onClick, icon: Icon, label, shortLabel }) => (
  <button
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1 py-2 text-xs sm:px-3.5 font-semibold transition ${
      active
        ? 'bg-pharma-700 text-white shadow-sm'
        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    }`}
  >
    <Icon className="hidden h-3.5 w-3.5 sm:block" />
    <span className="sm:hidden">{shortLabel}</span>
    <span className="hidden sm:inline">{label}</span>
  </button>
);
