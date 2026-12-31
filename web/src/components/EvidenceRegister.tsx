import { useText } from '../i18n';
import { useState } from 'react';
import type { EvidenceIndex } from '@library/evidence';

export function EvidenceRegister({ data }: { data: EvidenceIndex }) {
  const t = useText();
  const [query, setQuery] = useState('');
  const key = query.trim().toUpperCase();
  const hits = new Set(data.citations.filter(c =>
    [c.id, c.url, c.key].some(x => x.toUpperCase().includes(key))).map(c => c.parent));
  const rows = data.index.filter(c => !key || c.dependencies.some(id =>
    id.toUpperCase().includes(key) || hits.has(id)) || c.items.some(i => i.id.includes(key)));
  const changes = data.index.filter(c => c.changes.length).length;
  const total = data.index.flatMap(c => c.items);
  return (
    <section className="mb-6 space-y-3 border-b border-slate-200 pb-5 text-sm text-slate-700">
      <h2 className="font-bold">{t("本版来源与教学内容索引", "Sources and teaching materials")}</h2>
      <p>{t(
        `共 ${data.index.length} 课、${data.citations.length} 条引文。${total.length} 项议题、问答、策略及方案中，${total.filter(s => s.kind === '教学改写').length} 项按教学改写展示，其余为假设推演。`,
        `${data.index.length} cases and ${data.citations.length} citations. Of ${total.length} questions, exchanges, strategies and plans, ${total.filter(s => s.kind === '教学改写').length} are teaching adaptations. The rest are hypothetical.`
      )}</p>
      {changes > 0 && <p>{t(`有 ${changes} 课需重新核对内容或来源。`, `Cases awaiting a new source check · ${changes}`)}</p>}
      <p>{t(
        '请查阅原始资料核对依据。模拟问答和教学情景均未经认定为原文摘录或忠实转述。',
        'Follow the links to check the evidence. No teaching item has been certified as a quotation or faithful paraphrase.'
      )}</p>
      <label className="block">{t("按案例、条目、指南、先例、引文编号、PMID 或网址反查", "Search case, item, guidance, precedent or citation IDs, PMIDs and URLs")}
        <input type="search" className="mt-2 block w-full rounded-xl border border-slate-400 px-3 py-2" value={query}
          onChange={event => setQuery(event.target.value)} placeholder={t("例如 34289755 或 G16-FDA-HEPATIC-2026", "e.g. 34289755 or G16-FDA-HEPATIC-2026")} />
      </label>
      <p role="status">{t('关联', 'Matching cases ·')} {rows.length}{t(' 课', '')}</p>
      <div className="max-h-96 space-y-2 overflow-y-auto break-words">
        {rows.map(row => (
          <details key={row.id} className="rounded-lg bg-slate-50 p-2">
            <summary className="cursor-pointer font-semibold">{row.id} · {row.items.length} {t('项', 'items')} ·
              {row.changes.length ? t(' 变更待核 ', " Changes to review \u00b7 ") + row.changes.join(t('、', ', ')) : t(' 教学材料', " Teaching material")}</summary>
            <a href={'#/case/' + row.id + '/act4'} className="text-blue-700 underline">{t("阅读本案第四幕和文献范围", "Read step 4 and check the scope of the references")}</a>
            <p>{t("关联资料与内容版本（SHA-256 前 12 位）", "Linked sources and content versions (first 12 digits of SHA-256)")}</p>
            <ul>{row.dependencies.map(id => <li key={id}>{id} · {data.versions[id]?.slice(0, 12)}</li>)}</ul>
            <ul className="my-2">{row.items.map(item => <li key={item.id}>
              {item.id} · {t(item.kind, item.kind === '教学改写' ? 'Teaching adaptation' : 'Hypothetical scenario')}
              {item.pmids.length > 0 && ' · PMID ' + item.pmids.join(t('、', ', '))}
            </li>)}</ul>
            {data.citations.filter(c => row.dependencies.includes(c.parent)).map(c => (
              <a key={c.id} href={c.url} target="_blank" rel="noreferrer" className="block text-blue-700 underline">
                {c.id} · {c.key}
              </a>
            ))}
          </details>
        ))}
      </div>
    </section>
  );
}
