import { useText } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { Check, Clipboard, Link2 } from 'lucide-react';

interface Props {
  text: string;
  label: string;
  success: string;
  className: string;
  link?: boolean;
  compact?: boolean;
}

// Clipboard access may be absent, blocked or cancelled. Never report success before the write resolves.
export function CopyButton({ text, label, success, className, link, compact }: Props) {
  const t = useText();
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const pending = useRef(0);
  const timer = useRef<number>();
  const control = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setState('idle');
    return () => {
      pending.current++;
      window.clearTimeout(timer.current);
    };
  }, [text]);

  async function copy() {
    const ticket = ++pending.current;
    window.clearTimeout(timer.current);
    setState('idle');
    try {
      await navigator.clipboard.writeText(text);
      if (pending.current !== ticket) return;
      setState('copied');
      timer.current = window.setTimeout(() => setState('idle'), 1800);
    } catch {
      if (pending.current === ticket) setState('manual');
    }
  }

  const copied = state === 'copied';
  const Icon = copied ? Check : link ? Link2 : Clipboard;
  const title = copied ? success : label;
  return <>
    <button type="button" className={className} aria-label={title} title={title} ref={control} onClick={copy}>
      <Icon className={compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} />{!compact && title}
    </button>
    <span className="sr-only" aria-live="polite">{copied && success}</span>
    {state === 'manual' && <label className="block min-w-0 basis-full text-xs font-normal">
      {t(`无法自动复制，请手动复制下方${link ? '链接' : '内容'}。`, `Copy failed. Please copy the ${link ? 'link' : 'text'} below manually.`)}
      <textarea readOnly rows={link ? 2 : 4} value={text}
        onFocus={e => e.currentTarget.select()}
        onKeyDown={e => {
          if (e.key === 'Escape') {
            setState('idle');
            control.current?.focus();
          }
        }}
        className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-2 text-slate-900" />
    </label>}
  </>;
}
