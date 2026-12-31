import { useText } from '../i18n';
import { ExternalLink } from 'lucide-react';
import type { Citation } from '@library/schema/schemas';

function sourceLabel(citation: Citation, t: ReturnType<typeof useText>) {
  if (citation.sourceType === 'PEER_REVIEWED') {
    return /\bcommentary\b/i.test(citation.title) ? t('解读文献', 'Commentary') : t('期刊文献', 'Journal article');
  }
  const { pathname } = new URL(citation.url);
  if (pathname.endsWith('/search-fda-guidance-documents')) return t('指南检索入口', 'Guidance search');
  if (pathname.startsWith('/about-fda/') || pathname.startsWith('/drugs/')) return t('机构或项目页', 'Agency or program page');
  if (citation.sourceType === 'EMA_GUIDELINE') return t('EMA 指南原文', 'EMA guideline');
  if (citation.sourceType === 'FDA_GUIDANCE' && pathname.startsWith('/media/')) return t('FDA 指南原文', 'FDA guidance');
  return t('来源页面', 'Source page');
}

export const GuidanceSources: React.FC<{ citations: Citation[] }> = ({ citations }) => {
  const t = useText();
  return (
  <ul className="mt-3 space-y-2 text-xs">
    {citations.map((citation) => (
      <li key={citation.id}>
        <a href={citation.url} target="_blank" rel="noreferrer"
          className="inline-flex items-start gap-1 font-semibold text-pharma-600 hover:underline">
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          <span>{sourceLabel(citation, t)} · {citation.year} · {citation.title}</span>
        </a>
        {citation.note && <p className="mt-1 text-slate-600">{citation.note}</p>}
      </li>
    ))}
  </ul>
  );
};
