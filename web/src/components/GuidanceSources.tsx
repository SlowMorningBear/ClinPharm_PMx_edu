import { ExternalLink } from 'lucide-react';
import type { Citation } from '@library/schema/schemas';

function sourceLabel(citation: Citation) {
  if (citation.sourceType === 'PEER_REVIEWED') {
    return /\bcommentary\b/i.test(citation.title) ? '解读文献' : '期刊文献';
  }
  const { pathname } = new URL(citation.url);
  if (pathname.endsWith('/search-fda-guidance-documents')) return '指南检索入口';
  if (pathname.startsWith('/about-fda/') || pathname.startsWith('/drugs/')) return '机构或项目页';
  if (citation.sourceType === 'EMA_GUIDELINE') return 'EMA 指南原文';
  if (citation.sourceType === 'FDA_GUIDANCE' && pathname.startsWith('/media/')) return 'FDA 指南原文';
  return '来源页面';
}

export const GuidanceSources: React.FC<{ citations: Citation[] }> = ({ citations }) => (
  <ul className="mt-3 space-y-2 text-xs">
    {citations.map((citation) => (
      <li key={citation.id}>
        <a href={citation.url} target="_blank" rel="noreferrer"
          className="inline-flex items-start gap-1 font-semibold text-pharma-600 hover:underline">
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          <span>{sourceLabel(citation)} · {citation.year} · {citation.title}</span>
        </a>
        {citation.note && <p className="mt-1 text-slate-600">{citation.note}</p>}
      </li>
    ))}
  </ul>
);
