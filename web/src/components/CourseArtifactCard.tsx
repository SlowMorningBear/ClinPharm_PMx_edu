import { useLanguage, useText } from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { Clipboard, Download, Play, Square } from 'lucide-react';
import { artifactFiles, nonmemFields, englishNonmemFields, verificationScope, type DownloadFile, type Snippet } from '@library/artifactDelivery';
import { PYTHON_TIMEOUT_MS, startCoursePython } from '@web/utils/coursePython';

const modesZh = { browser: '可在线运行', local: '需本地环境', skeleton: '教学骨架' };
const action = 'inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100';

export const CourseArtifactCard: React.FC<{ caseId: string; index: number; snippet: Snippet }> = ({
  caseId, index, snippet,
}) => {
  const language = useLanguage();
  const t = useText();
  const modes = language === 'en' ? { browser: 'Run online', local: 'Local setup required', skeleton: 'Model skeleton' } : modesZh;
  const fields = language === 'en' ? englishNonmemFields : nonmemFields;
  const { artifact, source, template, example, instructions } = artifactFiles(caseId, snippet, index, language);
  const [feedback, setFeedback] = useState<[string, string]>();
  const [output, setOutput] = useState<{ phase: 'busy' | 'ok' | 'error'; text: string; textEn?: string }>();
  const stop = useRef<() => void>();
  useEffect(() => () => stop.current?.(), [caseId, index]);

  const run = () => {
    stop.current?.();
    if (navigator.onLine === false) {
      setOutput({ phase: 'error', text: '当前处于离线状态，无法加载在线运行环境。', textEn: 'You are offline. Connect to load the Python environment.' });
      return;
    }
    setOutput({ phase: 'busy', text: `正在加载 Pyodide 和依赖并运行，限时 ${PYTHON_TIMEOUT_MS / 1000} 秒。首次下载可能较慢。`,
      textEn: `Loading Pyodide and dependencies and running the script. Time limit is ${PYTHON_TIMEOUT_MS / 1000} seconds. The first download may take longer than usual.` });
    stop.current = startCoursePython(`${caseId}:${index}`, snippet.code, artifact.packages, result =>
      setOutput({ phase: result.ok ? 'ok' : 'error', text: result.text, textEn: result.textEn })
    );
  };
  const cancel = () => {
    stop.current?.();
    setOutput({ phase: 'ok', text: '已取消本次运行，重新运行将使用干净环境。', textEn: 'Canceled. The next run will use a fresh environment.' });
  };
  const download = (file: DownloadFile) => {
    try {
      const url = URL.createObjectURL(new Blob([file.body], {
        type: file.filename.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8',
      }));
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = file.filename;
        a.click();
        setFeedback([`已请求下载 ${file.filename}。如果未收到文件，请检查浏览器下载权限。`,
          `Requested ${file.filename}. If the file does not appear, check your browser’s download permissions.`]);
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setFeedback([`无法下载 ${file.filename}，请手动复制下方内容。`, `Download failed for ${file.filename}. Copy the text below manually.`]);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setFeedback(['已复制代码。', 'Code copied.']);
    } catch {
      setFeedback(['无法访问剪贴板，请选中代码手动复制。', 'Clipboard unavailable. Select and copy the code manually.']);
    }
  };

  return (
    <article className="mt-4 min-w-0 overflow-hidden rounded-xl border border-slate-200 text-xs leading-relaxed">
      <div className="flex flex-wrap items-center gap-2 bg-slate-900 px-4 py-3 text-white">
        <span className="font-mono font-bold text-sky-300">{snippet.language}</span>
        <span className="rounded bg-white/15 px-2 py-0.5 font-semibold">{modes[artifact.mode]}</span>
        <h4 className="font-semibold">{snippet.title}</h4>
      </div>
      <div className="space-y-2 bg-slate-50 px-4 py-3 text-slate-700 [overflow-wrap:anywhere]">
        <p>{snippet.purposeZh}</p>
        <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-3">
          <p><strong>{t('目标环境　', 'Target environment · ')}</strong>{artifact.environment}</p>
          <p><strong>{template ? t('数据列序', 'Column order') : t('主要输入', 'Key inputs')}　</strong><code>{artifact.fields.join(template ? ', ' : ' · ')}</code></p>
          <p><strong>{artifact.mode === 'skeleton' ? t('模型目标', 'Model targets') : t('预期输出', 'Expected output')}　</strong>{artifact.expected}</p>
          <p>
            <strong>{t('核验范围　', 'Checks performed · ')}</strong>{verificationScope(artifact, language)}
            {(caseId === 'C58' || caseId === 'C109') && (
              <a className="ml-1 whitespace-nowrap font-semibold text-pharma-700 underline" target="_blank" rel="noopener noreferrer"
                href={`https://github.com/SlowMorningBear/ClinPharm_PMx_edu/blob/main/docs/models/${caseId.toLowerCase()}${language === 'zh' ? '.zh-CN' : ''}.md`}>
                {caseId === 'C58' ? t('区间复核', 'Interval checks') : t('完整拟合', 'Full model fit')}
              </a>
            )}
          </p>
        </div>
        <p>{instructions}</p>
        {artifact.note && <p className="font-medium text-amber-900">{artifact.note}</p>}
        {template && (
          <details>
            <summary className="cursor-pointer font-semibold text-pharma-700">{t('字段说明与空白表头', 'Field definitions and blank header')}</summary>
            <ol className="mt-1 grid list-inside list-decimal gap-1 sm:grid-cols-2">
              {artifact.fields.map(field => <li key={field}><code>{field}</code>　{fields[field]}</li>)}
            </ol>
            <button type="button" className="mt-2 underline" onClick={() => download(template)}>{t('下载空白表头', 'Download blank header')}</button>
          </details>
        )}
        <p className="text-slate-600">{t('脚本中的判断仅供课堂讨论。运行成功不代表模型已验证，不能据此作临床决策。', 'For classroom discussion only. A successful run does not validate the model or support clinical decisions.')}</p>
        <div className="flex flex-wrap gap-2">
          {artifact.mode === 'browser' && (output?.phase === 'busy'
            ? <button type="button" className={action} onClick={cancel}><Square size={13} />{t('取消运行', 'Cancel run')}</button>
            : <button type="button" className={action} onClick={run}><Play size={13} />{t('浏览器在线运行 (WASM)', 'Run in browser (WASM)')}</button>
          )}
          <button type="button" className={action} onClick={() => download(source)}>
            <Download size={13} />{t(`下载 ${source.filename}`, `Download ${source.filename}`)}
          </button>
          {example && (
            <button type="button" className={action} onClick={() => download(example)}>
              <Download size={13} />{t('下载 R 运行示例', 'Download R example')}
            </button>
          )}
          {artifact.csv && <a className={action} href={`./nonmem/${artifact.csv}`} download={artifact.csv}>
            <Download size={13} />{t('下载合成 CSV', 'Download synthetic CSV')}
          </a>}
          <button type="button" className={action} onClick={copy}><Clipboard size={13} />{t('复制代码', 'Copy code')}</button>
        </div>
        {feedback && <p role="status">{t(...feedback)}</p>}
        {output && (
          <pre role="status" className="max-h-80 overflow-auto whitespace-pre-wrap rounded bg-slate-900 p-3 text-emerald-200">
            {t(output.text, output.textEn ?? output.text)}{output.phase === 'error' && t('\n可下载 .py，按上方依赖在本地运行。', '\nDownload the .py file and run it locally with the dependencies above.')}
          </pre>
        )}
      </div>
      <pre className="overflow-x-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-sky-100">
        <code>{snippet.code}</code>
      </pre>
    </article>
  );
};
