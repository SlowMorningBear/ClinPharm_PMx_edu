import { useLanguage, useText } from '../i18n';
import { useLocalized, localizeContent } from '../i18n/content';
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
import { GuidanceStatus, ModalityPill, ProvenanceBadge, VerificationBadge } from '@web/components/Badges';

import type { VaultTab } from '@web/utils/hashRouter';
import { ResourceRecovery } from '@web/components/ResourceRecovery';

import { GuidanceSources } from '@web/components/GuidanceSources';
import { EvidenceRegister } from '@web/components/EvidenceRegister';
import type { EvidenceIndex } from '@library/evidence';

export { GuidanceSources };

export const KnowledgeVaultView: React.FC<{ tab: VaultTab; setTab: (tab: VaultTab) => void }> = ({ tab, setTab }) => {
  const t = useText();
  const language = useLanguage();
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
    guidances: useLocalized(guidances) ?? [],
    precedents: useLocalized(precedents) ?? [],
    playbooks: useLocalized(playbooks) ?? [],
    ledger: useLocalized(ledger) ?? { schemaVersion: '', entries: [], lastUpdated: '', policySummary: '' },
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
        (g, index) =>
          !q ||
          g.code.toLowerCase().includes(q) ||
          g.titleEn.toLowerCase().includes(q) ||
          guidances![index].titleZh.toLowerCase().includes(q) ||
          localizeContent(guidances![index], 'en').titleZh.toLowerCase().includes(q) ||
          guidances![index].summaryZh.toLowerCase().includes(q) ||
          localizeContent(guidances![index], 'en').summaryZh.toLowerCase().includes(q)
      ),
    [vault.guidances, guidances, q]
  );

  const filteredPrecedents = useMemo(
    () =>
      vault.precedents.filter(
        (p, index) =>
          !q ||
          p.drugName.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.applicationNumber.toLowerCase().includes(q) ||
          precedents![index].indication.toLowerCase().includes(q) ||
          localizeContent(precedents![index], 'en').indication.toLowerCase().includes(q) ||
          p.modality.toLowerCase().includes(q)
      ),
    [vault.precedents, precedents, q]
  );

  const filteredPlaybooks = useMemo(
    () =>
      vault.playbooks.filter(
        (pb, index) =>
          !q ||
          pb.group.toLowerCase().includes(q) ||
          playbooks![index].titleZh.toLowerCase().includes(q) ||
          localizeContent(playbooks![index], 'en').titleZh.toLowerCase().includes(q) ||
          playbooks![index].missionOverlapZh.toLowerCase().includes(q) ||
          localizeContent(playbooks![index], 'en').missionOverlapZh.toLowerCase().includes(q)
      ),
    [vault.playbooks, playbooks, q]
  );

  const search = {
    guidances: { label: t('搜索指南编号或关键词', "Search by guidance ID or keyword"), count: filteredGuidances.length },
    precedents: { label: t('搜索药名、适应症或申请号', "Search drugs, indications or application numbers"), count: filteredPrecedents.length },
    playbooks: { label: t('搜索职能部门或手册', "Search teams or playbooks"), count: filteredPlaybooks.length },
    audit: null,
  }[tab];

  if (failed) return <ResourceRecovery message={t("档案资源加载失败。", "Could not load these references.")} retry={retries < 2 ? () => setRetries(r => r + 1) : undefined} />;

  if (activeTabLoading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-xs font-semibold text-slate-500 shadow-sm">
        {t("正在按需加载对应档案分块数据...", "Loading references\u2026")}
      </div>
    );
  }

  return (
    <div className="space-y-6 [overflow-wrap:anywhere]">
      <div className="rounded-2xl border border-[#dadce0] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#1f1f1f]">
              {t("知识库、监管档案与复核记录", "Reference library")}
            </h1>
            <p className="mt-1 text-xs text-[#5f6368]">
              {t("历史复核标记仅对应当时的检查范围。书目信息核对与原文对教学结论的支持程度需要分别评估。", "Review labels reflect the checks performed at the time. Check the citation and the evidence for each teaching claim separately.")}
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

        <nav className="mt-4 grid grid-cols-2 gap-2 border-t border-[#e8eaed] pt-4 sm:flex sm:flex-wrap" aria-label={t("法规档案分类", "Reference categories")}>
          <VaultTabBtn
            active={tab === 'guidances'}
            onClick={() => setTab('guidances')}
            icon={Scale}
            shortLabel={t("监管指南", "Guidance")}
            label={`${t('EMA / FDA / ICH 指南与项目资料', 'EMA / FDA / ICH guidance and programs')} (${LIBRARY_COUNTS.guidances})`}
          />
          <VaultTabBtn
            active={tab === 'precedents'}
            onClick={() => setTab('precedents')}
            icon={BookOpen}
            shortLabel={t("审评先例", "Precedents")}
            label={`${t('审评与历史先例', 'Regulatory precedents')} (${LIBRARY_COUNTS.precedents})`}
          />
          <VaultTabBtn
            active={tab === 'playbooks'}
            onClick={() => setTab('playbooks')}
            icon={Users}
            shortLabel={t("协作手册", "Playbooks")}
            label={`${t('跨部门协作手册', 'Cross-functional playbooks')} (${LIBRARY_COUNTS.playbooks})`}
          />
          <VaultTabBtn
            active={tab === 'audit'}
            onClick={() => setTab('audit')}
            icon={FileCheck2}
            shortLabel={t("资料核查", "Sources")}
            label={`${t('资料核查', 'Source checks')} (${LIBRARY_COUNTS.auditEntries})`}
          />
        </nav>
        {search && q && <p role="status" className="mt-3 text-sm text-slate-600">
          {search.count ? t(`本分类找到 ${search.count} 项`, `Matches in this section · ${search.count}`) : t('本分类没有匹配项，请尝试其他关键词或清空搜索。', "No matches. Try another keyword or clear your search.")}
        </p>}
      </div>

      {/* TAB 1: GUIDANCES */}
      {tab === 'guidances' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredGuidances.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-pharma-700 px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {g.code}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {g.agency} · <GuidanceStatus status={g.status} /> · {g.effectiveDate}
                  </span>
                </div>
                <VerificationBadge status={g.verificationStatus} date={g.lastVerified} />
              </div>

              <h3 className="mt-2.5 text-sm font-bold text-slate-900">{t(g.titleZh, g.titleEn)}</h3>
              {language === 'zh' && <p className="font-mono text-[11px] text-slate-500">{g.titleEn}</p>}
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
                <strong>{t("常见误区 · ", "Common pitfalls · ")}</strong> {g.practicalPitfallsZh.join(t('', ' '))}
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
                    {p.applicationNumber} · {p.applicationNumber.includes('Discontinued') ? t(`${p.approvalYear} 年发表`, `Published ${p.approvalYear}`) : p.approvalYear}
                  </span>
                  <ModalityPill modality={p.modality} />
                  <ProvenanceBadge tag={p.provenanceTag} />
                </div>
                <VerificationBadge status={p.verificationStatus} date={p.lastVerified} />
              </div>

              <p className="mt-1.5 text-xs text-slate-600">
                <strong>{t('申办方', 'Sponsor')}</strong> · {p.sponsor} · <strong>{t('适用人群或背景', 'Population or context')}</strong> · {p.indication}{' '}
                · <strong>{t('方案或核查标准', 'Regimen or review criteria')}</strong> · {p.approvedRegimen}
              </p>

              <div className="mt-3 grid gap-3 md:grid-cols-3 text-xs leading-relaxed">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="font-bold text-slate-800">{t("申办方立场", "Sponsor position")}</div>
                  <p className="mt-1 text-slate-600">{p.sponsorPositionZh}</p>
                </div>
                <div className="rounded-xl bg-rose-50/60 p-3">
                  <div className="font-bold text-rose-900">{t("审评关注点", "Review questions")}</div>
                  <p className="mt-1 text-rose-950/85">{p.fdaChallengeZh}</p>
                </div>
                <div className="rounded-xl bg-emerald-50/60 p-3">
                  <div className="font-bold text-emerald-900">{t("结果与影响", "Outcome and implications")}</div>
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
                    <div className="font-bold text-rose-800">{t("分歧焦点 · ", "Common disagreement \u00b7 ")}{fp.conflictZh}</div>
                    <p className="mt-1 text-slate-600">
                      <strong>{t("团队关注点 · ", "What matters to this team \u00b7 ")}</strong>
                      {fp.theirIncentiveZh}
                    </p>
                    <p className="mt-1 text-slate-800">
                      <strong>{t("临床药理团队的建议 · ", "Clinical pharmacology strategy \u00b7 ")}</strong>
                      {fp.cpStrategyZh}
                    </p>
                    <blockquote className="mt-2 rounded bg-white p-2.5 font-sans italic text-slate-700 ring-1 ring-slate-200">
                      “{fp.examplePhraseEn}”
                    </blockquote>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl bg-pharma-50/60 p-3 text-xs">
                <div className="font-bold text-pharma-900">{t("跨团队协作要点", "Working across teams")}</div>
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
                {t("资料核查与更正", "Source checks and corrections")}
              </div>
              <p className="mt-1 text-xs text-slate-600">{vault.ledger.policySummary}</p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              {t('更新日期', 'Last updated')} · {vault.ledger.lastUpdated}
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="min-w-32 px-3 py-2.5">{t('资料编号', 'Item ID')}</th>
                  <th className="px-3 py-2.5">{t('类别', 'Type')}</th>
                  <th className="px-3 py-2.5">{t("历史状态", "Status at review")}</th>
                  <th className="min-w-40 px-3 py-2.5">{t('核查方式与日期', 'Review method and date')}</th>
                  <th className="px-3 py-2.5">{t('核查内容与更正', 'Checks and corrections')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vault.ledger.entries.map((entry) => (
                  <tr key={entry.itemId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                      {entry.itemId}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{entry.itemType}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <VerificationBadge status={entry.status} />
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      <div>{entry.auditor}</div>
                      <div className="font-mono text-[10px] text-slate-500">{entry.auditDate}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      <div>{entry.checksPerformed.join(' · ')}</div>
                      {entry.correctionsMade.length > 0 && (
                        <div className="mt-1 text-[11px] font-medium text-amber-800">
                          {t("审计修正：", "Corrections \u00b7 ")}{entry.correctionsMade.join(t('；', '. '))}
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
