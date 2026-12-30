import { useState } from 'react';
import type { EvidenceIndex } from '@library/evidence';

export function EvidenceRegister({ data }: { data: EvidenceIndex }) {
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
      <h2 className="font-bold">本版来源与教学内容索引</h2>
      <p>共 {data.index.length} 课、{data.citations.length} 条引文。{total.length} 项议题、问答、策略及方案中，
        {total.filter(s => s.kind === '教学改写').length} 项按教学改写展示，其余为假设推演。
        历史版本 {data.baseline.slice(0, 7)} 中标为真实的 {total.filter(s => s.historical).length} 项议题与问答已逐项列出。</p>
      <p>有 {changes} 课的内容或关联资料自比对基线后发生变化，需复核。来源关联表示可能受影响的范围。全部教学条目均未按原文或忠实转述认证。</p>
      <label className="block">按案例、条目、指南、先例、引文编号、PMID 或网址反查
        <input type="search" className="mt-2 block w-full rounded-xl border border-slate-400 px-3 py-2" value={query}
          onChange={event => setQuery(event.target.value)} placeholder="例如 34289755 或 G16-FDA-HEPATIC-2026" />
      </label>
      <p role="status">关联 {rows.length} 课</p>
      <div className="max-h-96 space-y-2 overflow-y-auto break-words">
        {rows.map(row => (
          <details key={row.id} className="rounded-lg bg-slate-50 p-2">
            <summary className="cursor-pointer font-semibold">{row.id} · {row.items.length} 项 ·
              {row.changes.length ? ' 变更待核 ' + row.changes.join('、') : ' 教学材料'}</summary>
            <a href={'#/case/' + row.id + '/act4'} className="text-blue-700 underline">阅读本案第四幕和文献范围</a>
            <p>关联资料与内容版本（SHA-256 前 12 位）</p>
            <ul>{row.dependencies.map(id => <li key={id}>{id} · {data.versions[id]?.slice(0, 12)}</li>)}</ul>
            <ul className="my-2">{row.items.map(item => <li key={item.id}>
              {item.id} · {item.kind}{item.historical ? ' · 历史真实标签已降级' : ''}
              {item.pmids.length > 0 && ' · PMID ' + item.pmids.join('、')}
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
